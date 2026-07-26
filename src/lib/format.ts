/**
 * Formato de importes. Vivia duplicado en tres pantallas; una sola definicion
 * evita que "$ 12.00" y "$12,00" convivan en la misma app.
 *
 * El separador decimal queda fijo porque el backend trabaja en una sola moneda
 * y el total autoritativo lo calcula el; esto es presentacion, no aritmetica.
 */
export function formatPrice(n: number): string {
  return `$ ${n.toFixed(2)}`;
}
