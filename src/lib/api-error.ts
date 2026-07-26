import type { AxiosError } from 'axios';

/**
 * Traduce un error de Axios al mensaje que ve el usuario.
 *
 * Existe porque las pantallas decian "Revisa tu conexion" ante cualquier
 * fallo, incluso cuando el servidor habia respondido perfectamente con un 409
 * o un 500. Eso manda a diagnosticar la red a alguien que tiene un problema de
 * datos, que es la peor pista posible.
 *
 * La distincion clave es `err.response`: si no existe, la peticion nunca llego
 * al servidor (sin red, DNS, timeout) y ahi si corresponde hablar de conexion.
 * Si existe, el servidor contesto y el mensaje tiene que reflejar lo que dijo.
 */
export function apiErrorMessage(e: unknown, fallback: string): string {
  const err = e as AxiosError<{ message?: string | string[] }> | undefined;

  if (!err?.response) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión.';
  }

  // 5xx: el mensaje del backend es "Internal server error", inutil para un
  // mesero. Se dice que el problema es del servidor y que reintente.
  if (err.response.status >= 500) {
    return 'El servidor tuvo un problema. Intenta de nuevo en un momento.';
  }

  // 4xx: los mensajes del backend estan redactados para el usuario final
  // (ej. "el producto tiene ventas registradas"), asi que se muestran tal cual.
  const msg = err.response.data?.message;
  if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
  if (typeof msg === 'string' && msg.trim()) return msg.trim();

  return fallback;
}
