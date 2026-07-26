import assert from 'node:assert/strict';
import { color } from './theme';

/**
 * Self-check de contraste WCAG 2.1 de los pares texto/fondo que declara el
 * tema. Corre con `npx tsx src/theme.test.ts`.
 *
 * Existe porque el contraste es la unica regla de diseño que se puede romper
 * sin que se note a ojo: la app venia con zinc-400 (#a1a1aa) como color de
 * texto, que da 2.6:1 sobre blanco. Un par nuevo por debajo del umbral rompe
 * este check en vez de llegar al telefono.
 */

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

/** AA: 4.5:1 para texto normal, 3:1 para texto grande (>=18.66px, o >=14px bold). */
const AA_NORMAL = 4.5;
const AA_LARGE = 3;

const cases: [name: string, fg: string, bg: string, min: number][] = [
  // Texto normal sobre las dos superficies de la app.
  ['ink / surface', color.ink, color.surface, AA_NORMAL],
  ['ink / bg', color.ink, color.bg, AA_NORMAL],
  ['inkSecondary / surface', color.inkSecondary, color.surface, AA_NORMAL],
  ['inkSecondary / bg', color.inkSecondary, color.bg, AA_NORMAL],
  ['inkMuted / surface', color.inkMuted, color.surface, AA_NORMAL],
  ['inkMuted / bg', color.inkMuted, color.bg, AA_NORMAL],

  // Colores semanticos como texto.
  ['dangerText / surface', color.dangerText, color.surface, AA_NORMAL],
  ['dangerText / bg', color.dangerText, color.bg, AA_NORMAL],
  ['success / surface', color.success, color.surface, AA_NORMAL],
  ['brandText / surface', color.brandText, color.surface, AA_NORMAL],
  ['brandText / bg', color.brandText, color.bg, AA_NORMAL],

  // Banda de IA.
  ['brandSoftInk / brandSoft', color.brandSoftInk, color.brandSoft, AA_NORMAL],
  ['brandText / brandSoft', color.brandText, color.brandSoft, AA_NORMAL],

  // Texto sobre relleno de marca: solo botones y badges, siempre >=15px
  // semibold, asi que aplica el umbral de texto grande.
  ['onBrand / brand', color.onBrand, color.brand, AA_LARGE],
  ['onBrand / danger', color.onBrand, color.danger, AA_LARGE],
  ['onBrand / success', color.onBrand, color.success, AA_LARGE],
];

let failures = 0;
for (const [name, fg, bg, min] of cases) {
  const ratio = contrast(fg, bg);
  const ok = ratio >= min;
  if (!ok) failures++;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${name.padEnd(28)} ${ratio.toFixed(2)}:1 (min ${min})`,
  );
}

/**
 * Los tokens de relleno (`brand`, `danger`) NO llegan a AA como texto sobre
 * fondo claro: por eso existen `brandText` y `dangerText`. Se afirma el
 * incumplimiento para que, si alguien aclara u oscurece el relleno, este check
 * avise de que el desdoblamiento quedo sin sentido en vez de dejar dos tokens
 * redundantes.
 */
for (const [name, fill] of [
  ['brand', color.brand],
  ['danger', color.danger],
] as const) {
  assert.ok(
    contrast(fill, color.bg) < AA_NORMAL,
    `color.${name} paso a ser legible como texto normal: revisa si ${name}Text sigue haciendo falta`,
  );
}

assert.equal(failures, 0, `${failures} par(es) de color por debajo de WCAG AA`);
console.log('\ncontraste: todos los pares cumplen WCAG AA');
