# Design

Sistema visual de RestoVentas tal como esta implementado. La fuente de verdad
ejecutable es `src/theme.ts`; este documento explica el porque. Si los dos se
contradicen, manda el codigo y este archivo esta desactualizado.

## Theme

**Light-only.** `userInterfaceStyle: "light"` en `app.json`. No hay mapa de
tema oscuro y no es una omision: la app se usa en un salon iluminado y a
menudo con sol entrando, donde el modo claro tiene mejor legibilidad. Si algun
dia se agrega, `src/theme.ts` es el unico archivo que cambia.

**Estrategia de color: restrained.** Neutrales (zinc) para todo, y un unico
acento de marca que aparece solo en acciones primarias, seleccion actual e
indicadores de estado. El naranja no decora.

## Color Palette

### Superficies

| Token | Valor | Uso |
|---|---|---|
| `bg` | `#f4f4f5` | Fondo de pantalla |
| `surface` | `#ffffff` | Tarjetas, hojas, barras |
| `scrim` | `rgba(0,0,0,0.45)` | Velo de modales |

### Texto

| Token | Valor | Contraste (surface / bg) | Uso |
|---|---|---|---|
| `ink` | `#18181b` | 17.72 / 16.12 | Texto principal |
| `inkSecondary` | `#52525b` | 7.73 / 7.03 | Etiquetas, jerarquia media |
| `inkMuted` | `#6b6b74` | 5.28 / 4.80 | El gris mas claro legible |

### Marca y semanticos

| Token | Valor | Uso |
|---|---|---|
| `brand` | `#ea580c` | **Relleno**: FAB, botones primarios, chips activos, badges |
| `brandText` | `#c2410c` | **Texto/icono** de marca sobre fondo claro |
| `brandSoft` | `#fff7ed` | Fondo de la banda de IA |
| `brandSoftBorder` | `#fed7aa` | Borde sobre `brandSoft` |
| `brandSoftInk` | `#9a3412` | Texto sobre `brandSoft` |
| `danger` | `#dc2626` | **Relleno** destructivo (boton de grabacion activo, toast de error) |
| `dangerText` | `#b91c1c` | **Texto/icono** destructivo sobre fondo claro |
| `success` | `#15803d` | Relleno del toast de exito |
| `onBrand` | `#ffffff` | Texto sobre cualquier relleno saturado |
| `border` | `#e4e4e7` | Inputs, chips, separadores |
| `skeleton` | `#e4e4e7` | Bloques de carga |

### La regla que hay que recordar

**El token base es relleno; el `*Text` es texto.** `brand` sobre blanco da
3.56:1 y `danger` sobre `bg` da 4.39:1 — los dos por debajo de AA para texto
normal. Por eso existen `brandText` y `dangerText`.

`src/theme.test.ts` afirma las dos direcciones: que los pares de texto cumplen
AA, y que los rellenos **no** lo cumplen (si algun dia lo hicieran, el
desdoblamiento sobraria y el check avisa). Correr con
`npx tsx src/theme.test.ts`.

Prohibido como color de texto: zinc-400 (`#a1a1aa`), que es lo que la app usaba
antes y da 2.6:1 sobre blanco.

## Typography

Una sola familia: **la del sistema** (SF Pro en iOS, Roboto en Android). No hay
fuente custom y es deliberado — una UI de producto no necesita pareja
display/body, y evitar `expo-font` mantiene el arranque sin estados de carga
de tipografia.

Escala **fija**, no fluida: en movil el usuario mira a DPI constante, asi que
escalar por viewport solo agrega ruido. Ratio ~1.2.

| Token | Size / Line height | Uso |
|---|---|---|
| `caption` | 12 / 16 | Etiquetas de tab, texto de ayuda, meta de tarjetas |
| `small` | 13 / 18 | Etiquetas de campo, metadatos de fila, chips |
| `body` | 15 / 20 | Texto corrido, botones secundarios |
| `bodyLg` | 17 / 24 | Inputs, nombres de producto, botones primarios |
| `title` | 20 / 26 | Titulos de hoja, totales de tarjeta |
| `display` | 28 / 34 | Titulo de login, total del carrito |

Pesos: `regular` 400, `medium` 500, `semibold` 600, `bold` 700.

**`tabularNums` es obligatorio en todo numero** (precios, totales, cantidades,
horas). Sin cifras de ancho fijo las columnas de importes bailan al cambiar de
digito, que es el tipo de detalle que separa una app de una demo.

## Spacing & Shape

Ritmo de **4pt**: `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 20, `xxl` 24,
`xxxl` 32.

Radios: `sm` 8 (inputs, botones), `md` 12 (tarjetas), `lg` 16 (tarjeta de
login), `sheet` 20 (hojas ancladas abajo), `full` 999 (chips, badges, FAB).

Elevacion en tres pasos — `card` (tarjetas de lista), `raised` (FAB, toast),
`sheet` (panel del carrito, con sombra hacia arriba). Cada uno lleva `shadow*`
de iOS y `elevation` de Android juntos, porque cada plataforma ignora el del
otro.

## Components

Vocabulario unico en toda la app. Si el boton "Guardar" se ve distinto en dos
pantallas, una de las dos esta mal.

- **Boton primario**: `brand`, texto `onBrand` bodyLg bold, minHeight 48,
  radius `sm`. Deshabilitado = `DISABLED_OPACITY` (0.45) + `accessibilityState`.
- **Boton fantasma**: borde `border`, texto `inkSecondary` semibold.
- **Input**: borde `border`, minHeight 48, texto bodyLg, **con etiqueta
  visible arriba** — nunca solo placeholder. Los obligatorios llevan asterisco
  en `dangerText`; los complejos llevan texto de ayuda persistente debajo.
- **Chip**: pildora, seleccionado = relleno `brand` + texto `onBrand`, y
  siempre `accessibilityState={{ selected }}`.
- **Tarjeta de lista**: `surface`, radius `md`, sombra `card`, margen
  horizontal `md`.
- **Hoja modal**: anclada abajo, radios superiores `sheet`, cabecera con
  titulo + boton de cierre, sobre `scrim`.
- **Skeleton** (`src/components/Skeleton.tsx`): reemplaza al spinner a
  pantalla completa. Reserva el sitio con la forma real de la lista, asi que
  al llegar los datos no salta el layout. Anchos desparejos a proposito.
- **Toast** (`src/components/Toast.tsx`): confirmaciones y errores no
  bloqueantes. Arriba, respetando el inset, por encima de modales. Se va solo
  a los 3.2s. **Un `Alert` solo para lo destructivo.**

### Estados obligatorios

Todo control interactivo tiene: default, pressed (`PRESS_OPACITY` 0.7),
disabled, y — si dispara red — loading. Toda lista tiene: skeleton, vacio con
accion que ensena la interfaz, y error con icono, causa y boton de reintento.

## Iconography

**Ionicons via `@expo/vector-icons`**, con import directo por set
(`import Ionicons from '@expo/vector-icons/Ionicons'`) para no arrastrar el
barrel completo. Un solo set en toda la app.

Relleno vs contorno marca jerarquia, no capricho: las tabs usan la variante
rellena cuando estan activas y `-outline` cuando no. Los iconos de estado
vacio y de error van en `-outline` a 36-40pt en `inkMuted`.

Nada de emoji como icono y nada de caracteres tipograficos haciendo de icono
(la app tenia `+`, `−` y las palabras "Editar"/"Eliminar" en ese rol).

## Motion

Duraciones: `enter` 220ms, `exit` 150ms, `pulse` 900ms. **La salida es mas
rapida que la entrada** para que la UI se sienta responsiva.

Solo se anima `opacity` y `transform`, siempre con `useNativeDriver: true`.

Todo movimiento pasa por `useReduceMotion()` (`src/lib/use-reduce-motion.ts`).
Con movimiento reducido el contenido se presenta igual, sin transicion — nunca
se oculta.

No hay animaciones de entrada al montar pantallas. La app carga dentro de una
tarea; nadie quiere mirarla cargar.

## Haptics

`expo-haptics`, y con criterio:

- `impactAsync(Light)` al agregar un producto al carrito — el mesero toca sin
  mirar.
- `impactAsync(Medium)` al empezar y terminar de grabar.
- `notificationAsync(Success | Warning | Error)` en el resultado de registrar
  una venta, guardar/eliminar un producto e interpretar un pedido con IA.

## Layout & Safe areas

Las tres pestanas van dentro del bottom-tab navigator, que ya aplica el inset
superior (header nativo) y el inferior (tab bar). **Login es la excepcion**:
va en el stack con `headerShown: false`, asi que aplica `useSafeAreaInsets()`
por su cuenta. El toast tambien, porque se dibuja fuera del navegador.

Navegacion: 3 pestanas (limite recomendado: 5), siempre con icono **y**
etiqueta.
