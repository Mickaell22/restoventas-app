import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useReduceMotion } from '../lib/use-reduce-motion';
import {
  color,
  duration,
  hitSlop,
  radius,
  shadow,
  space,
  type as typeScale,
  weight,
} from '../theme';

/**
 * Toast global.
 *
 * Reemplaza a los `Alert.alert` de exito: un `Alert` bloquea y exige un tap
 * para seguir, lo cual es exactamente lo que no queres despues de registrar
 * una venta con gente esperando. Los `Alert` que quedan son los que SI deben
 * frenar al usuario: confirmaciones de acciones destructivas.
 *
 * ponytail: escrito con `Animated` de RN core en vez de sumar una libreria de
 * toasts. Techo conocido: muestra un toast a la vez (el nuevo reemplaza al
 * anterior) y no hay cola ni accion de deshacer. Si algun dia hacen falta,
 * el camino es cambiar `message` por un array y renderizar una pila.
 */

type ToastKind = 'success' | 'error';

interface ToastStore {
  /** Se incrementa en cada `show` para reanimar aunque el texto se repita. */
  id: number;
  message: string;
  kind: ToastKind;
  show: (message: string, kind: ToastKind) => void;
  dismiss: () => void;
}

const useToastStore = create<ToastStore>((set, get) => ({
  id: 0,
  message: '',
  kind: 'success',
  show: (message, kind) => set({ id: get().id + 1, message, kind }),
  dismiss: () => set({ message: '' }),
}));

/** API imperativa: `toast.success('Venta registrada')`. */
export const toast = {
  success: (message: string) => useToastStore.getState().show(message, 'success'),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
};

/** Cuanto queda en pantalla antes de irse solo (rango recomendado: 3-5s). */
const VISIBLE_MS = 3200;

const KIND_STYLE: Record<
  ToastKind,
  { bg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  success: { bg: color.success, icon: 'checkmark-circle' },
  error: { bg: color.danger, icon: 'alert-circle' },
};

/** Se monta una sola vez, por encima del navegador (ver `App.tsx`). */
export function ToastHost() {
  const id = useToastStore((s) => s.id);
  const message = useToastStore((s) => s.message);
  const kind = useToastStore((s) => s.kind);
  const dismiss = useToastStore((s) => s.dismiss);

  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!message) return;

    // VoiceOver/TalkBack: se anuncia sin robar el foco del control actual.
    AccessibilityInfo.announceForAccessibility(message);

    const animate = (toValue: number, ms: number, easing: typeof Easing.quad) =>
      Animated.timing(anim, {
        toValue,
        duration: reduceMotion ? 0 : ms,
        easing,
        useNativeDriver: true,
      });

    // Desde 0 siempre: si el toast anterior salio, `anim` quedo en 0, pero si
    // lo reemplazo uno nuevo a mitad de camino podria estar en cualquier valor.
    anim.setValue(0);
    animate(1, duration.enter, Easing.out(Easing.quad)).start();

    // El ciclo de vida lo mandan DOS temporizadores de JS, no el callback de
    // fin de la animacion. Con `useNativeDriver: true` la animacion corre en el
    // hilo nativo y su callback puede no volver a JS; atar el `dismiss` a el
    // dejaba el toast pegado en pantalla para siempre. La animacion de salida
    // es cosmetica: aunque no termine, el estado se limpia igual.
    const exitTimer = setTimeout(() => {
      animate(0, duration.exit, Easing.in(Easing.quad)).start();
    }, VISIBLE_MS);
    const dismissTimer = setTimeout(
      dismiss,
      VISIBLE_MS + (reduceMotion ? 0 : duration.exit),
    );

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(dismissTimer);
    };
  }, [id, message, reduceMotion, anim, dismiss]);

  if (!message) return null;

  const { bg, icon } = KIND_STYLE[kind];

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { top: insets.top + space.sm },
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-16, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Pressable
        onPress={dismiss}
        hitSlop={hitSlop}
        accessibilityRole="alert"
        accessibilityLabel={message}
        accessibilityHint="Toca para descartar"
        style={[styles.toast, { backgroundColor: bg }]}
      >
        <Ionicons name={icon} size={20} color={color.onBrand} />
        <Text style={styles.text} numberOfLines={3}>
          {message}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    // Por encima de modales y hojas: el toast siempre debe verse.
    zIndex: 100,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    ...shadow.raised,
  },
  text: {
    flex: 1,
    color: color.onBrand,
    ...typeScale.body,
    fontWeight: weight.semibold,
  },
});
