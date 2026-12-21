import { normalizeVariantId, ProductSku } from "@/utils/helpers/models/product-sku";

const normalizeName = (value?: string | null): string =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/(\d)\s+(kg|g|ml|ltr|l|mm|ft)\b/g, "$1$2")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokens = (value: string): string[] =>
  value.split(" ").filter((token) => token.length > 1);

const nameScore = (savedName?: string | null, catalogName?: string | null) => {
  const saved = normalizeName(savedName);
  const catalog = normalizeName(catalogName);
  if (!saved || !catalog) return 0;
  if (saved === catalog) return 1;
  const savedTokens = new Set(tokens(saved));
  const catalogTokens = new Set(tokens(catalog));
  if (!savedTokens.size || !catalogTokens.size) return 0;
  let shared = 0;
  for (const token of savedTokens) {
    if (catalogTokens.has(token)) shared += 1;
  }
  const union = savedTokens.size + catalogTokens.size - shared;
  const overlap = union ? shared / union : 0;
  const contained =
    saved.includes(catalog) || catalog.includes(saved) ? 0.15 : 0;
  return Math.min(1, overlap + contained);
};

/**
 * Current catalog SKU for a saved line whose Gharplans variant id/name changed.
 * Returns null when the saved id is already current, or when the new variant
 * cannot be chosen without guessing.
 */
export function rematchSavedVariant(
  skus: ProductSku[],
  variantId?: string | null,
  variantName?: string | null,
): ProductSku | null {
  if (!skus.length) return null;
  const currentId = normalizeVariantId(variantId);
  if (currentId && skus.some((sku) => sku.variantId === currentId)) return null;

  const savedName = normalizeName(variantName);
  const byName = savedName
    ? skus.find((sku) => normalizeName(sku.variantName) === savedName)
    : null;
  if (byName) return byName;

  if (skus.length === 1) return skus[0];

  const ranked = skus
    .map((sku) => ({ sku, score: nameScore(variantName, sku.variantName) }))
    .filter((item) => item.score >= 0.55)
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;
  if (ranked.length > 1 && ranked[0].score - ranked[1].score < 0.12) return null;
  return ranked[0].sku;
}
