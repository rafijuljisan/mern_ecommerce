import { Product } from '../models/Product.js';

/** Map(productId string -> weight in grams) for the products used by the given orders. */
export async function productWeights(orders) {
  const ids = [...new Set(orders.flatMap((o) => (o.items ?? []).map((i) => i.product)).filter(Boolean).map(String))];
  const rows = ids.length ? await Product.find({ _id: { $in: ids } }).select('weightGrams').lean() : [];
  return new Map(rows.map((p) => [String(p._id), p.weightGrams ?? 0]));
}

/** Parcel weight in grams: sum of (product weight x quantity), else the stored weight_kg, clamped to 1-25,000 g. */
export function parcelWeightGrams(order, weights) {
  let grams = (order.items ?? []).reduce((sum, i) => sum + (weights.get(String(i.product)) ?? 0) * Number(i.quantity), 0);
  if (grams <= 0) grams = Math.round(Number(order.weightKg || 1) * 1000);
  return Math.max(1, Math.min(25000, grams));
}