import Ionicons from '@expo/vector-icons/Ionicons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HistoryScreen from '../screens/HistoryScreen';
import LoginScreen from '../screens/LoginScreen';
import NewSaleScreen from '../screens/NewSaleScreen';
import ProductsScreen from '../screens/ProductsScreen';
import { useAuthStore } from '../store/auth.store';
import { color, type as typeScale, weight } from '../theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Icono base por pestaña; el sufijo -outline se usa cuando no esta activa.
// Relleno vs contorno es la unica diferencia de estilo: un solo set (Ionicons)
// y un solo nivel de jerarquia.
const TAB_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Productos: 'fast-food',
  'Nueva venta': 'cart',
  Historial: 'receipt',
};

function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        // `brandText` y no `brand`: la etiqueta activa es texto de 12px, y
        // #ea580c sobre blanco da 3.56:1 (por debajo de AA). Ver theme.test.ts.
        tabBarActiveTintColor: color.brandText,
        tabBarInactiveTintColor: color.inkMuted,
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.border,
        },
        tabBarLabelStyle: {
          ...typeScale.caption,
          fontWeight: weight.medium,
        },
        headerStyle: { backgroundColor: color.surface },
        headerShadowVisible: false,
        headerTintColor: color.ink,
        headerTitleStyle: {
          ...typeScale.bodyLg,
          fontWeight: weight.bold,
        },
        tabBarIcon: ({ color: tint, size, focused }) => {
          const base = TAB_ICONS[route.name] ?? 'ellipse';
          const name = (
            focused ? base : `${base}-outline`
          ) as keyof typeof Ionicons.glyphMap;
          return <Ionicons name={name} size={size} color={tint} />;
        },
      })}
    >
      <Tab.Screen name="Productos" component={ProductsScreen} />
      <Tab.Screen name="Nueva venta" component={NewSaleScreen} />
      <Tab.Screen name="Historial" component={HistoryScreen} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  // La hidratacion de la sesion se resuelve en App.tsx mientras el splash
  // nativo sigue en pantalla; al llegar aca ya hay respuesta.
  const token = useAuthStore((s) => s.token);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? (
        <Stack.Screen name="App" component={AppTabs} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
}
