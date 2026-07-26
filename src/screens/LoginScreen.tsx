import Ionicons from '@expo/vector-icons/Ionicons';
import { AxiosError } from 'axios';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { login as loginRequest } from '../api/auth.api';
import { apiErrorMessage } from '../lib/api-error';
import { useAuthStore } from '../store/auth.store';
import {
  DISABLED_OPACITY,
  PRESS_OPACITY,
  TOUCH_TARGET,
  color,
  radius,
  shadow,
  space,
  type as typeScale,
  weight,
} from '../theme';

export default function LoginScreen() {
  const setSession = useAuthStore((s) => s.setSession);
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !loading;

  async function onSubmit() {
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      const res = await loginRequest(email.trim(), password);
      await setSession(res.accessToken, res.user);
      // La navegacion cambia sola al haber token (ver RootNavigator).
    } catch (e) {
      const status = (e as AxiosError)?.response?.status;
      setError(
        status === 401
          ? 'Email o contraseña incorrectos. Revisa los datos e intenta de nuevo.'
          : apiErrorMessage(e, 'No se pudo iniciar sesión. Intenta de nuevo.'),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* La pantalla va en el stack con headerShown:false, asi que el inset
          superior lo aplica ella misma. */}
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            // Decorativa: el nombre ya esta escrito debajo en texto.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <Text style={styles.title} accessibilityRole="header">
            RestoVentas
          </Text>
          <Text style={styles.subtitle}>Inicia sesión para continuar</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@restaurante.com"
              placeholderTextColor={color.inkMuted}
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.inputRow}>
              <TextInput
                ref={passwordRef}
                style={[styles.input, styles.inputInRow]}
                placeholder="••••••••"
                placeholderTextColor={color.inkMuted}
                accessibilityLabel="Contraseña"
                secureTextEntry={!showPassword}
                textContentType="password"
                autoComplete="current-password"
                returnKeyType="go"
                onSubmitEditing={() => void onSubmit()}
                value={password}
                onChangeText={setPassword}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((v) => !v)}
                activeOpacity={PRESS_OPACITY}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={color.inkMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          {error && (
            <View style={styles.errorRow} accessibilityRole="alert">
              <Ionicons
                name="alert-circle"
                size={16}
                color={color.dangerText}
              />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.button, !canSubmit && styles.buttonDisabled]}
            onPress={() => void onSubmit()}
            disabled={!canSubmit}
            activeOpacity={PRESS_OPACITY}
            accessibilityRole="button"
            accessibilityLabel="Entrar"
            accessibilityState={{ disabled: !canSubmit, busy: loading }}
          >
            {loading ? (
              <ActivityIndicator color={color.onBrand} />
            ) : (
              <Text style={styles.buttonText}>Entrar</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: color.bg },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: space.xxl,
    gap: space.xxl,
  },
  brand: { alignItems: 'center', gap: space.sm },
  logo: { width: 72, height: 72, borderRadius: radius.lg },
  title: {
    ...typeScale.display,
    fontWeight: weight.bold,
    color: color.ink,
  },
  subtitle: { ...typeScale.body, color: color.inkMuted },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: space.xxl,
    gap: space.lg,
    ...shadow.card,
  },
  field: { gap: space.xs },
  // Etiqueta visible: el placeholder solo desaparece al escribir y deja al
  // usuario sin saber que campo esta llenando.
  label: {
    ...typeScale.small,
    fontWeight: weight.medium,
    color: color.inkSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.lg,
    minHeight: TOUCH_TARGET,
    ...typeScale.bodyLg,
    color: color.ink,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  inputInRow: { flex: 1 },
  eyeBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  errorText: { flex: 1, ...typeScale.small, color: color.dangerText },
  button: {
    backgroundColor: color.brand,
    borderRadius: radius.sm,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: DISABLED_OPACITY },
  buttonText: {
    color: color.onBrand,
    ...typeScale.bodyLg,
    fontWeight: weight.bold,
  },
});
