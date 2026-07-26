@AGENTS.md

# RestoVentas — App movil (CLAUDE.md)

App Expo (React Native) + TypeScript, SDK 57. Consume el backend NestJS
(repo `restoventas-backend`). Aca van decisiones e invariantes (el "por que"),
no el changelog. Para instalar/correr, ver `README.md`.

## Stack y estructura
- Navegacion: React Navigation (stack de auth + bottom tabs). `src/navigation/RootNavigator.tsx`.
- Estado: Zustand. Sesion en `src/store/auth.store.ts`.
- HTTP: Axios centralizado en `src/api/client.ts`.
- Carpetas: `src/screens`, `src/api`, `src/store`, `src/navigation`.

## Decisiones / gotchas
- **Cliente API unico** (`src/api/client.ts`): un interceptor adjunta el JWT a
  cada request y, ante un 401, limpia la sesion (logout). `baseURL` viene de
  `EXPO_PUBLIC_API_URL`. No crear instancias de Axios sueltas.
- **`EXPO_PUBLIC_*` se inyecta en tiempo de bundle de Metro.** Cambiar el `.env`
  NO se refleja con Fast Refresh: hay que reiniciar Metro con `expo start -c`.
- **Sesion persistida en SecureStore** (token + user). `hydrate` tolera JSON
  corrupto: si el user guardado no parsea, arranca sin sesion en vez de dejar la
  app trabada en el splash.
- **Carrito de venta:** la lógica de mutación/total vive en `src/store/cart.logic.ts`
  (funciones puras, sin Zustand ni RN) y `cart.store.ts` es solo el wrapper de
  estado. Esto la hace testeable sin runner de RN: `cart.logic.test.ts` corre con
  `npx tsx src/store/cart.logic.test.ts`. El **total del cliente es referencial**;
  el monto autoritativo lo recalcula el backend con los precios de la BD al hacer
  `POST /sales` (no se confía en el precio del cliente). Los `*.test.ts` se excluyen
  del `tsconfig` para no arrastrar `@types/node` al bundle de la app.
- **Rangos de fecha del historial** (`src/lib/date-range.ts`): se calculan en la
  zona del telefono y se mandan como instantes ISO; el backend los compara contra
  `sales.created_at`, que es `timestamptz`. "Semana" = semana calendario desde el
  lunes, no los ultimos 7 dias. Self-check: `npx tsx src/lib/date-range.test.ts`.
- **El historial recarga con `useFocusEffect`, no solo al montar:** las tabs no se
  desmontan, asi que sin eso una venta registrada en "Nueva venta" no aparecia al
  volver a Historial. La recarga por foco es silenciosa (no muestra el spinner
  fullscreen) para no parpadear en cada cambio de pestaña.
- **Marca:** naranja `#ea580c`. La app es **light-only** (`userInterfaceStyle: "light"`
  en `app.json`); no hay modo oscuro, asi que los hallazgos de theming/dark-mode
  no aplican mientras siga siendo light-only.
- **`src/theme.ts` es la unica fuente de tokens.** Ninguna pantalla escribe un
  color, un tamaño de fuente, un radio ni un espaciado literal. El archivo se
  mantiene **puro a proposito** (solo `import type` de react-native, sin
  `Platform`) para que `tsx` pueda ejecutarlo en el self-check; si le agregas un
  import con runtime, rompes `theme.test.ts`.
- **Regla de color que hay que recordar: el token base es relleno, el `*Text`
  es texto.** `brand` (#ea580c) sobre blanco da 3.56:1 y `danger` (#dc2626)
  sobre el fondo da 4.39:1: los dos **fallan** WCAG AA como texto normal. Para
  texto van `brandText` y `dangerText`. `theme.test.ts` afirma las dos
  direcciones (que los pares de texto cumplen AA y que los rellenos no), asi
  que un color nuevo mal elegido rompe el check en vez de llegar al telefono.
  Corre con `npx tsx src/theme.test.ts`. Prohibido zinc-400 (`#a1a1aa`) como
  color de texto: 2.6:1.
- **El dictado se corta solo por silencio** (`src/lib/silence-detector.ts`, con
  self-check). El umbral de voz **no es un valor fijo**: los docs de expo-audio
  no definen rango ni unidad de `metering`, y el piso de ruido de un comedor
  lleno no se parece al de una cocina vacia. Se mide el ambiente en los
  primeros 600 ms (tomando el **maximo**, no el promedio) y se considera voz lo
  que lo supere por 12 dB. Tres cortes distintos: 3 s de silencio tras hablar,
  8 s sin voz nunca (no sube el audio: ahorra la llamada al STT), y tope duro
  de 60 s. Si el dispositivo no reporta `metering`, el detector **no corta por
  silencio** — degradar a cortar a ciegas arruinaria un dictado valido.
  Requiere `isMeteringEnabled: true` en las opciones del recorder.
- **El muestreo del microfono NO usa `useAudioRecorderState`.** Ese hook
  re-renderiza la pantalla en cada tick y debajo hay una FlatList de productos.
  Va un `setInterval` propio, las muestras en un ref, y solo se toca el estado
  cuando cambia el segundo o el flag de voz (como mucho un re-render/s).
- **`apiErrorMessage` (`src/lib/api-error.ts`) es el unico traductor de errores
  de red.** Ninguna pantalla debe escribir "Revisa tu conexion" por su cuenta:
  las pantallas lo decian ante *cualquier* fallo, incluso con el servidor
  respondiendo 409, y eso mandaba a diagnosticar la red a quien tenia un
  problema de datos. La distincion es `err.response`: si no existe, la peticion
  nunca llego (ahi si es la red); si existe, el mensaje refleja lo que dijo el
  servidor.
- **Toast para lo que informa, `Alert` solo para lo destructivo.** Confirmar
  una venta con un dialogo que hay que cerrar cuesta un tap delante de un
  cliente que espera; por eso los exitos van por `toast` (`src/components/Toast.tsx`).
  Los `Alert` que quedan son los que **deben** frenar: eliminar producto,
  vaciar carrito, cerrar sesion, y el permiso de microfono denegado (que pide
  una accion fuera de la app).
- **Skeletons, no spinner a pantalla completa** (`src/components/Skeleton.tsx`):
  reservan el sitio con la forma real de la lista, asi no salta el layout al
  llegar los datos.
- **Todo movimiento pasa por `useReduceMotion()`** (`src/lib/use-reduce-motion.ts`).
  Con movimiento reducido el contenido se muestra igual, sin transicion; nunca
  se oculta.
- **Safe areas:** las tres pestañas van dentro del bottom-tab navigator, que ya
  aplica el inset de arriba (header nativo) y el de abajo (tab bar) — no hace
  falta tocarlas. Las excepciones que **si** aplican insets a mano son
  `LoginScreen` (va en el stack con `headerShown: false`) y el `ToastHost`
  (se dibuja fuera del navegador).
- **El splash nativo se sostiene hasta que `hydrate()` resuelve** (`App.tsx`
  llama a `preventAutoHideAsync` y oculta al pasar `hydrated`). Consecuencia:
  **`hydrate` tiene que marcar `hydrated: true` en todos los caminos**, incluso
  si SecureStore falla. Un camino que no lo haga ya no da un spinner infinito,
  da un arranque colgado en el splash.
- **No vuelvas a agregar `SplashScreen.setOptions`.** Estuvo y se quito: su
  unica opcion util (`fade`) es solo iOS, y en Expo Go el modulo emite un
  Console Warning en cada arranque diciendo que no aplica. El splash
  personalizado del plugin **tampoco se ve en Expo Go** (toca archivos nativos
  y Expo Go tiene los suyos fijos): se verifica en un dev build o en EAS.
- **El toast no puede depender del callback de `Animated.timing`.** Con
  `useNativeDriver: true` la animacion corre en el hilo nativo y ese callback
  puede no volver nunca a JS; atado a el, el toast quedaba pegado en pantalla
  para siempre. El ciclo de vida lo mandan dos `setTimeout` de JS y la
  animacion de salida es cosmetica. Misma precaucion para cualquier animacion
  futura de la que dependa un cambio de estado.
- **Iconos:** `@expo/vector-icons` con **import directo** por set
  (`import Ionicons from '@expo/vector-icons/Ionicons'`) para no arrastrar el
  barrel completo. Un solo set en toda la app; relleno vs `-outline` marca
  jerarquia (tab activa vs inactiva). Nada de emoji ni de caracteres
  tipograficos (`+`, `−`) haciendo de icono.
- **Logo:** las fuentes vectoriales editables estan en `assets/logo/*.svg`; los
  PNG de la app (icon, adaptive, splash, favicon) se regeneran con `rsvg-convert`.
  Ojo con el splash: `assets/splash-icon.png` se genera desde **`mark.svg`**
  (R blanca sobre transparente), **no** desde `splash.svg`. El plugin
  `expo-splash-screen` centra la imagen sobre `backgroundColor`, asi que una
  imagen a sangre con su propio degradado se veria como un cuadrado con bordes
  recortados sobre el naranja plano.

## Probar en el telefono (ver tambien AGENTS.md)
- **Por WiFi (preferido, sin cable):** poner `EXPO_PUBLIC_API_URL=http://<IP_LAN_PC>:3000`
  en `.env`, correr `expo start` (SIN `--android`) y en Expo Go abrir manualmente
  `exp://<IP_LAN_PC>:8081`. El telefono y la PC deben estar en la misma WiFi y la
  PC corriendo Metro + backend. Fast Refresh actualiza los cambios de codigo solo.
- **SDK 57 exige Expo Go 57** (no el de Play Store, que puede ir atrasado).
- App 100% standalone (sin PC) = EAS Build + backend desplegado. **Pendiente para
  la semana 3**, junto con el VPS: una APK contra `localhost`/IP LAN no sirve
  fuera de esta WiFi, asi que el build y el despliegue van juntos o no van.
