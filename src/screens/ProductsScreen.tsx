import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  createProduct,
  deleteProduct,
  listCategories,
  listProducts,
  updateProduct,
  type Category,
  type Product,
} from '../api/products.api';
import { CardListSkeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { apiErrorMessage } from '../lib/api-error';
import { formatPrice } from '../lib/format';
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

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        listProducts(),
        listCategories(),
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (e) {
      setError(apiErrorMessage(e, 'No se pudieron cargar los productos.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setModalOpen(true);
  }

  function onSaved(wasEditing: boolean) {
    setModalOpen(false);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast.success(wasEditing ? 'Producto actualizado' : 'Producto creado');
    void load();
  }

  function confirmDelete(product: Product) {
    // Sigue siendo un Alert y no un toast: es destructivo y debe frenar.
    Alert.alert(
      'Eliminar producto',
      `Se quitará "${product.name}" del catálogo. Las ventas ya registradas no cambian.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProduct(product.id);
              void Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              );
              toast.success(`"${product.name}" eliminado`);
              void load();
            } catch (e) {
              void Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Error,
              );
              toast.error(
                apiErrorMessage(e, 'No se pudo eliminar el producto.'),
              );
            }
          },
        },
      ],
    );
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
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerStyle={[
          styles.listContent,
          products.length === 0 && styles.emptyList,
        ]}
        onRefresh={() => void load(true)}
        refreshing={refreshing}
        ListEmptyComponent={
          <View style={styles.centered}>
            <Ionicons name="fast-food-outline" size={40} color={color.inkMuted} />
            <Text style={styles.stateTitle}>Todavía no hay productos</Text>
            <Text style={styles.stateHint}>
              Crea tu catálogo para poder registrar ventas.
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={openCreate}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Crear el primer producto"
            >
              <Text style={styles.retryText}>Crear producto</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowInfo}>
              <View style={styles.rowNameLine}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {item.name}
                </Text>
                {/* El estado inactivo no se comunica solo por color: lleva su
                    propia etiqueta con texto. */}
                {!item.active && (
                  <View style={styles.inactiveChip}>
                    <Text style={styles.inactiveChipText}>Inactivo</Text>
                  </View>
                )}
              </View>
              <Text style={styles.rowMeta}>
                <Text style={tabularNums}>{formatPrice(item.price)}</Text>
                {item.category ? ` · ${item.category.name}` : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => openEdit(item)}
              activeOpacity={PRESS_OPACITY}
              hitSlop={hitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${item.name}`}
            >
              <Ionicons name="pencil" size={20} color={color.brandText} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => confirmDelete(item)}
              activeOpacity={PRESS_OPACITY}
              hitSlop={hitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Eliminar ${item.name}`}
            >
              <Ionicons name="trash-outline" size={20} color={color.dangerText} />
            </TouchableOpacity>
          </View>
        )}
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={openCreate}
        activeOpacity={PRESS_OPACITY}
        accessibilityRole="button"
        accessibilityLabel="Crear producto"
      >
        <Ionicons name="add" size={28} color={color.onBrand} />
      </TouchableOpacity>

      <ProductFormModal
        visible={modalOpen}
        product={editing}
        categories={categories}
        onClose={() => setModalOpen(false)}
        onSaved={onSaved}
      />
    </View>
  );
}

interface FormProps {
  visible: boolean;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (wasEditing: boolean) => void;
}

function ProductFormModal({
  visible,
  product,
  categories,
  onClose,
  onSaved,
}: FormProps) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Reinicia el formulario cada vez que se abre (crear vs editar).
  useEffect(() => {
    if (!visible) return;
    setName(product?.name ?? '');
    setPrice(product ? String(product.price) : '');
    setCategoryId(product?.categoryId ?? null);
    setActive(product?.active ?? true);
    setFormError(null);
  }, [visible, product]);

  async function onSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('El nombre es obligatorio.');
      return;
    }
    const parsedPrice = Number(price.replace(',', '.'));
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('El precio debe ser un número mayor a 0. Ejemplo: 4.50');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        name: trimmed,
        price: Number(parsedPrice.toFixed(2)),
        categoryId,
        active,
      };
      if (product) await updateProduct(product.id, payload);
      else await createProduct(payload);
      onSaved(product !== null);
    } catch (e) {
      setFormError(apiErrorMessage(e, 'No se pudo guardar el producto.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} accessibilityRole="header">
              {product ? 'Editar producto' : 'Nuevo producto'}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              disabled={saving}
              hitSlop={hitSlop}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Ionicons name="close" size={24} color={color.inkMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              Nombre <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Hamburguesa clásica"
              placeholderTextColor={color.inkMuted}
              accessibilityLabel="Nombre del producto"
              value={name}
              onChangeText={setName}
              editable={!saving}
              returnKeyType="next"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              Precio <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, tabularNums]}
              placeholder="4.50"
              placeholderTextColor={color.inkMuted}
              accessibilityLabel="Precio del producto"
              keyboardType="decimal-pad"
              value={price}
              onChangeText={setPrice}
              editable={!saving}
            />
            <Text style={styles.helper}>Solo el número, sin el símbolo.</Text>
          </View>

          {categories.length > 0 && (
            <View style={styles.field}>
              <Text style={styles.label}>Categoría</Text>
              <View style={styles.chips}>
                <Chip
                  label="Sin categoría"
                  selected={categoryId === null}
                  onPress={() => setCategoryId(null)}
                />
                {categories.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    selected={categoryId === c.id}
                    onPress={() => setCategoryId(c.id)}
                  />
                ))}
              </View>
            </View>
          )}

          <View style={styles.switchRow}>
            <View style={styles.switchLabels}>
              <Text style={styles.switchLabel}>Activo</Text>
              <Text style={styles.helper}>
                Los inactivos no aparecen en Nueva venta.
              </Text>
            </View>
            <Switch
              value={active}
              onValueChange={setActive}
              disabled={saving}
              trackColor={{ false: color.border, true: color.brand }}
              accessibilityLabel="Producto activo"
            />
          </View>

          {formError && (
            <View style={styles.errorRow} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={16} color={color.dangerText} />
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          )}

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost]}
              onPress={onClose}
              disabled={saving}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
            >
              <Text style={styles.btnGhostText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary, saving && styles.btnDisabled]}
              onPress={() => void onSubmit()}
              disabled={saving}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Guardar producto"
              accessibilityState={{ disabled: saving, busy: saving }}
            >
              {saving ? (
                <ActivityIndicator color={color.onBrand} />
              ) : (
                <Text style={styles.btnPrimaryText}>Guardar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      activeOpacity={PRESS_OPACITY}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </TouchableOpacity>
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
  listContent: { paddingBottom: space.xxxl * 3 },
  emptyList: { flexGrow: 1 },
  stateTitle: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
    marginTop: space.sm,
  },
  stateHint: { ...typeScale.body, color: color.inkMuted, textAlign: 'center' },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  errorText: { flex: 1, ...typeScale.small, color: color.dangerText },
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surface,
    marginHorizontal: space.md,
    marginTop: space.sm,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderRadius: radius.md,
    gap: space.xs,
    ...shadow.card,
  },
  rowInfo: { flex: 1, paddingVertical: space.sm },
  rowNameLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowName: {
    flexShrink: 1,
    ...typeScale.bodyLg,
    fontWeight: weight.semibold,
    color: color.ink,
  },
  inactiveChip: {
    backgroundColor: color.bg,
    borderRadius: radius.full,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  inactiveChipText: {
    ...typeScale.caption,
    fontWeight: weight.medium,
    color: color.inkSecondary,
  },
  rowMeta: { ...typeScale.small, color: color.inkMuted, marginTop: 2 },
  iconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: space.xl,
    bottom: space.xxl,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: color.brand,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.raised,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: color.scrim,
  },
  modalCard: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: space.xxl,
    gap: space.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...typeScale.title,
    fontWeight: weight.bold,
    color: color.ink,
  },
  field: { gap: space.xs },
  label: {
    ...typeScale.small,
    fontWeight: weight.medium,
    color: color.inkSecondary,
  },
  required: { color: color.dangerText },
  helper: { ...typeScale.caption, color: color.inkMuted },
  input: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.lg,
    minHeight: TOUCH_TARGET,
    ...typeScale.bodyLg,
    color: color.ink,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.full,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
  },
  chipSelected: { backgroundColor: color.brand, borderColor: color.brand },
  chipText: { ...typeScale.small, color: color.inkSecondary },
  chipTextSelected: { color: color.onBrand, fontWeight: weight.semibold },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
  },
  switchLabels: { flex: 1, gap: 2 },
  switchLabel: { ...typeScale.body, color: color.ink },
  modalActions: { flexDirection: 'row', gap: space.md, marginTop: space.xs },
  btn: {
    flex: 1,
    borderRadius: radius.sm,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGhost: { borderWidth: 1, borderColor: color.border },
  btnGhostText: {
    color: color.inkSecondary,
    ...typeScale.body,
    fontWeight: weight.semibold,
  },
  btnPrimary: { backgroundColor: color.brand },
  btnPrimaryText: {
    color: color.onBrand,
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
  },
  btnDisabled: { opacity: DISABLED_OPACITY },
});
