import type { Product } from '../api/products.api';

export interface CartItem {
  product: Product;
  qty: number;
}

/** Agrega +1 (o crea) el producto en el carrito. Devuelve un array nuevo. */
export function addItem(items: CartItem[], product: Product): CartItem[] {
  const exists = items.some((i) => i.product.id === product.id);
  if (exists) {
    return items.map((i) =>
      i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i,
    );
  }
  return [...items, { product, qty: 1 }];
}

/** Suma `delta` a la cantidad; si queda <= 0, elimina el item. */
export function changeQty(
  items: CartItem[],
  productId: string,
  delta: number,
): CartItem[] {
  return items
    .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
    .filter((i) => i.qty > 0);
}

export function removeItem(items: CartItem[], productId: string): CartItem[] {
  return items.filter((i) => i.product.id !== productId);
}

/**
 * Fusiona un pedido parseado por IA (`[{productId, qty}]`) en el carrito,
 * resolviendo cada productId contra la lista de productos cargada. Suma a la
 * cantidad existente. Ignora ids que no esten en `products` o con qty invalida
 * (defensivo; el backend ya valida, pero el carrito no debe romperse por eso).
 * No muta los arrays de entrada.
 */
export function addParsed(
  items: CartItem[],
  products: Product[],
  parsed: { productId: string; qty: number }[],
): CartItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  let result = items;
  for (const { productId, qty } of parsed) {
    const product = byId.get(productId);
    if (!product || !Number.isInteger(qty) || qty <= 0) continue;
    const exists = result.some((i) => i.product.id === productId);
    result = exists
      ? result.map((i) =>
          i.product.id === productId ? { ...i, qty: i.qty + qty } : i,
        )
      : [...result, { product, qty }];
  }
  return result;
}

/**
 * Total de referencia para mostrar en el cliente. El monto autoritativo lo
 * recalcula el backend con los precios de la BD (no confia en el cliente).
 */
export function computeTotal(items: CartItem[]): number {
  const total = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  return Math.round(total * 100) / 100;
}

/** Cantidad total de unidades en el carrito (para el badge). */
export function totalUnits(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.qty, 0);
}
