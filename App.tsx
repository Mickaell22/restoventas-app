import {
  DefaultTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from './src/components/Toast';
import RootNavigator from './src/navigation/RootNavigator';
import { useAuthStore } from './src/store/auth.store';
import { color } from './src/theme';

// El splash nativo se sostiene hasta saber si hay sesion persistida. Sin esto
// la app parpadea: splash -> pantalla vacia -> Login (o Productos). El `catch`
// cubre el caso de que el modulo ya lo haya ocultado por su cuenta.
//
// A proposito NO se llama a `SplashScreen.setOptions`: su unico efecto util
// (`fade`) es solo iOS, y en Expo Go el modulo avisa por consola en cada
// arranque de que la opcion no aplica. Si algun dia se pule el arranque en
// iOS, va guardado tras un chequeo de entorno con `expo-constants`.
SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Tema de React Navigation con los tokens de la app: sin esto los fondos de
 * las transiciones entre pantallas son el blanco por defecto y se ve un
 * destello contra el gris de las pantallas.
 */
const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: color.brand,
    background: color.bg,
    card: color.surface,
    text: color.ink,
    border: color.border,
  },
};

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrated = useAuthStore((s) => s.hydrated);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  // Mientras no haya sesion resuelta se devuelve null: lo que se ve es el
  // splash nativo, no una pantalla en blanco.
  if (!hydrated) return null;

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <RootNavigator />
      </NavigationContainer>
      {/* Fuera del NavigationContainer: se dibuja por encima de modales. */}
      <ToastHost />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
