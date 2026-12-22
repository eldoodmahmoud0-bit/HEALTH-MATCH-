export type ShelfLifeStatus = 'fresh' | 'soon' | 'expired';

export interface ShelfLifeInfo {
  productionDate: string;
  expiryDate: string;
  daysRemaining: number;
  totalShelfLifeDays: number;
  progressPct: number;
  status: ShelfLifeStatus;
  statusLabel: string;
  statusLabelEn: string;
  isUrgent: boolean;
  isEstimated: boolean;
  alertMessageAr?: string;
  alertMessageEn?: string;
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

function buildShelfLifeMeta(
  daysRemaining: number,
  totalShelfLifeDays: number
): Pick<
  ShelfLifeInfo,
  | 'status'
  | 'statusLabel'
  | 'statusLabelEn'
  | 'progressPct'
  | 'isUrgent'
  | 'alertMessageAr'
  | 'alertMessageEn'
> {
  const safeTotal = Math.max(1, totalShelfLifeDays);
  const progressPct = Math.max(0, Math.min(100, Math.round((daysRemaining / safeTotal) * 100)));
  const status: ShelfLifeStatus =
    daysRemaining < 0 ? 'expired' : daysRemaining <= 30 ? 'soon' : 'fresh';

  if (status === 'expired') {
    const daysAgo = Math.abs(daysRemaining);
    return {
      status,
      statusLabel: 'منتهي الصلاحية',
      statusLabelEn: 'Expired',
      progressPct: 0,
      isUrgent: true,
      alertMessageAr: `تحذير: صلاحية المنتج انتهت منذ ${daysAgo} ${daysAgo === 1 ? 'يوم' : 'أيام'} — لا يُنصح بالاستخدام.`,
      alertMessageEn: `Warning: Expired ${daysAgo} day${daysAgo === 1 ? '' : 's'} ago — do not use.`,
    };
  }

  if (status === 'soon') {
    return {
      status,
      statusLabel: `قارب على الانتهاء (${daysRemaining} يوم)`,
      statusLabelEn: `Expiring soon (${daysRemaining}d)`,
      progressPct: Math.max(6, progressPct),
      isUrgent: daysRemaining <= 14,
      alertMessageAr:
        daysRemaining <= 14
          ? `تنبيه عاجل: متبقي ${daysRemaining} يوم فقط — افحص العبوة واستخدمه قريباً.`
          : `تنبيه صلاحية: متبقي ${daysRemaining} يوماً — تحقق من تاريخ العبوة قبل الشراء.`,
      alertMessageEn:
        daysRemaining <= 14
          ? `Urgent: Only ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left — inspect pack and use soon.`
          : `Shelf-life alert: ${daysRemaining} days left — verify pack date before buying.`,
    };
  }

  return {
    status,
    statusLabel: 'صلاحية سارية',
    statusLabelEn: 'Fresh',
    progressPct,
    isUrgent: false,
  };
}

/**
 * Returns production & expiry dates, remaining shelf-life progress, and alert
 * metadata for any product. Prefers explicit dates stored on the product / Supabase;
 * otherwise computes deterministic realistic shelf-life reference dates by category.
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
    const prodObj = new Date(params.productionDate!.trim());
    const expObj = new Date(params.expiryDate!.trim());
    const validExp = !Number.isNaN(expObj.getTime());
    const validProd = !Number.isNaN(prodObj.getTime());
    const diffMs = validExp ? expObj.getTime() - now.getTime() : 90 * 86400000;
    const daysRemaining = Math.ceil(diffMs / 86400000);
    const totalShelfLifeDays =
      validProd && validExp && expObj.getTime() > prodObj.getTime()
        ? Math.max(1, Math.round((expObj.getTime() - prodObj.getTime()) / 86400000))
        : inferShelfLifeDays(params.name, params.category);

    return {
      productionDate: params.productionDate!.trim(),
      expiryDate: params.expiryDate!.trim(),
      daysRemaining,
      totalShelfLifeDays,
      ...buildShelfLifeMeta(daysRemaining, totalShelfLifeDays),
      isEstimated: false,
    };
  }

  const seed = hashSeed(params.idOrBarcode || params.name || 'hm');
  const shelfLifeDays = inferShelfLifeDays(params.name, params.category);
  const ageDays = 10 + (seed % Math.max(12, Math.min(40, Math.floor(shelfLifeDays * 0.3))));

  const prod = new Date(now.getTime() - ageDays * 86400000);
  const exp = new Date(prod.getTime() + shelfLifeDays * 86400000);
  const daysRemaining = Math.ceil((exp.getTime() - now.getTime()) / 86400000);

  return {
    productionDate: hasExplicitProd ? params.productionDate!.trim() : formatDateIso(prod),
    expiryDate: hasExplicitExp ? params.expiryDate!.trim() : formatDateIso(exp),
    daysRemaining,
    totalShelfLifeDays: shelfLifeDays,
    ...buildShelfLifeMeta(daysRemaining, shelfLifeDays),
    isEstimated: true,
  };
}
