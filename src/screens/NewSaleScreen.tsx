import Ionicons from '@expo/vector-icons/Ionicons';
import { AxiosError } from 'axios';
import * as Haptics from 'expo-haptics';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { parseOrder, transcribeAudio } from '../api/ai.api';
import { listProducts, type Product } from '../api/products.api';
import { createSale, type PaymentMethod } from '../api/sales.api';
import { CardListSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { apiErrorMessage } from '../lib/api-error';
import { formatPrice } from '../lib/format';
import {
  evaluateRecording,
  type MeterSample,
  type StopReason,
} from '../lib/silence-detector';
import { computeTotal, totalUnits } from '../store/cart.logic';
import { useCartStore } from '../store/cart.store';
import {
  DISABLED_OPACITY,
  PRESS_OPACITY,
  TOUCH_TARGET,
  color,
  hitSlop,
  radius,
  shadow,
  space,
  tabularNums,
  type as typeScale,
  weight,
} from '../theme';

/** Cada cuanto se lee el nivel del microfono mientras se graba. */
const POLL_MS = 200;

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'transfer', label: 'Transfer.' },
  { value: 'other', label: 'Otro' },
];

export default function NewSaleScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const samplesRef = useRef<MeterSample[]>([]);
  // `isMeteringEnabled` es lo que habilita el corte por silencio: sin el,
  // `getStatus().metering` llega undefined y el detector se degrada a cortar
  // solo por el tope duro.
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });

  const items = useCartStore((s) => s.items);
  const add = useCartStore((s) => s.add);
  const addParsedToCart = useCartStore((s) => s.addParsed);
  const changeQty = useCartStore((s) => s.changeQty);
  const clear = useCartStore((s) => s.clear);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Solo productos activos: los inactivos no se venden.
      const all = await listProducts();
      setProducts(all.filter((p) => p.active));
    } catch (e) {
      setError(apiErrorMessage(e, 'No se pudieron cargar los productos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  // qty en carrito por productId, para el badge de cada producto.
  const qtyById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const i of items) map[i.product.id] = i.qty;
    return map;
  }, [items]);

  const total = computeTotal(items);
  const units = totalUnits(items);
  const aiBusy = aiLoading || recording || transcribing;

  function onAddProduct(product: Product) {
    // Feedback tactil inmediato: el mesero toca sin mirar mientras atiende.
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    add(product);
  }

  async function onRegister() {
    if (items.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const sale = await createSale({
        items: items.map((i) => ({ productId: i.product.id, qty: i.qty })),
        paymentMethod: payment,
      });
      clear();
      setPayment('cash');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Toast y no Alert: registrar una venta no debe exigir un tap extra.
      toast.success(`Venta registrada · ${formatPrice(sale.total)}`);
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error(apiErrorMessage(e, 'No se pudo registrar la venta.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function onParseOrder(textArg?: string) {
    const text = (textArg ?? aiText).trim();
    if (!text || aiLoading) return;
    Keyboard.dismiss();
    setAiLoading(true);
    try {
      // `products` ya es solo activos; el backend valida contra la BD igual.
      const parsed = await parseOrder(text);
      if (parsed.length === 0) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        toast.error('No reconocí productos. Nómbralos como están en la lista.');
        return;
      }
      addParsedToCart(products, parsed);
      setAiText('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.success(parsed.map((p) => `${p.qty}× ${p.name}`).join(', '));
    } catch (e) {
      const status = (e as AxiosError)?.response?.status;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast.error(
        status === 503
          ? 'La IA no está disponible. Arma el pedido a mano.'
          : apiErrorMessage(e, 'No se pudo procesar el pedido.'),
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function startRecording() {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        // Alert y no toast: hay una accion concreta que tomar fuera de la app.
        Alert.alert(
          'Permiso de micrófono denegado',
          'Para dictar el pedido necesito acceso al micrófono. Puedes habilitarlo en los ajustes del teléfono.',
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setRecording(true);
    } catch {
      toast.error('No se pudo iniciar la grabación.');
    }
  }

  async function stopAndTranscribe(reason?: StopReason) {
    setRecording(false);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Si nunca se detecto voz no se sube nada: ahorra la llamada al STT (y su
    // cuota de audio), y el aviso llega al instante en vez de despues de
    // esperar una transcripcion que iba a venir vacia igual.
    if (reason === 'no-speech') {
      await recorder.stop().catch(() => {});
      toast.error('No escuché nada. Habla cerca del micrófono.');
      return;
    }

    setTranscribing(true);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('sin uri de grabación');
      const text = await transcribeAudio(uri);
      if (!text) {
        toast.error('No escuché nada. Habla cerca del micrófono.');
        return;
      }
      setAiText(text);
      // Pasa el texto directo: el estado aún no se actualizó en este render.
      await onParseOrder(text);
    } catch (e) {
      const status = (e as AxiosError)?.response?.status;
      toast.error(
        status === 503
          ? 'La transcripción de voz no está disponible ahora mismo.'
          : apiErrorMessage(e, 'No se pudo transcribir el audio.'),
      );
    } finally {
      setTranscribing(false);
    }
  }

  function toggleRecording() {
    if (aiLoading || transcribing) return;
    // Sin `reason`: parada manual, siempre se transcribe lo grabado.
    if (recording) void stopAndTranscribe();
    else void startRecording();
  }

  // El efecto de muestreo se monta una vez por grabacion y captura el
  // `stopAndTranscribe` del render en que arranco; este ref lo mantiene
  // apuntando siempre al ultimo (que cierra sobre `products`, y esos podrian
  // haberse recargado a mitad del dictado).
  const stopRef = useRef(stopAndTranscribe);
  useEffect(() => {
    stopRef.current = stopAndTranscribe;
  });

  /**
   * Corte automatico por silencio.
   *
   * Se muestrea con un `setInterval` propio en vez de `useAudioRecorderState`
   * porque ese hook re-renderiza la pantalla en cada tick y debajo hay una
   * FlatList de productos. Las muestras viven en un ref y solo se toca el
   * estado cuando cambia el segundo o el flag de voz, asi el re-render es como
   * mucho uno por segundo.
   */
  useEffect(() => {
    if (!recording) return;

    const startedAt = Date.now();
    samplesRef.current = [];
    setElapsedSec(0);
    setSpeaking(false);

    const id = setInterval(() => {
      const atMs = Date.now() - startedAt;
      samplesRef.current.push({
        atMs,
        metering: recorder.getStatus().metering,
      });

      const verdict = evaluateRecording(samplesRef.current);
      if (verdict.action === 'stop') {
        clearInterval(id);
        void stopRef.current(verdict.reason);
        return;
      }
      setSpeaking(verdict.speaking);
      setElapsedSec(Math.floor(atMs / 1000));
    }, POLL_MS);

    return () => clearInterval(id);
  }, [recording, recorder]);

  function confirmClear() {
    Alert.alert('Vaciar carrito', `Se quitarán ${units} ítems de esta venta.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Vaciar', style: 'destructive', onPress: () => clear() },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <CardListSkeleton />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Ionicons name="cloud-offline-outline" size={40} color={color.inkMuted} />
        <Text style={styles.stateTitle}>No se pudo cargar</Text>
        <Text style={styles.stateHint}>{error}</Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => void load()}
          activeOpacity={PRESS_OPACITY}
          accessibilityRole="button"
          accessibilityLabel="Reintentar"
        >
          <Text style={styles.retryText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.aiCard}>
        <View style={styles.aiHeader}>
          <Ionicons name="sparkles" size={16} color={color.brandSoftInk} />
          <Text style={styles.aiTitle}>Pedido por IA</Text>
          {recording && (
            <View style={styles.recPill}>
              {/* El punto se atenua en silencio: se ve si el microfono te
                  esta tomando sin tener que confiar a ciegas. */}
              <View style={[styles.recDot, !speaking && styles.recDotQuiet]} />
              <Text style={[styles.recText, tabularNums]}>
                {`Grabando ${elapsedSec}s`}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.aiRow}>
          <TextInput
            style={styles.aiInput}
            placeholder={
              recording
                ? 'Grabando… se detiene sola al callarte'
                : 'Escribe o dicta el pedido'
            }
            placeholderTextColor={color.inkMuted}
            accessibilityLabel="Pedido en lenguaje natural"
            accessibilityHint="Por ejemplo: dos hamburguesas y una cola"
            value={aiText}
            onChangeText={setAiText}
            editable={!aiBusy}
            multiline
            returnKeyType="done"
            blurOnSubmit
            onSubmitEditing={() => void onParseOrder()}
          />
          <TouchableOpacity
            style={[
              styles.aiButton,
              styles.aiMicButton,
              recording && styles.aiMicRecording,
              (aiLoading || transcribing) && styles.aiButtonMuted,
            ]}
            onPress={toggleRecording}
            disabled={aiLoading || transcribing}
            activeOpacity={PRESS_OPACITY}
            accessibilityRole="button"
            accessibilityLabel={
              recording ? 'Detener grabación' : 'Dictar pedido por voz'
            }
            accessibilityState={{ disabled: aiLoading || transcribing }}
          >
            {transcribing ? (
              <ActivityIndicator color={color.brandText} size="small" />
            ) : (
              <Ionicons
                name={recording ? 'stop' : 'mic'}
                size={20}
                color={recording ? color.onBrand : color.brandText}
              />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.aiButton,
              (aiText.trim().length === 0 || aiBusy) && styles.aiButtonMuted,
            ]}
            onPress={() => void onParseOrder()}
            disabled={aiText.trim().length === 0 || aiBusy}
            activeOpacity={PRESS_OPACITY}
            accessibilityRole="button"
            accessibilityLabel="Interpretar pedido con IA"
            accessibilityState={{
              disabled: aiText.trim().length === 0 || aiBusy,
              busy: aiLoading,
            }}
          >
            {aiLoading ? (
              <ActivityIndicator color={color.onBrand} size="small" />
            ) : (
              <Ionicons name="arrow-forward" size={20} color={color.onBrand} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={color.inkMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar producto"
          placeholderTextColor={color.inkMuted}
          accessibilityLabel="Buscar producto"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearch('')}
            hitSlop={hitSlop}
            activeOpacity={PRESS_OPACITY}
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda"
          >
            <Ionicons name="close-circle" size={18} color={color.inkMuted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        style={styles.productList}
        data={filtered}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={filtered.length === 0 && styles.emptyList}
        ListEmptyComponent={
          <View style={styles.centered}>
            <Ionicons
              name={products.length === 0 ? 'fast-food-outline' : 'search-outline'}
              size={36}
              color={color.inkMuted}
            />
            <Text style={styles.stateHint}>
              {products.length === 0
                ? 'No hay productos activos. Crea alguno en la pestaña Productos.'
                : `Ningún producto coincide con "${search.trim()}".`}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const inCart = qtyById[item.id] ?? 0;
          return (
            <TouchableOpacity
              style={styles.product}
              onPress={() => onAddProduct(item)}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel={`Agregar ${item.name}, ${formatPrice(item.price)}`}
              accessibilityHint={
                inCart > 0 ? `Hay ${inCart} en el carrito` : undefined
              }
            >
              <View style={styles.productInfo}>
                <Text style={styles.productName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.productPrice, tabularNums]}>
                  {formatPrice(item.price)}
                </Text>
              </View>
              {inCart > 0 ? (
                <View style={styles.badge}>
                  <Text style={[styles.badgeText, tabularNums]}>{inCart}</Text>
                </View>
              ) : (
                <Ionicons
                  name="add-circle-outline"
                  size={26}
                  color={color.brandText}
                />
              )}
            </TouchableOpacity>
          );
        }}
      />

      <View style={styles.cart}>
        <View style={styles.cartHeader}>
          <Text style={styles.cartTitle}>
            Carrito
            {units > 0 && (
              <Text style={tabularNums}>{` · ${units}`}</Text>
            )}
          </Text>
          {items.length > 0 && (
            <TouchableOpacity
              onPress={confirmClear}
              hitSlop={hitSlop}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Vaciar carrito"
            >
              <Text style={styles.clearText}>Vaciar</Text>
            </TouchableOpacity>
          )}
        </View>

        {items.length === 0 ? (
          <Text style={styles.cartEmpty}>
            Toca un producto para agregarlo, o dicta el pedido arriba.
          </Text>
        ) : (
          <FlatList
            style={styles.cartList}
            data={items}
            keyExtractor={(i) => i.product.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              // A cantidad 1, restar elimina el item: el icono lo anuncia.
              const removes = item.qty === 1;
              return (
                <View style={styles.cartRow}>
                  <View style={styles.cartRowInfo}>
                    <Text style={styles.cartRowName} numberOfLines={1}>
                      {item.product.name}
                    </Text>
                    <Text style={[styles.cartRowMeta, tabularNums]}>
                      {formatPrice(item.product.price)} ·{' '}
                      {formatPrice(item.product.price * item.qty)}
                    </Text>
                  </View>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => changeQty(item.product.id, -1)}
                      hitSlop={hitSlop}
                      activeOpacity={PRESS_OPACITY}
                      accessibilityRole="button"
                      accessibilityLabel={
                        removes
                          ? `Quitar ${item.product.name} del carrito`
                          : `Quitar uno de ${item.product.name}`
                      }
                    >
                      <Ionicons
                        name={removes ? 'trash-outline' : 'remove'}
                        size={removes ? 16 : 20}
                        color={removes ? color.dangerText : color.brandText}
                      />
                    </TouchableOpacity>
                    <Text style={[styles.stepQty, tabularNums]}>{item.qty}</Text>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={() => changeQty(item.product.id, 1)}
                      hitSlop={hitSlop}
                      activeOpacity={PRESS_OPACITY}
                      accessibilityRole="button"
                      accessibilityLabel={`Agregar uno de ${item.product.name}`}
                    >
                      <Ionicons name="add" size={20} color={color.brandText} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        )}

        <View style={styles.payments}>
          {PAYMENT_METHODS.map((m) => (
            <TouchableOpacity
              key={m.value}
              style={[styles.payChip, payment === m.value && styles.payChipSelected]}
              onPress={() => setPayment(m.value)}
              activeOpacity={PRESS_OPACITY}
              hitSlop={hitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Método de pago: ${m.label}`}
              accessibilityState={{ selected: payment === m.value }}
            >
              <Text
                style={[
                  styles.payChipText,
                  payment === m.value && styles.payChipTextSelected,
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={[styles.totalValue, tabularNums]}>
            {formatPrice(total)}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.registerBtn,
            (items.length === 0 || submitting) && styles.registerDisabled,
          ]}
          onPress={() => void onRegister()}
          disabled={items.length === 0 || submitting}
          activeOpacity={PRESS_OPACITY}
          accessibilityRole="button"
          accessibilityLabel="Registrar venta"
          accessibilityState={{
            disabled: items.length === 0 || submitting,
            busy: submitting,
          }}
        >
          {submitting ? (
            <ActivityIndicator color={color.onBrand} />
          ) : (
            <Text style={styles.registerText}>Registrar venta</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: color.bg },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    gap: space.sm,
  },
  emptyList: { flexGrow: 1 },
  stateTitle: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
    marginTop: space.sm,
  },
  stateHint: { ...typeScale.body, color: color.inkMuted, textAlign: 'center' },
  retryBtn: {
    marginTop: space.md,
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    borderRadius: radius.sm,
    backgroundColor: color.brand,
  },
  retryText: {
    color: color.onBrand,
    ...typeScale.body,
    fontWeight: weight.bold,
  },

  aiCard: {
    backgroundColor: color.brandSoft,
    borderWidth: 1,
    borderColor: color.brandSoftBorder,
    borderRadius: radius.md,
    marginHorizontal: space.md,
    marginTop: space.md,
    padding: space.md,
    gap: space.sm,
  },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  aiTitle: {
    ...typeScale.small,
    fontWeight: weight.bold,
    color: color.brandSoftInk,
  },
  recPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    marginLeft: 'auto',
    backgroundColor: color.danger,
    borderRadius: radius.full,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  recDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: color.onBrand,
  },
  recDotQuiet: { opacity: 0.35 },
  recText: {
    ...typeScale.caption,
    fontWeight: weight.bold,
    color: color.onBrand,
  },
  aiRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  aiInput: {
    flex: 1,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.brandSoftBorder,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    ...typeScale.body,
    color: color.ink,
    minHeight: TOUCH_TARGET,
    maxHeight: 96,
  },
  aiButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.sm,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiButtonMuted: { opacity: DISABLED_OPACITY },
  aiMicButton: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.brand,
  },
  aiMicRecording: {
    backgroundColor: color.danger,
    borderColor: color.danger,
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.sm,
    marginHorizontal: space.md,
    marginTop: space.md,
    paddingHorizontal: space.lg,
  },
  searchInput: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    ...typeScale.bodyLg,
    color: color.ink,
  },

  productList: { flex: 1, marginTop: space.sm },
  product: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surface,
    marginHorizontal: space.md,
    marginTop: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    gap: space.sm,
    ...shadow.card,
  },
  productInfo: { flex: 1 },
  productName: {
    ...typeScale.bodyLg,
    fontWeight: weight.semibold,
    color: color.ink,
  },
  productPrice: { ...typeScale.small, color: color.inkMuted, marginTop: 2 },
  badge: {
    minWidth: 28,
    height: 28,
    borderRadius: radius.full,
    paddingHorizontal: space.sm,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: color.onBrand,
    ...typeScale.small,
    fontWeight: weight.bold,
  },

  cart: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xl,
    gap: space.md,
    ...shadow.sheet,
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartTitle: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
  },
  clearText: {
    color: color.dangerText,
    ...typeScale.small,
    fontWeight: weight.semibold,
  },
  cartEmpty: { ...typeScale.body, color: color.inkMuted, paddingVertical: space.sm },
  cartList: { maxHeight: 200 },
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.sm,
    gap: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: color.bg,
  },
  cartRowInfo: { flex: 1 },
  cartRowName: {
    ...typeScale.body,
    fontWeight: weight.semibold,
    color: color.ink,
  },
  cartRowMeta: { ...typeScale.small, color: color.inkMuted, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  // 36pt dibujados + hitSlop de 10 = 56pt de area tactil real, por encima del
  // minimo, sin que el carrito se coma la pantalla.
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepQty: {
    minWidth: 24,
    textAlign: 'center',
    ...typeScale.bodyLg,
    fontWeight: weight.semibold,
    color: color.ink,
  },

  payments: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  payChip: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  payChipSelected: { backgroundColor: color.brand, borderColor: color.brand },
  payChipText: { ...typeScale.small, color: color.inkSecondary },
  payChipTextSelected: { color: color.onBrand, fontWeight: weight.semibold },

  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { ...typeScale.bodyLg, color: color.inkSecondary },
  totalValue: {
    ...typeScale.display,
    fontWeight: weight.bold,
    color: color.ink,
  },
  registerBtn: {
    backgroundColor: color.brand,
    borderRadius: radius.md,
    minHeight: TOUCH_TARGET + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerDisabled: { opacity: DISABLED_OPACITY },
  registerText: {
    color: color.onBrand,
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
  },
});
