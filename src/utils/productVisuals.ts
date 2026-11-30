import type { AllergyKey, Product } from '../types/healthMatch';
import { encodeEan13Modules } from './emergencyBarcode';

export interface BrandVisualMeta {
  code: string;
  accentHex: string;
  tintHex: string;
}

export type PackagingShape =
  | 'carton'
  | 'jar'
  | 'loaf'
  | 'bowl'
  | 'bottle'
  | 'cookies';

export type ProductVisualDomain =
  | 'beverage'
  | 'smoothie'
  | 'bakery'
  | 'biscuits'
  | 'spreads'
  | 'herbal'
  | 'meals'
  | 'sauces'
  | 'skincare'
  | 'sunscreen'
  | 'pantry';

interface StudioImageEntry {
  src: string;
  domains: ProductVisualDomain[];
}

export const STUDIO_IMAGE_POOL: StudioImageEntry[] = [
  {
    src: '/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg',
    domains: ['beverage'],
  },
  {
    src: '/src/assets/images/brand_ad_juhayna_domty_beyti_1796060129523.jpg',
    domains: ['beverage', 'smoothie'],
  },
  {
    src: '/src/assets/images/brand_ad_galaxy_chocolate_1796060127010.jpg',
    domains: ['biscuits', 'spreads'],
  },
  {
    src: '/src/assets/images/brand_ad_hawa_pasta_1796060127844.jpg',
    domains: ['bakery', 'pantry', 'meals'],
  },
  {
    src: '/src/assets/images/brand_ad_lipton_tea_1796060129051.jpg',
    domains: ['herbal', 'beverage'],
  },
  {
    src: '/src/assets/images/brand_ad_skincare_derma_1796060130681.jpg',
    domains: ['skincare', 'sunscreen'],
  },
  {
    src: '/src/assets/images/eg_oat_beverages_1795975765798.jpg',
    domains: ['beverage'],
  },
  {
    src: '/src/assets/images/eg_mango_juice_smoothie_1795978530887.jpg',
    domains: ['smoothie', 'beverage'],
  },
  {
    src: '/src/assets/images/category_dairy_gluten_free_1795973252665.jpg',
    domains: ['beverage', 'smoothie'],
  },
  {
    src: '/src/assets/images/eg_gluten_free_bakery_1795975766040.jpg',
    domains: ['bakery'],
  },
  {
    src: '/src/assets/images/banner_safe_pantry_1795973251599.jpg',
    domains: ['bakery', 'pantry'],
  },
  {
    src: '/src/assets/images/eg_cocoa_biscuits_dates_1795978531513.jpg',
    domains: ['biscuits', 'bakery'],
  },
  {
    src: '/src/assets/images/eg_herbal_tea_ricecakes_1795978534400.jpg',
    domains: ['herbal', 'biscuits', 'spreads'],
  },
  {
    src: '/src/assets/images/eg_tahini_halawa_honey_1795975766978.jpg',
    domains: ['spreads'],
  },
  {
    src: '/src/assets/images/category_nut_egg_free_1795973251972.jpg',
    domains: ['spreads', 'biscuits'],
  },
  {
    src: '/src/assets/images/eg_koshary_lentil_meal_1795978531899.jpg',
    domains: ['meals'],
  },
  {
    src: '/src/assets/images/recipe_mediterranean_bowl_1795973254567.jpg',
    domains: ['meals', 'pantry'],
  },
  {
    src: '/src/assets/images/eg_pasta_sauce_olives_1795978532895.jpg',
    domains: ['sauces', 'pantry'],
  },
  {
    src: '/src/assets/images/eg_egyptian_pantry_bowl_1795975765920.jpg',
    domains: ['pantry', 'herbal'],
  },
  {
    src: '/src/assets/images/banner_wellness_delivery_1795973251952.jpg',
    domains: ['sauces', 'pantry'],
  },
  {
    src: '/src/assets/images/eg_derma_skincare_1795975767343.jpg',
    domains: ['skincare'],
  },
  {
    src: '/src/assets/images/eg_aloe_sunscreen_baby_1795978533006.jpg',
    domains: ['sunscreen', 'skincare'],
  },
  {
    src: '/src/assets/images/category_skin_hypoallergenic_1795973253272.jpg',
    domains: ['skincare', 'sunscreen'],
  },
  {
    src: '/src/assets/images/prod_cerave_cleanser_1796062293153.jpg',
    domains: ['skincare'],
  },
  {
    src: '/src/assets/images/prod_starville_gel_1796062293720.jpg',
    domains: ['skincare'],
  },
  {
    src: '/src/assets/images/prod_mustela_baby_1796062293972.jpg',
    domains: ['skincare', 'sunscreen'],
  },
  {
    src: '/src/assets/images/prod_sunscreen_serum_1796062309993.jpg',
    domains: ['sunscreen', 'skincare'],
  },
  {
    src: '/src/assets/images/prod_shampoo_bodywash_1796062310758.jpg',
    domains: ['skincare'],
  },
  {
    src: '/src/assets/images/prod_skin_barrier_balm_1796062386879.jpg',
    domains: ['skincare'],
  },
  {
    src: '/src/assets/images/prod_coconut_milk_1796062294688.jpg',
    domains: ['beverage', 'smoothie'],
  },
  {
    src: '/src/assets/images/prod_dairyfree_yogurt_1796062326015.jpg',
    domains: ['beverage', 'smoothie'],
  },
  {
    src: '/src/assets/images/prod_gf_bread_1796062294588.jpg',
    domains: ['bakery', 'pantry'],
  },
  {
    src: '/src/assets/images/prod_gf_corn_pasta_1796062387048.jpg',
    domains: ['bakery', 'meals'],
  },
  {
    src: '/src/assets/images/prod_sunflower_butter_1796062310627.jpg',
    domains: ['spreads', 'biscuits'],
  },
  {
    src: '/src/assets/images/prod_eggfree_cookies_1796062310789.jpg',
    domains: ['biscuits', 'bakery'],
  },
  {
    src: '/src/assets/images/prod_olive_chia_pantry_1796062311643.jpg',
    domains: ['pantry', 'sauces'],
  },
  {
    src: '/src/assets/images/prod_plant_protein_beans_1796062326037.jpg',
    domains: ['meals', 'pantry'],
  },
];

const CATEGORY_DOMAINS: Record<AllergyKey | 'all', ProductVisualDomain[]> = {
  lactose: ['beverage', 'smoothie'],
  gluten: ['bakery', 'biscuits', 'herbal'],
  nuts: ['spreads', 'biscuits', 'herbal'],
  seafood: ['meals', 'sauces', 'pantry'],
  soy: ['pantry', 'sauces', 'herbal'],
  eggs: ['biscuits', 'bakery', 'herbal'],
  skin_allergies: ['skincare', 'sunscreen'],
  all: ['pantry', 'spreads', 'bakery'],
};

const BRAND_VISUALS: Record<string, BrandVisualMeta> = {
  galaxy: { code: 'GL', accentHex: '#6B3E26', tintHex: '#FDF5EE' },
  almarai: { code: 'MR', accentHex: '#0284C7', tintHex: '#EFF8FF' },
  labanita: { code: 'LB', accentHex: '#059669', tintHex: '#ECFDF5' },
  hawa: { code: 'HW', accentHex: '#B91C1C', tintHex: '#FEF2F2' },
  lipton: { code: 'LP', accentHex: '#CA8A04', tintHex: '#FEFCE8' },
  domty: { code: 'DM', accentHex: '#0369A1', tintHex: '#F0F9FF' },
  beyti: { code: 'BY', accentHex: '#15803D', tintHex: '#F0FDF4' },
  abuauf: { code: 'AA', accentHex: '#E04F00', tintHex: '#FFF5EE' },
  imtenan: { code: 'IM', accentHex: '#2F6B3B', tintHex: '#F3F8F4' },
  juhayna: { code: 'JU', accentHex: '#1D5B8C', tintHex: '#F2F7FB' },
  lamar: { code: 'LM', accentHex: '#0F766E', tintHex: '#F0F9F8' },
  dobella: { code: 'DB', accentHex: '#B45309', tintHex: '#FFF8F0' },
  isis: { code: 'IS', accentHex: '#3F6212', tintHex: '#F5F8F0' },
  rashidi: { code: 'RM', accentHex: '#9A3412', tintHex: '#FFF5F0' },
  wadifood: { code: 'WF', accentHex: '#365314', tintHex: '#F4F7F0' },
  eva: { code: 'EV', accentHex: '#7C2D12', tintHex: '#FDF5F3' },
  shaan: { code: 'SH', accentHex: '#0369A1', tintHex: '#F2F8FC' },
  bobai: { code: 'BB', accentHex: '#C2410C', tintHex: '#FFF5F0' },
  sanabel: { code: 'SN', accentHex: '#854D0E', tintHex: '#FCF9F0' },
  schar: { code: 'DS', accentHex: '#CA8A04', tintHex: '#FEFCE8' },
  alpro: { code: 'AL', accentHex: '#0284C7', tintHex: '#F0F9FF' },
  laroche: { code: 'LR', accentHex: '#2563EB', tintHex: '#EFF6FF' },
  bioderma: { code: 'BD', accentHex: '#0D9488', tintHex: '#F0FDFA' },
  cerave: { code: 'CV', accentHex: '#0284C7', tintHex: '#F0F9FF' },
  starville: { code: 'SV', accentHex: '#059669', tintHex: '#ECFDF5' },
  alejon: { code: 'AJ', accentHex: '#7C3AED', tintHex: '#F5F3FF' },
  mustela: { code: 'MS', accentHex: '#0EA5E9', tintHex: '#F0F9FF' },
};

export function hashProductKey(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function getBrandVisualMeta(brandId: string, brandName: string): BrandVisualMeta {
  if (BRAND_VISUALS[brandId]) {
    return BRAND_VISUALS[brandId];
  }
  const letters = brandName
    .replace(/[^A-Za-z\u0621-\u064A]/g, '')
    .slice(0, 2)
    .toUpperCase();
  return {
    code: letters || 'HM',
    accentHex: '#E04F00',
    tintHex: '#FFF7F2',
  };
}

export function encodeProductBarcodeModules(barcode: string): string {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length >= 13) {
    return encodeEan13Modules(digits.slice(0, 13));
  }
  return encodeEan13Modules(digits.padStart(13, '6'));
}

export function inferPackagingShape(product: Product): PackagingShape {
  const n = product.name;
  if (/كريم|لوشن|غسول|واقي|شامبو|سيروم|جوجوبا|ألوفيرا|بانثينول|استحمام/.test(n) || product.category === 'skin_allergies') {
    return 'bottle';
  }
  if (/حليب|مشروب|سموثي|عصير|شوفان سائل|لاتيه/.test(n) || product.category === 'lactose') {
    return 'carton';
  }
  if (/طحينة|حلاوة|عسل|مربى|زبدة|صلصة|كاتشب|خل|زيت/.test(n) || product.category === 'nuts') {
    return 'jar';
  }
  if (/كوكيز|بسكويت|كعك|مقرمشات|رايس كيك/.test(n) || product.category === 'eggs') {
    return 'cookies';
  }
  if (/كشري|عدس|فول|حمص|شوربة|سلطة|كينوا|أرز/.test(n) || product.category === 'seafood') {
    return 'bowl';
  }
  return 'loaf';
}

export function inferProductDomains(product: Product): ProductVisualDomain[] {
  const n = product.name;
  const domains: ProductVisualDomain[] = [];

  if (/واقي شمس|شمس|ألوفيرا|صبار|أطفال|رضع|بعد الشمس/.test(n)) {
    domains.push('sunscreen', 'skincare');
  }
  if (/كريم|لوشن|غسول|شامبو|بلسم|صابون|سيروم|مرطب|جوجوبا|بانثينول|استحمام|تفتيح/.test(n)) {
    domains.push('skincare', 'sunscreen');
  }
  if (/مانجو|سموثي|عصير|جوافة|برتقال|فواكه/.test(n)) {
    domains.push('smoothie', 'beverage');
  }
  if (/حليب|مشروب|شوفان سائل|زبادي|لاتيه|آيس كريم/.test(n)) {
    domains.push('beverage', 'smoothie');
  }
  if (/كوكيز|بسكويت|كعك|بان كيك|وافل|تمر|بلح/.test(n)) {
    domains.push('biscuits', 'bakery');
  }
  if (/أرز مقرمش|رايس كيك|شاي|أعشاب|خروب|كركديه|بابونج|ينسون/.test(n)) {
    domains.push('herbal', 'biscuits');
  }
  if (/طحينة|حلاوة|عسل|مربى|زبدة|بذور|سمسم|دوار الشمس|حبة البركة/.test(n)) {
    domains.push('spreads', 'biscuits');
  }
  if (/خبز|توست|مكرونة|لازانيا|دقيق|بقسماط|بيتزا|شعيرية|باتون|عجينة|مقرمشات/.test(n)) {
    domains.push('bakery', 'pantry');
  }
  if (/كشري|عدس|فول|حمص|فاصوليا|شوربة|سلطة|برجر|مفتول|وجبة|طاجن/.test(n)) {
    domains.push('meals', 'pantry');
  }
  if (/صلصة|طماطم|كاتشب|خل|زيتون|مخلل|مسطردة|صوص|تتبيلة|مايونيز/.test(n)) {
    domains.push('sauces', 'pantry');
  }
  if (/زيت|كينوا|مرقة|سائل غسيل|مسحوق/.test(n)) {
    domains.push('pantry', 'sauces');
  }

  // Merge category defaults so there is always a rich candidate pool
  for (const d of CATEGORY_DOMAINS[product.category] || CATEGORY_DOMAINS.all) {
    if (!domains.includes(d)) {
      domains.push(d);
    }
  }
  return domains;
}

/**
 * Deterministically picks a domain-appropriate studio image for a product,
 * automatically avoiding images already displayed by recent neighbors in a list.
 * Returns null if all matching photos are already used in `avoidImages`,
 * allowing ProductStudioImage to render unique programmatic packaging artwork.
 */
export function selectDiverseProductImage(
  product: Product,
  listIndex = 0,
  avoidImages: string[] = []
): string | null {
  const avoidSet = new Set(avoidImages);

  if (product.image && !avoidSet.has(product.image)) {
    return product.image;
  }

  const domains = inferProductDomains(product);
  const candidates: string[] = [];

  for (const domain of domains) {
    for (const entry of STUDIO_IMAGE_POOL) {
      if (entry.domains.includes(domain) && !candidates.includes(entry.src)) {
        candidates.push(entry.src);
      }
    }
  }

  if (candidates.length === 0) {
    for (const entry of STUDIO_IMAGE_POOL) {
      candidates.push(entry.src);
    }
  }

  const seed = hashProductKey(`${product.id}:${product.barcode}:${product.name}`);

  const unused = candidates.filter((src) => !avoidSet.has(src));
  if (unused.length > 0) {
    return unused[(seed + listIndex) % unused.length];
  }

  // Fallback gracefully while still avoiding the most recent neighbors
  const shortAvoid = new Set(avoidImages.slice(-Math.max(1, Math.min(4, candidates.length - 1))));
  const lessRecent = candidates.filter((src) => !shortAvoid.has(src));
  if (lessRecent.length > 0) {
    return lessRecent[(seed + listIndex) % lessRecent.length];
  }

  return candidates[(seed + listIndex) % candidates.length] || product.image || null;
}

/**
 * Computes a de-duplicated media assignment map across an ordered list of products
 * so visible storefront cards maximize photo diversity and adjacent cards never repeat.
 */
export function buildNonRepeatingMediaMap(
  products: Product[],
  windowSize = 8
): Map<string, string | null> {
  const result = new Map<string, string | null>();
  const recent: string[] = [];

  products.forEach((product, idx) => {
    const chosen = selectDiverseProductImage(product, idx, recent);
    result.set(product.id, chosen);
    if (chosen) {
      recent.push(chosen);
      if (recent.length > windowSize) {
        recent.shift();
      }
    }
  });

  return result;
}
