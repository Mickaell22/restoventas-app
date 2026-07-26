import { api } from './client';

// El backend ya devuelve solo productos reales y activos (validados contra la
// BD); el `name` viene para poder mostrar un resumen sin re-buscar.
export interface ParsedOrderItem {
  productId: string;
  qty: number;
  name: string;
}

/** Envia el texto del mesero y recibe los items del pedido interpretados. */
export async function parseOrder(text: string) {
  const { data } = await api.post<{ items: ParsedOrderItem[] }>(
    '/ai/parse-order',
    { text },
  );
  return data.items;
}

/** Sube el audio grabado (dictado) y devuelve el texto transcrito. */
export async function transcribeAudio(uri: string) {
  const name = uri.split('/').pop() || 'audio.m4a';
  const form = new FormData();
  // Shape de archivo local que entiende React Native para multipart.
  form.append('audio', { uri, name, type: 'audio/m4a' } as unknown as Blob);
  const { data } = await api.post<{ text: string }>('/ai/transcribe', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.text;
}
