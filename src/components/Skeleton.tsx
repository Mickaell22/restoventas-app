import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type DimensionValue,
  type ViewStyle,
} from 'react-native';
import { useReduceMotion } from '../lib/use-reduce-motion';
import { color, duration, radius, shadow, space } from '../theme';

/**
 * Placeholders de carga.
 *
 * Reemplazan al spinner centrado a pantalla completa: el spinner no dice nada
 * sobre lo que viene y hace saltar el layout cuando llegan los datos. El
 * skeleton reserva el sitio con la forma real de la lista.
 *
 * ponytail: pulso propio con `Animated`, sin libreria de shimmer. Techo
 * conocido: es un fade de opacidad, no un barrido de gradiente; para eso
 * haria falta `expo-linear-gradient` y no lo vale.
 */

/** Bloque gris que late. Es la unica primitiva; las formas se componen con el. */
export function Skeleton({
  width,
  height,
  round = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height: number;
  round?: number;
  style?: ViewStyle;
}) {
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: duration.pulse,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: duration.pulse,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <Animated.View
      // El contenido real aun no existe: el lector de pantalla no debe leer
      // los bloques vacios uno por uno.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: round,
          backgroundColor: color.skeleton,
          opacity: reduceMotion
            ? 0.7
            : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
        },
        style,
      ]}
    />
  );
}

/**
 * Lista de tarjetas en carga. Copia la forma de las filas de Productos,
 * Nueva venta e Historial: titulo, linea de apoyo y un bloque a la derecha.
 */
export function CardListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View
      style={styles.list}
      accessibilityLabel="Cargando"
      accessibilityRole="progressbar"
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.card}>
          <View style={styles.cardText}>
            {/* Anchos desparejos para que no parezca una tabla. */}
            <Skeleton height={15} width={i % 3 === 0 ? '55%' : '72%'} />
            <Skeleton height={12} width="38%" />
          </View>
          <Skeleton height={28} width={28} round={radius.full} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: space.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: color.surface,
    marginHorizontal: space.md,
    marginTop: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    ...shadow.card,
  },
  cardText: { flex: 1, gap: space.sm },
});
