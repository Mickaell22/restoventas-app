import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * `true` si el usuario pidio reducir animaciones en los ajustes del sistema.
 *
 * Todo lo que se mueva en la app pasa por aca: el pulso de los skeletons y la
 * entrada del toast. Reducir movimiento nunca oculta contenido, solo lo
 * presenta sin transicion.
 */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReduce(v);
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduce,
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return reduce;
}
