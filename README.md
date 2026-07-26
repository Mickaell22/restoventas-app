<div align="center">

<img src="./docs/screenshots/hero.png" alt="RestoVentas — productos, venta en curso e historial del dia" width="820"/>

<br/>

<img src="./docs/screenshots/title.svg" alt="RestoVentas" width="560"/>

### App movil para registrar las ventas de un restaurante — el mesero dicta el pedido y la IA arma el carrito.

**"Dos hamburguesas y una cola" — hablado o escrito — se convierte en items del carrito con los precios reales del catalogo.**
<br/>
**React Native (Expo) + TypeScript contra una API NestJS. Sin mocks: cada pantalla consume el backend de verdad.**

<br/>

[![Stars](https://img.shields.io/github/stars/Mickaell22/restoventas-app?style=social)](https://github.com/Mickaell22/restoventas-app)

<br/>

[![Pedido por IA](https://img.shields.io/badge/Pedido-por_IA-ea580c?style=for-the-badge)](#pedido-por-ia)
[![Dictado por voz](https://img.shields.io/badge/Dictado-por_voz-16a34a?style=for-the-badge)](#pedido-por-ia)
[![Sistema de diseño](https://img.shields.io/badge/Diseño-tokens_+_WCAG_AA-0284c7?style=for-the-badge)](#diseño-y-accesibilidad)
[![Offline-aware](https://img.shields.io/badge/Errores-de_red_diferenciados-7c3aed?style=for-the-badge)](#detalles-que-solo-se-ven-en-el-telefono)

<br/>

### Stack

[![Expo](https://img.shields.io/badge/Expo-SDK_57-000020?style=for-the-badge&logo=expo&logoColor=white)](https://docs.expo.dev/versions/v57.0.0/)
[![React Native](https://img.shields.io/badge/React_Native-0.86-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Zustand](https://img.shields.io/badge/Zustand-estado-443E38?style=for-the-badge)](https://zustand.docs.pmnd.rs)
[![NestJS](https://img.shields.io/badge/API-NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://github.com/Mickaell22/restoventas-backend)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[**Demo**](#demo) • [**Pedido por IA**](#pedido-por-ia) • [**Como correr**](#como-correr) • [**Arquitectura**](#arquitectura) • [**Backend**](https://github.com/Mickaell22/restoventas-backend)

</div>

---

## Demo

<div align="center">

<img src="./docs/screenshots/pedido-ia.gif" alt="Escribir el pedido en lenguaje natural y ver el carrito armarse solo" width="300"/>

<br/>
<em>Un pedido en lenguaje natural entra en el carrito con sus cantidades y su total, listo para confirmar.<br/>
En la grabacion el pedido va escrito; el boton de microfono hace lo mismo dictando.</em>

</div>

| Login | Productos | Nueva venta | Historial |
|:---:|:---:|:---:|:---:|
| <img src="./docs/screenshots/login.png" width="180"/> | <img src="./docs/screenshots/productos.png" width="180"/> | <img src="./docs/screenshots/nueva-venta.png" width="180"/> | <img src="./docs/screenshots/historial.png" width="180"/> |

## Que hace

- **Login con JWT** — el token se guarda en SecureStore y un interceptor de Axios lo adjunta a cada peticion; ante un 401 la sesion se limpia sola.
- **Catalogo de productos** — crear, editar, eliminar y activar/desactivar, con categorias y validacion de nombre y precio.
- **Venta en curso** — buscador de productos activos, carrito con steppers, metodo de pago y total. El total que ves es referencial: **el monto autoritativo lo recalcula el servidor** con los precios de la base al confirmar.
- **Pedido por IA** — texto o dictado por voz que precarga el carrito (ver abajo).
- **Historial y totales** — ventas del dia con su detalle, mas tarjetas de hoy y de la semana calendario, calculadas en la zona horaria del telefono.

## Pedido por IA

Es la feature central del proyecto. El mesero no busca productos en una lista: dicta el pedido como se lo dijeron.

```mermaid
flowchart LR
    A["Voz o texto<br/>'dos hamburguesas y una cola'"] --> B["POST /ai/transcribe<br/>(Whisper, solo si es voz)"]
    B --> C["POST /ai/parse-order<br/>(DeepSeek)"]
    A --> C
    C --> D["Saneo contra el<br/>catalogo real"]
    D --> E["Carrito precargado"]
    E --> F["POST /sales<br/>precios de la BD"]
```

Tres decisiones que sostienen la feature:

- **La salida del LLM nunca se confia cruda.** El backend filtra la respuesta contra el catalogo activo: descarta `productId` alucinados, cantidades invalidas y duplicados. Si el modelo inventa un producto, no llega al carrito.
- **El precio jamas lo pone la IA.** El parseo solo aporta `{ productId, qty }`; el importe sale de la base de datos al registrar la venta.
- **El dictado se corta solo.** El detector de silencio mide el ruido ambiente en los primeros 600 ms y considera voz lo que lo supere por 12 dB — un comedor lleno y una cocina vacia no tienen el mismo piso de ruido, asi que el umbral no puede ser un valor fijo. Si el dispositivo no reporta niveles de audio, no corta a ciegas.

Cuando la IA no entiende, lo dice: pedido vacio muestra "No entendi el pedido", y si el servicio no esta configurado o esta caido, el mensaje invita a armar el pedido a mano en vez de dejar la pantalla trabada.

## Diseño y accesibilidad

- **`src/theme.ts` es la unica fuente de tokens** (color, tipografia, espaciado 4pt, radios, elevacion, motion). Ninguna pantalla escribe un color literal.
- **El contraste se verifica en un test, no a ojo**: `src/theme.test.ts` afirma WCAG AA sobre la paleta y encontro tres fallos reales antes de que llegaran al telefono. La regla que codifica: el token base es relleno, el `*Text` es texto (el naranja de marca da 3.56:1 y no sirve para texto normal).
- Objetivos tactiles de 48pt, importes en `tabular-nums`, y todo movimiento pasa por `useReduceMotion()`.
- Skeletons con la forma real de la lista en vez de un spinner a pantalla completa; toasts para lo que informa y dialogos solo para lo destructivo.

Los criterios completos estan en [`DESIGN.md`](DESIGN.md) y las decisiones de producto en [`PRODUCT.md`](PRODUCT.md).

## Detalles que solo se ven en el telefono

Probar la app en un dispositivo real (no en el emulador) destapo cosas que ni el compilador ni leer el codigo detectaban:

- **Un solo traductor de errores de red** (`src/lib/api-error.ts`). Las pantallas decian "Revisa tu conexion" ante *cualquier* fallo, incluso con el servidor respondiendo 409: mandaban a diagnosticar la red a quien tenia un problema de datos. La distincion es si existe `err.response`.
- **El toast no depende del callback de `Animated`.** Con `useNativeDriver`, ese callback puede no volver nunca a JS y el toast se quedaba pegado en pantalla para siempre.
- **El splash se sostiene hasta que resuelve la sesion**, y por eso `hydrate` marca `hydrated` en todos los caminos: si SecureStore fallaba, la app quedaba colgada en el splash.

## Arquitectura

```
src/
  theme.ts      tokens de diseño (color, tipografia, espaciado, motion)
  api/          cliente Axios unico con interceptor de token + llamadas por dominio
  store/        Zustand: sesion (SecureStore) y carrito sobre logica pura
  screens/      Login, Productos, Nueva venta, Historial
  navigation/   stack de auth + bottom tabs segun haya sesion
  components/   Toast y Skeleton compartidos
  lib/          logica pura: rangos de fecha, formato, errores, deteccion de silencio
```

La logica no trivial vive en funciones puras fuera de React, asi se puede ejecutar
sin runner de React Native:

```bash
npx tsx src/store/cart.logic.test.ts        # mutaciones y total del carrito
npx tsx src/lib/date-range.test.ts          # rangos "hoy" y "semana" por zona horaria
npx tsx src/theme.test.ts                   # contraste WCAG AA de la paleta
npx tsx src/lib/silence-detector.test.ts    # corte automatico del dictado
```

## Como correr

Necesitas el [backend](https://github.com/Mickaell22/restoventas-backend) corriendo.

```bash
npm install
cp .env.example .env    # ajustar EXPO_PUBLIC_API_URL a la URL del backend
npx expo start
```

| Donde corres la app | `EXPO_PUBLIC_API_URL` |
|---|---|
| Emulador Android | `http://10.0.2.2:3000` |
| Telefono fisico (misma WiFi) | `http://<IP_LAN_de_tu_PC>:3000` |

> **Telefono fisico:** corre `npx expo start` (sin `--android`) y abri `exp://<IP_LAN>:8081` en Expo Go. Requiere **Expo Go 57** para SDK 57.
>
> `EXPO_PUBLIC_*` se inyecta al construir el bundle: si cambias el `.env`, reinicia Metro con `npx expo start -c`.

## Licencia

MIT — ver [LICENSE](LICENSE).
