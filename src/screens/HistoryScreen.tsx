import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getSale,
  listSales,
  type PaymentMethod,
  type Sale,
} from '../api/sales.api';
import { getSummary, type StatsSummary } from '../api/stats.api';
import { CardListSkeleton, Skeleton } from '../components/Skeleton';
import { toast } from '../components/Toast';
import { apiErrorMessage } from '../lib/api-error';
import { formatPrice } from '../lib/format';
import { todayRange, weekRange } from '../lib/date-range';
import { useAuthStore } from '../store/auth.store';
import {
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

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('es', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  other: 'Otro',
};

function countUnits(sale: Sale) {
  return (sale.items ?? []).reduce((acc, i) => acc + i.qty, 0);
}

function SummaryCard({
  label,
  summary,
}: {
  label: string;
  summary: StatsSummary | null;
}) {
  const count = summary?.count ?? 0;
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={[styles.cardTotal, tabularNums]}>
        {formatPrice(summary?.total ?? 0)}
      </Text>
      <Text style={styles.cardMeta}>
        {count} {count === 1 ? 'venta' : 'ventas'}
      </Text>
    </View>
  );
}

export default function HistoryScreen() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [today, setToday] = useState<StatsSummary | null>(null);
  const [week, setWeek] = useState<StatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Sale | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const day = todayRange();
      const [daySales, daySummary, weekSummary] = await Promise.all([
        listSales(day),
        getSummary(day),
        getSummary(weekRange()),
      ]);
      setSales(daySales);
      setToday(daySummary);
      setWeek(weekSummary);
    } catch (e) {
      setError(apiErrorMessage(e, 'No se pudo cargar el historial.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Recarga al volver a la pestaña: si se registro una venta en "Nueva venta",
  // el historial ya la muestra sin pull-to-refresh manual.
  useFocusEffect(
    useCallback(() => {
      void load(true);
    }, [load]),
  );

  async function openDetail(sale: Sale) {
    setDetail(sale);
    setDetailLoading(true);
    try {
      // El listado no trae los nombres de producto (solo el conteo); el detalle si.
      setDetail(await getSale(sale.id));
    } catch (e) {
      // Se queda con los datos del listado (total y hora ya son correctos), pero
      // hay que decirlo: sin los nombres de producto el modal se ve igual que una
      // venta sin detalle, y quien mira no sabe que esta viendo datos incompletos.
      toast.error(apiErrorMessage(e, 'No se pudo cargar el detalle.'));
    } finally {
      setDetailLoading(false);
    }
  }

  function confirmLogout() {
    // Cerrar sesion borra el token del dispositivo: hay que volver a entrar.
    // Un tap accidental en la esquina no deberia costar eso.
    Alert.alert('Cerrar sesión', '¿Salir de tu cuenta en este dispositivo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: () => void logout(),
      },
    ]);
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.skeletonHeader}>
          <View style={styles.cards}>
            <View style={styles.card}>
              <Skeleton height={13} width="40%" />
              <Skeleton height={22} width="70%" />
              <Skeleton height={12} width="30%" />
            </View>
            <View style={styles.card}>
              <Skeleton height={13} width="55%" />
              <Skeleton height={22} width="65%" />
              <Skeleton height={12} width="30%" />
            </View>
          </View>
        </View>
        <CardListSkeleton count={4} />
      </View>
    );
  }

  if (error && sales.length === 0) {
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
        data={sales}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            colors={[color.brand]}
            tintColor={color.brand}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.hello} numberOfLines={1}>
                Hola, {user?.name ?? ''}
              </Text>
              <TouchableOpacity
                onPress={confirmLogout}
                hitSlop={hitSlop}
                activeOpacity={PRESS_OPACITY}
                accessibilityRole="button"
                accessibilityLabel="Cerrar sesión"
              >
                <Ionicons
                  name="log-out-outline"
                  size={22}
                  color={color.inkSecondary}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.cards}>
              <SummaryCard label="Hoy" summary={today} />
              <SummaryCard label="Esta semana" summary={week} />
            </View>

            {/* Error en una recarga silenciosa: los datos viejos siguen
                visibles, asi que se avisa sin tapar la pantalla. */}
            {error && (
              <View style={styles.inlineErrorRow} accessibilityRole="alert">
                <Ionicons
                  name="alert-circle"
                  size={16}
                  color={color.dangerText}
                />
                <Text style={styles.inlineError}>{error}</Text>
              </View>
            )}

            <Text style={styles.sectionTitle} accessibilityRole="header">
              Ventas de hoy
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={36} color={color.inkMuted} />
            <Text style={styles.stateHint}>
              Todavía no hay ventas hoy. Registra una en la pestaña Nueva venta.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const units = countUnits(item);
          return (
            <TouchableOpacity
              style={styles.sale}
              onPress={() => void openDetail(item)}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel={`Venta de ${formatTime(item.createdAt)}, ${formatPrice(item.total)}`}
              accessibilityHint="Abre el detalle"
            >
              <View style={styles.saleInfo}>
                <Text style={[styles.saleTime, tabularNums]}>
                  {formatTime(item.createdAt)}
                </Text>
                <Text style={styles.saleMeta}>
                  {PAYMENT_LABELS[item.paymentMethod] ?? item.paymentMethod}
                  {units > 0 && ` · ${units} ${units === 1 ? 'ítem' : 'ítems'}`}
                </Text>
              </View>
              <Text style={[styles.saleTotal, tabularNums]}>
                {formatPrice(item.total)}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={color.inkMuted}
              />
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={detail !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setDetail(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">
                Detalle de venta
              </Text>
              <TouchableOpacity
                onPress={() => setDetail(null)}
                hitSlop={hitSlop}
                activeOpacity={PRESS_OPACITY}
                accessibilityRole="button"
                accessibilityLabel="Cerrar detalle"
              >
                <Ionicons name="close" size={24} color={color.inkMuted} />
              </TouchableOpacity>
            </View>

            {detail && (
              <>
                <Text style={styles.modalMeta}>
                  {formatDateTime(detail.createdAt)} ·{' '}
                  {PAYMENT_LABELS[detail.paymentMethod] ?? detail.paymentMethod}
                </Text>

                {detailLoading ? (
                  <ActivityIndicator
                    color={color.brand}
                    style={styles.modalLoader}
                  />
                ) : (
                  <View style={styles.lines}>
                    {(detail.items ?? []).map((item) => (
                      <View key={item.id} style={styles.line}>
                        <Text style={styles.lineName} numberOfLines={1}>
                          {item.product?.name ?? 'Producto'}
                        </Text>
                        <Text style={[styles.lineQty, tabularNums]}>
                          {item.qty} × {formatPrice(item.unitPrice)}
                        </Text>
                        <Text style={[styles.lineSubtotal, tabularNums]}>
                          {formatPrice(item.subtotal)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={[styles.totalValue, tabularNums]}>
                    {formatPrice(detail.total)}
                  </Text>
                </View>
              </>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setDetail(null)}
              activeOpacity={PRESS_OPACITY}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Text style={styles.closeText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  listContent: { padding: space.md, paddingBottom: space.xxl },
  skeletonHeader: { padding: space.md, paddingBottom: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    marginBottom: space.md,
  },
  hello: {
    flex: 1,
    ...typeScale.title,
    fontWeight: weight.bold,
    color: color.ink,
  },
  cards: { flexDirection: 'row', gap: space.md },
  card: {
    flex: 1,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.xs,
    ...shadow.card,
  },
  cardLabel: { ...typeScale.small, color: color.inkMuted },
  cardTotal: {
    ...typeScale.title,
    fontWeight: weight.bold,
    color: color.ink,
  },
  cardMeta: { ...typeScale.caption, color: color.inkMuted },
  sectionTitle: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
    marginTop: space.xl,
    marginBottom: space.xs,
  },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
  },
  inlineError: { flex: 1, ...typeScale.small, color: color.dangerText },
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
  empty: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xxxl,
    paddingHorizontal: space.md,
  },
  sale: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.surface,
    borderRadius: radius.md,
    padding: space.lg,
    marginTop: space.sm,
    gap: space.sm,
    minHeight: TOUCH_TARGET,
    ...shadow.card,
  },
  saleInfo: { flex: 1 },
  saleTime: {
    ...typeScale.bodyLg,
    fontWeight: weight.semibold,
    color: color.ink,
  },
  saleMeta: { ...typeScale.small, color: color.inkMuted, marginTop: 2 },
  saleTotal: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: color.scrim,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: space.xl,
    paddingBottom: space.xxl,
    gap: space.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
    color: color.ink,
  },
  modalMeta: { ...typeScale.small, color: color.inkMuted },
  modalLoader: { marginVertical: space.xl },
  lines: { marginTop: space.sm, gap: 2 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.sm,
    gap: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: color.bg,
  },
  lineName: { flex: 1, ...typeScale.body, color: color.ink },
  lineQty: { ...typeScale.small, color: color.inkMuted },
  lineSubtotal: {
    minWidth: 72,
    textAlign: 'right',
    ...typeScale.body,
    fontWeight: weight.semibold,
    color: color.ink,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.sm,
  },
  totalLabel: { ...typeScale.bodyLg, color: color.inkSecondary },
  totalValue: {
    ...typeScale.title,
    fontWeight: weight.bold,
    color: color.ink,
  },
  closeBtn: {
    marginTop: space.md,
    borderRadius: radius.md,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.bg,
  },
  closeText: {
    color: color.ink,
    ...typeScale.body,
    fontWeight: weight.semibold,
  },
});
