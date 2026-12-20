export interface ShelfLifeInfo {
  productionDate: string;
  expiryDate: string;
  daysRemaining: number;
  status: 'fresh' | 'soon' | 'expired';
  statusLabel: string;
  isEstimated: boolean;
}

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function inferShelfLifeDays(name: string, category?: string): number {
  const lower = `${name} ${category || ''}`.toLowerCase();
  if (/(حليب|لبن|زبادي|جبن|قشدة|milk|dairy|yogurt|cheese)/.test(lower)) return 45;
  if (/(خبز|كيك|بسكويت|كوكيز|مخبوز|bread|cake|bakery)/.test(lower)) return 90;
  if (/(عصير|مشروب|juice|drink)/.test(lower)) return 180;
  if (/(شامبو|كريم|صابون|عناية|مرطب|shampoo|cream|skin|cosmetic)/.test(lower)) return 540;
  return 270;
}

/**
 * Returns production & expiry dates for any product.
 * Prefers explicit dates stored on the product / Supabase; otherwise computes
 * deterministic realistic shelf-life reference dates by category.
 */
export function getProductShelfLifeInfo(params: {
  idOrBarcode: string;
  name: string;
  category?: string;
  productionDate?: string;
  expiryDate?: string;
}): ShelfLifeInfo {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const hasExplicitProd = Boolean(params.productionDate && params.productionDate.trim());
  const hasExplicitExp = Boolean(params.expiryDate && params.expiryDate.trim());

  if (hasExplicitProd && hasExplicitExp) {
    const expObj = new Date(params.expiryDate!.trim());
    const diffMs = Number.isNaN(expObj.getTime()) ? 90 * 86400000 : expObj.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffMs / 86400000);
    const status: ShelfLifeInfo['status'] =
      daysRemaining < 0 ? 'expired' : daysRemaining <= 30 ? 'soon' : 'fresh';
    const statusLabel =
      status === 'expired'
        ? 'منتهي الصلاحية'
        : status === 'soon'
          ? `قارب على الانتهاء (${daysRemaining} يوم)`
          : 'صلاحية سارية';

    return {
      productionDate: params.productionDate!.trim(),
      expiryDate: params.expiryDate!.trim(),
      daysRemaining,
      status,
      statusLabel,
      isEstimated: false,
    };
  }

  const seed = hashSeed(params.idOrBarcode || params.name || 'hm');
  const shelfLifeDays = inferShelfLifeDays(params.name, params.category);
  const ageDays = 10 + (seed % Math.max(12, Math.min(40, Math.floor(shelfLifeDays * 0.3))));

  const prod = new Date(now.getTime() - ageDays * 86400000);
  const exp = new Date(prod.getTime() + shelfLifeDays * 86400000);
  const daysRemaining = Math.ceil((exp.getTime() - now.getTime()) / 86400000);
  const status: ShelfLifeInfo['status'] =
    daysRemaining < 0 ? 'expired' : daysRemaining <= 30 ? 'soon' : 'fresh';
  const statusLabel =
    status === 'expired'
      ? 'منتهي الصلاحية'
      : status === 'soon'
        ? `قارب على الانتهاء (${daysRemaining} يوم)`
        : 'صلاحية سارية';

  return {
    productionDate: hasExplicitProd ? params.productionDate!.trim() : formatDateIso(prod),
    expiryDate: hasExplicitExp ? params.expiryDate!.trim() : formatDateIso(exp),
    daysRemaining,
    status,
    statusLabel,
    isEstimated: true,
  };
}
