import assert from 'node:assert/strict';
import {
  DEFAULT_SILENCE_CONFIG as CFG,
  evaluateRecording,
  type MeterSample,
} from './silence-detector';

/** Corre con `npx tsx src/lib/silence-detector.test.ts`. */

const POLL_MS = 200;

/**
 * Construye la serie de muestras que produciria un poll cada 200ms.
 * `level(atMs)` devuelve el nivel medido, o `undefined` para simular un
 * dispositivo que no reporta metering.
 */
function record(
  durationMs: number,
  level: (atMs: number) => number | undefined,
): MeterSample[] {
  const out: MeterSample[] = [];
  for (let t = POLL_MS; t <= durationMs; t += POLL_MS) {
    out.push({ atMs: t, metering: level(t) });
  }
  return out;
}

const QUIET = -50; // piso de ruido ambiente
const VOICE = -25; // voz por encima del margen de 12 dB

// 1. Sin muestras todavia: nunca corta.
assert.deepEqual(evaluateRecording([]), {
  action: 'continue',
  speaking: false,
});

// 2. Silencio de punta a punta: corta por no-speech al llegar al limite.
assert.deepEqual(evaluateRecording(record(CFG.noSpeechMs, () => QUIET)), {
  action: 'stop',
  reason: 'no-speech',
});

// 3. ...pero no antes de tiempo.
assert.deepEqual(evaluateRecording(record(CFG.noSpeechMs - 1000, () => QUIET)), {
  action: 'continue',
  speaking: false,
});

// 4. Habla y se calla 3s: corta por silencio. Este es el caso que pidio el
//    usuario ("despues de 3 segundos de no escuchar nada").
const hablaYCalla = record(1000 + CFG.silenceHangMs, (t) =>
  t > CFG.calibrationMs && t <= 1000 ? VOICE : QUIET,
);
assert.deepEqual(evaluateRecording(hablaYCalla), {
  action: 'stop',
  reason: 'silence',
});

// 5. Habla y se calla solo 2s: sigue grabando (una pausa entre platos no
//    debe cortar el pedido a la mitad).
const pausaCorta = record(1000 + 2000, (t) =>
  t > CFG.calibrationMs && t <= 1000 ? VOICE : QUIET,
);
assert.deepEqual(evaluateRecording(pausaCorta), {
  action: 'continue',
  speaking: true,
});

// 6. Habla sin parar: sigue grabando.
assert.deepEqual(
  evaluateRecording(record(5000, (t) => (t > CFG.calibrationMs ? VOICE : QUIET))),
  { action: 'continue', speaking: true },
);

// 7. Ruido ambiente ALTO y constante: la calibracion sube el piso, asi que el
//    ruido no se confunde con voz. Sin esto, un comedor lleno haria que la
//    grabacion no cortara nunca.
assert.deepEqual(evaluateRecording(record(CFG.noSpeechMs, () => -20)), {
  action: 'stop',
  reason: 'no-speech',
});

// 8. Dispositivo que no reporta metering: no se puede hacer VAD, asi que NO
//    corta por silencio (cortar a ciegas arruinaria un dictado valido).
assert.deepEqual(evaluateRecording(record(CFG.noSpeechMs, () => undefined)), {
  action: 'continue',
  speaking: false,
});

// 9. ...pero el tope duro lo corta igual.
assert.deepEqual(evaluateRecording(record(CFG.maxMs, () => undefined)), {
  action: 'stop',
  reason: 'max-duration',
});

// 10. El tope duro manda incluso mientras se esta hablando.
assert.deepEqual(
  evaluateRecording(record(CFG.maxMs, (t) => (t > CFG.calibrationMs ? VOICE : QUIET))),
  { action: 'stop', reason: 'max-duration' },
);

console.log('OK silence-detector');
