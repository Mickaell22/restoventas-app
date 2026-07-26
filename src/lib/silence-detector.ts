/**
 * Deteccion de silencio para el dictado del pedido (VAD por energia).
 *
 * Decide cuando cortar sola una grabacion, para que el mesero no tenga que
 * volver a tocar el boton: dicta el pedido, se calla, y la app transcribe.
 *
 * Logica pura a proposito (sin React ni expo-audio): la pantalla solo empuja
 * muestras y obedece el veredicto. Self-check: `npx tsx src/lib/silence-detector.test.ts`.
 */

export interface MeterSample {
  /** Milisegundos desde que arranco la grabacion. */
  atMs: number;
  /**
   * Nivel que reporta expo-audio. Es opcional en su API y hay dispositivos que
   * no lo entregan; sin el no hay VAD posible (ver `evaluateRecording`).
   */
  metering?: number;
}

export interface SilenceConfig {
  /** Ventana inicial que se usa para medir el ruido ambiente. */
  calibrationMs: number;
  /** Cuanto por encima del piso de ruido tiene que estar para contar como voz. */
  speechMarginDb: number;
  /** Silencio, despues de haber hablado, que dispara el corte. */
  silenceHangMs: number;
  /** Si nunca se detecta voz, se corta igual pasado este tiempo. */
  noSpeechMs: number;
  /** Tope duro pase lo que pase. */
  maxMs: number;
}

export const DEFAULT_SILENCE_CONFIG: SilenceConfig = {
  calibrationMs: 600,
  speechMarginDb: 12,
  silenceHangMs: 3000,
  noSpeechMs: 8000,
  maxMs: 60000,
};

export type StopReason = 'silence' | 'no-speech' | 'max-duration';

export type RecordingVerdict =
  | { action: 'continue'; speaking: boolean }
  | { action: 'stop'; reason: StopReason };

/**
 * Decide si seguir grabando a partir de las muestras acumuladas.
 *
 * El umbral de voz NO es un valor fijo: los docs de expo-audio no especifican
 * rango ni unidad de `metering`, y ademas un comedor con ruido tiene un piso
 * muy distinto al de una cocina vacia. Se mide el ambiente en los primeros
 * `calibrationMs` y se considera voz lo que supere ese piso por
 * `speechMarginDb`. Se toma el **maximo** de la ventana de calibracion, no el
 * promedio, para que un golpe de ruido puntual eleve el piso en vez de pasar
 * despues por voz.
 */
export function evaluateRecording(
  samples: readonly MeterSample[],
  cfg: SilenceConfig = DEFAULT_SILENCE_CONFIG,
): RecordingVerdict {
  if (samples.length === 0) return { action: 'continue', speaking: false };

  const elapsedMs = samples[samples.length - 1].atMs;
  if (elapsedMs >= cfg.maxMs) return { action: 'stop', reason: 'max-duration' };

  const calibration = samples.filter(
    (s) => s.atMs <= cfg.calibrationMs && s.metering !== undefined,
  );
  if (calibration.length === 0) {
    // El dispositivo no reporta nivel: no se puede distinguir voz de silencio.
    // Se degrada a "solo corta por el tope duro" en vez de cortar a ciegas,
    // que arruinaria un dictado valido.
    return { action: 'continue', speaking: false };
  }

  const floor = Math.max(...calibration.map((s) => s.metering as number));
  const speechThreshold = floor + cfg.speechMarginDb;

  let lastSpeechMs: number | null = null;
  for (const s of samples) {
    if (s.atMs <= cfg.calibrationMs || s.metering === undefined) continue;
    if (s.metering > speechThreshold) lastSpeechMs = s.atMs;
  }

  if (lastSpeechMs === null) {
    return elapsedMs >= cfg.noSpeechMs
      ? { action: 'stop', reason: 'no-speech' }
      : { action: 'continue', speaking: false };
  }

  return elapsedMs - lastSpeechMs >= cfg.silenceHangMs
    ? { action: 'stop', reason: 'silence' }
    : { action: 'continue', speaking: true };
}
