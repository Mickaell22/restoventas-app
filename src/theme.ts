import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Tokens de diseño de RestoVentas. Fuente unica de verdad: ninguna pantalla
 * escribe un color, un tamaño de fuente ni un radio literal.
 *
 * La app es light-only (`userInterfaceStyle: "light"` en app.json), asi que no
 * hay un mapa de tema oscuro. Si algun dia se agrega, este archivo es el unico
 * que cambia.
 */

/**
 * Paleta semantica. Los neutrales son la escala zinc y la marca es la escala
 * orange (las mismas que ya usaba la app, ahora nombradas por su rol).
 *
 * Contraste: los pares texto/fondo declarados aca estan verificados contra
 * WCAG AA en `theme.test.ts`. Dos reglas que salieron de ahi:
 *  - `brand` (#ea580c) NO se usa como color de texto sobre fondo claro: da
 *    3.9:1. Para texto naranja va `brandText` (#c2410c, 5.1:1). `brand` es
 *    para rellenos, y encima de el solo texto blanco >=15px semibold.
 *  - zinc-400 (#a1a1aa) esta prohibido como color de texto: 2.6:1 sobre
 *    blanco. El gris mas claro legible es `inkMuted`.
 */
export const color = {
  /** Fondo de pantalla. */
  bg: '#f4f4f5',
  /** Tarjetas, hojas y barras sobre `bg`. */
  surface: '#ffffff',

  /** Texto principal. */
  ink: '#18181b',
  /** Etiquetas y texto de apoyo con jerarquia media. */
  inkSecondary: '#52525b',
  /**
   * El gris mas claro que sigue siendo legible. Es zinc-500 (#71717a) bajado
   * un punto: zinc-500 da 4.83:1 sobre las tarjetas pero 4.40:1 sobre `bg`, y
   * los textos de estado vacio van justo sobre `bg`.
   */
  inkMuted: '#6b6b74',

  /** Relleno de marca: FAB, botones primarios, chips activos, badges. */
  brand: '#ea580c',
  /** Marca como texto o icono sobre fondo claro. */
  brandText: '#c2410c',
  /** Fondo tenue de marca (banda de IA). */
  brandSoft: '#fff7ed',
  /** Borde sobre `brandSoft`. */
  brandSoftBorder: '#fed7aa',
  /** Texto sobre `brandSoft`. */
  brandSoftInk: '#9a3412',
  /** Texto e iconos sobre `brand`. */
  onBrand: '#ffffff',

  /** Relleno destructivo: boton de grabacion activo, toast de error. */
  danger: '#dc2626',
  /**
   * Destructivo como texto o icono sobre fondo claro. Mismo desdoblamiento que
   * `brand`/`brandText`: red-600 da 4.39:1 sobre `bg`, red-700 da 5.61:1.
   */
  dangerText: '#b91c1c',
  /** Relleno de confirmacion (toast de exito). */
  success: '#15803d',

  /** Bordes de inputs, chips y separadores. */
  border: '#e4e4e7',
  /** Borde que necesita verse contra `surface` (>=3:1 no aplica, es decorativo). */
  borderStrong: '#d4d4d8',

  /** Bloques de carga (skeletons). */
  skeleton: '#e4e4e7',
  /** Velo de modales: 45%, dentro del rango 40-60% que aisla el foreground. */
  scrim: 'rgba(0, 0, 0, 0.45)',
} as const;

/**
 * Escala tipografica fija (no fluida): en movil el usuario mira a DPI
 * constante, asi que escalar por viewport solo agrega ruido. Ratio ~1.2 entre
 * pasos, que es lo que pide una UI de producto con muchos elementos de texto.
 * Una sola familia: la del sistema (SF Pro / Roboto).
 */
export const type = {
  caption: { fontSize: 12, lineHeight: 16 },
  small: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 20 },
  bodyLg: { fontSize: 17, lineHeight: 24 },
  title: { fontSize: 20, lineHeight: 26 },
  display: { fontSize: 28, lineHeight: 34 },
} as const;

export const weight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const satisfies Record<string, TextStyle['fontWeight']>;

/**
 * Cifras de ancho fijo. Va en todo precio, total y cantidad: sin esto las
 * columnas de importes bailan al cambiar de digito.
 */
export const tabularNums = {
  fontVariant: ['tabular-nums'],
} as const satisfies TextStyle;

/** Ritmo de 4pt. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  /** Hojas ancladas al borde inferior. */
  sheet: 20,
  full: 999,
} as const;

/**
 * Elevacion. `shadow*` es iOS y `elevation` es Android; van juntos porque cada
 * plataforma ignora el del otro.
 */
export const shadow = {
  card: {
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  raised: {
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  sheet: {
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
  },
} as const satisfies Record<string, ViewStyle>;

/**
 * Area tactil minima. 48 en las dos plataformas: cumple el minimo de Apple
 * (44pt) y el de Material (48dp) de una, y ahorra la rama por plataforma
 * (que ademas obligaria a importar `Platform` y volveria este archivo no
 * testeable con tsx). Todo control cuyo dibujo sea mas chico compensa con
 * `hitSlop`.
 */
export const TOUCH_TARGET = 48;

/** hitSlop para iconos y botones de texto que se dibujan mas chicos que 44pt. */
export const hitSlop = { top: 10, bottom: 10, left: 10, right: 10 } as const;

/**
 * Duraciones de motion. La UI de producto se usa en flujo: nada por encima de
 * 250ms. La salida es mas rapida que la entrada para que se sienta responsiva.
 */
export const duration = {
  enter: 220,
  exit: 150,
  /** Ciclo del pulso de los skeletons. */
  pulse: 900,
} as const;

/** Opacidad de controles deshabilitados (rango 0.38-0.5 de Material). */
export const DISABLED_OPACITY = 0.45;

/** `activeOpacity` unico para todos los TouchableOpacity de la app. */
export const PRESS_OPACITY = 0.7;
