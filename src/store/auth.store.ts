import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

const TOKEN_KEY = 'restoventas_token';
const USER_KEY = 'restoventas_user';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  hydrated: boolean;
  /** Carga la sesion persistida al arrancar la app. */
  hydrate: () => Promise<void>;
  /** Guarda sesion (token + user) tras login/register. */
  setSession: (token: string, user: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,

  hydrate: async () => {
    // `hydrated: true` pase lo que pase: la app sostiene el splash nativo
    // hasta que esta promesa resuelve (ver App.tsx), asi que cualquier camino
    // que no lo marque deja el arranque colgado. Ante un fallo de lectura se
    // arranca sin sesion, que es recuperable (el usuario vuelve a entrar).
    try {
      const [token, userRaw] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(USER_KEY),
      ]);
      let user: AuthUser | null = null;
      try {
        user = userRaw ? (JSON.parse(userRaw) as AuthUser) : null;
      } catch {
        // User persistido corrupto: se ignora y se entra sin sesion.
        user = null;
      }
      set({ token: token ?? null, user, hydrated: true });
    } catch {
      // SecureStore no disponible (keystore del dispositivo con problemas).
      set({ token: null, user: null, hydrated: true });
    }
  },

  setSession: async (token, user) => {
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, token),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(user)),
    ]);
    set({ token, user });
  },

  logout: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
    set({ token: null, user: null });
  },
}));
