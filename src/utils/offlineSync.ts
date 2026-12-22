import { PRODUCTS_CATALOG, SAFE_RECIPES, formatAllergyLabel } from '../data/catalog';
import type {
  ActivityLogPayload,
  AllergyKey,
  AllergySubClassification,
  CrossReactivityRule,
  DeliveryOrder,
  FamilyProfile,
  Product,
  SafeRecipe,
  ScanResult,
  ShoppingAllergenMatch,
  ShoppingListItem,
} from '../types/healthMatch';
import { getPublicSupabaseClient } from './supabaseClient';

export interface ScanHistoryEntry {
  id: string;
  scannedAt: string;
  mode: 'barcode' | 'ocr' | 'text';
  barcode?: string;
  profileId: string;
  profileName: string;
  allergiesSnapshot: AllergyKey[];
  result: ScanResult;
  synced: boolean;
  offlineGenerated?: boolean;
}

export type OfflineSyncJob =
  | {
      id: string;
      type: 'registration';
      endpoint: '/api/registrations';
      payload: Record<string, unknown>;
      createdAt: string;
    }
  | {
      id: string;
      type: 'order';
      endpoint: '/api/orders';
      payload: DeliveryOrder;
      createdAt: string;
    }
  | {
      id: string;
      type: 'scan';
      endpoint: '/api/scans/sync';
      payload: ScanHistoryEntry;
      createdAt: string;
    }
  | {
      id: string;
      type: 'activity';
      endpoint: '/api/activity-logs';
      payload: ActivityLogPayload;
      createdAt: string;
    };

export const OFFLINE_STORAGE_KEYS = {
  scanHistory: 'health_match_scan_history_v1',
  syncQueue: 'health_match_sync_queue_v1',
  catalogCache: 'health_match_catalog_cache_v1',
  recipesCache: 'health_match_recipes_cache_v1',
  promotionsCache: 'health_match_promotions_cache_v1',
  lastSyncAt: 'health_match_last_sync_v1',
};

const MAX_SCAN_HISTORY = 60;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function ensureLocalCatalogSeed(): Product[] {
  const cached = safeReadJson<Product[]>(OFFLINE_STORAGE_KEYS.catalogCache, []);
  if (Array.isArray(cached) && cached.length >= PRODUCTS_CATALOG.length) {
    return cached;
  }
  safeWriteJson(OFFLINE_STORAGE_KEYS.catalogCache, PRODUCTS_CATALOG);
  return PRODUCTS_CATALOG;
}

export function ensureLocalRecipesSeed(): SafeRecipe[] {
  try {
    const cached = safeReadJson<SafeRecipe[]>(OFFLINE_STORAGE_KEYS.recipesCache, []);
    if (
      Array.isArray(cached) &&
      cached.length >= SAFE_RECIPES.length &&
      cached[0]?.id === SAFE_RECIPES[0]?.id
    ) {
      return cached;
    }
    safeWriteJson(OFFLINE_STORAGE_KEYS.recipesCache, SAFE_RECIPES);
    return SAFE_RECIPES;
  } catch {
    return SAFE_RECIPES;
  }
}

export function loadScanHistory(): ScanHistoryEntry[] {
  return safeReadJson<ScanHistoryEntry[]>(OFFLINE_STORAGE_KEYS.scanHistory, []);
}

export function saveScanHistoryList(entries: ScanHistoryEntry[]): void {
  safeWriteJson(OFFLINE_STORAGE_KEYS.scanHistory, entries.slice(0, MAX_SCAN_HISTORY));
}

export function loadOfflineSyncQueue(): OfflineSyncJob[] {
  return safeReadJson<OfflineSyncJob[]>(OFFLINE_STORAGE_KEYS.syncQueue, []);
}

export function saveOfflineSyncQueue(queue: OfflineSyncJob[]): void {
  safeWriteJson(OFFLINE_STORAGE_KEYS.syncQueue, queue.slice(0, 120));
}

export function enqueueOfflineSync(job: OfflineSyncJob): OfflineSyncJob[] {
  const current = loadOfflineSyncQueue();
  // Deduplicate registrations / scans / orders by entity key so queue stays compact
  const filtered = current.filter((item) => {
    if (item.type === 'registration' && job.type === 'registration') {
      return item.payload.id !== job.payload.id;
    }
    return item.id !== job.id;
  });
  const next = [...filtered, job];
  saveOfflineSyncQueue(next);

  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'SyncManager' in window
  ) {
    void navigator.serviceWorker.ready
      .then((reg) => {
        const syncReg = reg as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        };
        return syncReg.sync?.register('hm-offline-sync');
      })
      .catch(() => {
        // Fallback relies on window online event listener
      });
  }

  return next;
}

export async function flushOfflineSyncQueue(): Promise<{
  syncedCount: number;
  syncedScanIds: string[];
  remainingCount: number;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const queue = loadOfflineSyncQueue();
    return { syncedCount: 0, syncedScanIds: [], remainingCount: queue.length };
  }

  const queue = loadOfflineSyncQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, syncedScanIds: [], remainingCount: 0 };
  }

  const remaining: OfflineSyncJob[] = [];
  const syncedScanIds: string[] = [];
  let syncedCount = 0;

  for (const job of queue) {
    try {
      const res = await fetch(job.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(job.payload),
      });
      if (res.ok) {
        syncedCount += 1;
        if (job.type === 'scan') {
          syncedScanIds.push(job.payload.id);
        }
      } else if (res.status >= 400 && res.status < 500) {
        // Drop malformed client job so it doesn't block queue indefinitely
      } else {
        remaining.push(job);
      }
    } catch {
      remaining.push(job);
    }
  }

  saveOfflineSyncQueue(remaining);

  if (syncedCount > 0) {
    safeWriteJson(OFFLINE_STORAGE_KEYS.lastSyncAt, new Date().toISOString());
    if (syncedScanIds.length > 0) {
      const history = loadScanHistory();
      const updated = history.map((entry) =>
        syncedScanIds.includes(entry.id) ? { ...entry, synced: true } : entry
      );
      saveScanHistoryList(updated);
    }
  }

  return { syncedCount, syncedScanIds, remainingCount: remaining.length };
}

export function logActivityEvent(event: ActivityLogPayload): void {
  try {
    const payload: ActivityLogPayload = {
      ...event,
      id: event.id || `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: event.createdAt || new Date().toISOString(),
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSync({
        id: payload.id!,
        type: 'activity',
        endpoint: '/api/activity-logs',
        payload,
        createdAt: payload.createdAt!,
      });
      return;
    }

    void fetch('/api/activity-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Activity sync failed');
      })
      .catch(() => {
        try {
          enqueueOfflineSync({
            id: payload.id!,
            type: 'activity',
            endpoint: '/api/activity-logs',
            payload,
            createdAt: payload.createdAt!,
          });
        } catch {
          // Never block UI if localStorage fails
        }
      });
  } catch {
    // Never break app flow or offline mode
  }
}

// Offline Allergen Dictionary matching server rules for full offline operation
const OFFLINE_ALLERGEN_PATTERNS: Record<
  AllergyKey,
  { label: string; keywords: string[]; explanation: string }
> = {
  lactose: {
    label: 'الحليب واللاكتوز',
    keywords: [
      'milk',
      'lactose',
      'whey',
      'casein',
      'butter',
      'cream',
      'cheese',
      'dairy',
      'حليب',
      'لبن',
      'لاكتوز',
      'شرش اللبن',
      'مصل اللبن',
      'كازين',
      'زبدة',
      'قشدة',
      'جبن',
      'سمن',
      'ألبان',
    ],
    explanation: 'يحتوي على مشتقات الحليب أو سكر اللاكتوز، ويجب تجنبه لملف حساسية اللاكتوز.',
  },
  gluten: {
    label: 'الجلوتين والقمح',
    keywords: [
      'gluten',
      'wheat',
      'barley',
      'rye',
      'malt',
      'semolina',
      'flour',
      'جلوتين',
      'قمح',
      'دقيق قمح',
      'شعير',
      'جاودار',
      'سيمولينا',
      'مالت',
    ],
    explanation: 'يحتوي على حبوب أو بروتين الجلوتين غير المناسب لحساسية القمح والسيلياك.',
  },
  nuts: {
    label: 'المكسرات والفول السوداني',
    keywords: [
      'nut',
      'almond',
      'peanut',
      'hazelnut',
      'walnut',
      'cashew',
      'pistachio',
      'مكسرات',
      'لوز',
      'بندق',
      'كاجو',
      'فستق',
      'فول سوداني',
      'عين جمل',
      'جوز',
    ],
    explanation: 'يحتوي على مكسرات أو زيوتها، وقد يسبب تفاعلاً تحسسياً شديداً.',
  },
  seafood: {
    label: 'المأكولات البحرية',
    keywords: [
      'fish',
      'shrimp',
      'crab',
      'shellfish',
      'seafood',
      'anchovy',
      'salmon',
      'tuna',
      'سمك',
      'أسماك',
      'جمبري',
      'روبيان',
      'قشريات',
      'كابوريا',
      'مأكولات بحرية',
      'تونة',
    ],
    explanation: 'يحتوي على مكونات بحرية أو بروتينات أسماك وقشريات.',
  },
  soy: {
    label: 'الصويا',
    keywords: [
      'soy',
      'soya',
      'lecithin',
      'e322',
      'tofu',
      'edamame',
      'صويا',
      'فول الصويا',
      'ليسيثين الصويا',
      'توفو',
    ],
    explanation: 'يحتوي على فول الصويا أو ليسيثين الصويا المشتق منه.',
  },
  eggs: {
    label: 'البيض',
    keywords: [
      'egg',
      'albumin',
      'mayonnaise',
      'lysozyme',
      'بيض',
      'زلال البيض',
      'مايونيز',
      'ألبومين',
    ],
    explanation: 'يحتوي على البيض أو مشتقات بروتين البيض.',
  },
  skin_allergies: {
    label: 'مهيجات البشرة الحساسة',
    keywords: [
      'fragrance',
      'parfum',
      'sls',
      'sles',
      'sulfate',
      'paraben',
      'lanolin',
      'alcohol denat',
      'عطور',
      'عطر',
      'سلفات',
      'بارابين',
      'لانولين',
      'كحول',
      'preservative',
      'مواد حافظة',
    ],
    explanation: 'يحتوي على عطور أو مواد كيميائية قد تهيج البشرة الحساسة.',
  },
};

export function runLocalOfflineScan(params: {
  barcode?: string;
  ingredientsText?: string;
  productHint?: {
    name: string;
    brand: string;
    ingredients: string[];
  };
  profile: FamilyProfile;
}): ScanResult {
  const catalog = ensureLocalCatalogSeed();
  const cleanBarcode = (params.barcode || '').replace(/\D/g, '');
  const catalogMatch = cleanBarcode
    ? catalog.find((p) => p.barcode.replace(/\D/g, '') === cleanBarcode)
    : undefined;

  const productName =
    params.productHint?.name ||
    catalogMatch?.name ||
    (cleanBarcode ? `منتج باركود ${cleanBarcode}` : 'تحليل مكونات محلي');
  const brand =
    params.productHint?.brand ||
    catalogMatch?.brandName ||
    'قاعدة HEALTH MATCH المحلية (أوفلاين)';

  const rawIngredients =
    params.productHint?.ingredients && params.productHint.ingredients.length > 0
      ? params.productHint.ingredients
      : catalogMatch?.ingredients && catalogMatch.ingredients.length > 0
        ? catalogMatch.ingredients
        : params.ingredientsText
          ? params.ingredientsText
              .split(/[،,;.\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

  const lowerText = [
    params.ingredientsText || '',
    ...rawIngredients,
  ]
    .join(' ')
    .toLowerCase();

  const userAllergies: AllergyKey[] =
    params.profile.allergies.length > 0
      ? params.profile.allergies
      : (Object.keys(OFFLINE_ALLERGEN_PATTERNS) as AllergyKey[]);

  const matchedAllergens: ScanResult['matchedAllergens'] = [];

  if (catalogMatch) {
    for (const allergyKey of params.profile.allergies) {
      if (catalogMatch.contains.includes(allergyKey)) {
        matchedAllergens.push({
          allergen: formatAllergyLabel(allergyKey),
          severity: 'red',
          ingredientSource: 'قاعدة المنتجات المحفوظة محلياً',
          explanation: OFFLINE_ALLERGEN_PATTERNS[allergyKey].explanation,
        });
      } else if (catalogMatch.mayContain?.includes(allergyKey)) {
        matchedAllergens.push({
          allergen: formatAllergyLabel(allergyKey),
          severity: 'orange',
          ingredientSource: 'تحذير آثار وتلوث متبادل مسجل محلياً',
          explanation: 'قد يحتوي المصنع على آثار من هذا المسبب أثناء التصنيع.',
        });
      }
    }
  }

  for (const allergyKey of userAllergies) {
    const alreadyAdded = matchedAllergens.some(
      (m) => m.allergen === formatAllergyLabel(allergyKey)
    );
    if (alreadyAdded) continue;
    const pattern = OFFLINE_ALLERGEN_PATTERNS[allergyKey];
    const hit = pattern.keywords.find((kw) => lowerText.includes(kw.toLowerCase()));
    if (hit) {
      const isTrace =
        lowerText.includes('may contain') ||
        lowerText.includes('آثار') ||
        lowerText.includes('traces');
      matchedAllergens.push({
        allergen: formatAllergyLabel(allergyKey),
        severity: isTrace ? 'orange' : 'red',
        ingredientSource: hit,
        explanation: pattern.explanation,
      });
    }
  }

  let alertLevel: ScanResult['alertLevel'] = 'safe';
  if (matchedAllergens.some((m) => m.severity === 'red')) {
    alertLevel = 'red';
  } else if (
    matchedAllergens.some((m) => m.severity === 'orange') ||
    (cleanBarcode && !catalogMatch && rawIngredients.length === 0)
  ) {
    alertLevel = 'orange';
  }

  let alertHeadline = `آمن ومطابق لملف ${params.profile.name} بناءً على قاعدة البيانات المحلية.`;
  if (alertLevel === 'red') {
    alertHeadline = `تحذير: يحتوي على ${matchedAllergens
      .filter((m) => m.severity === 'red')
      .map((m) => m.allergen)
      .join('، ')}`;
  } else if (alertLevel === 'orange') {
    alertHeadline =
      matchedAllergens.length > 0
        ? `تنبيه برتقالي: احتمال آثار ${matchedAllergens.map((m) => m.allergen).join('، ')}`
        : 'باركود خارجي في وضع عدم الاتصال — يرجى كتابة المكونات يدوياً أو إعادة الفحص عند توفر الإنترنت.';
  }

  const benefits =
    catalogMatch?.benefits && catalogMatch.benefits.length > 0
      ? catalogMatch.benefits
      : [
          'تم إجراء التحليل مباشرة من قاعدة البيانات المحفوظة على جهازك دون الحاجة للإنترنت',
          'سيتم حفظ نتيجة هذا الفحص ومزامنتها تلقائياً فور عودة الاتصال',
          'تحقق دائماً من ملصق العبوة الأصلي قبل الاستخدام',
        ];

  return {
    productName,
    brand,
    alertLevel,
    alertHeadline,
    detectedIngredients: rawIngredients,
    matchedAllergens,
    benefits,
    summary:
      alertLevel === 'safe'
        ? `المنتج مطابق لملف حساسية ${params.profile.name} عبر المحرك المحلي (أوفلاين).`
        : alertLevel === 'red'
          ? `ينصح بتجنب هذا المنتج لملف ${params.profile.name} لوجود مسببات حساسية مؤكدة.`
          : `يرجى الحذر ومراجعة قائمة المكونات المطبوعة على العبوة.`,
    externalSource: 'وضع عدم الاتصال · قاعدة HEALTH MATCH المحلية',
  };
}

export const ALLERGY_SUBCLASSIFICATION_LABELS: Record<AllergySubClassification, string> = {
  direct_allergen: 'مسبب مباشر',
  hidden_derivative: 'مشتق خفي / مضاف',
  trace_contamination: 'آثار / تلوث متبادل',
  cross_reactivity: 'حساسية متقاطعة (Cross-reactivity)',
};

const HIDDEN_DERIVATIVE_KEYWORDS = new Set([
  'whey',
  'casein',
  'شرش اللبن',
  'مصل اللبن',
  'كازين',
  'malt',
  'semolina',
  'سيمولينا',
  'مالت',
  'lecithin',
  'e322',
  'ليسيثين الصويا',
  'albumin',
  'lysozyme',
  'ألبومين',
  'sls',
  'sles',
  'paraben',
  'lanolin',
  'سلفات',
  'بارابين',
  'لانولين',
]);

export const CROSS_REACTIVITY_RULES: CrossReactivityRule[] = [
  {
    id: 'cr-nuts-legumes-sesame',
    primaryAllergy: 'nuts',
    triggerGroupLabel: 'البقوليات والسمسم (تفاعل متقاطع مع المكسرات والفول السوداني)',
    keywords: [
      'حمص',
      'عدس',
      'فول',
      'ترمس',
      'فاصوليا',
      'لوبيا',
      'بازلاء',
      'بسلة',
      'سمسم',
      'طحينة',
      'حلبة',
      'chickpea',
      'lentil',
      'lupin',
      'lupine',
      'pea',
      'fava',
      'sesame',
      'tahini',
      'fenugreek',
    ],
    riskLevel: 'moderate',
    explanation:
      'تشترك بعض البقوليات (كالحمص والعدس والفول والترمس) والسمسم في تشابه بروتيني قد يسبب حساسية متقاطعة لدى نسبة من مصابي حساسية الفول السوداني والمكسرات.',
    safeAlternativeTip:
      'استخدم بذور عباد الشمس أو بذور اليقطين بديلاً آماً للقرمشة والدهون الصحية بدلاً من الطحينة أو المكسرات.',
  },
  {
    id: 'cr-lactose-mammalian-milks',
    primaryAllergy: 'lactose',
    triggerGroupLabel: 'ألبان الثدييات الأخرى (حليب الماعز والأغنام والجاموس)',
    keywords: [
      'حليب ماعز',
      'لبن ماعز',
      'جبن ماعز',
      'حليب غنم',
      'لبن جاموسي',
      'قريش ماعز',
      'جيلاتين بقري',
      'كولاجين بقري',
      'goat milk',
      'sheep milk',
      'buffalo milk',
    ],
    riskLevel: 'moderate',
    explanation:
      'تتقارب بروتينات حليب الماعز والغنم والجاموس بدرجة عالية مع بروتينات حليب البقر وتحتوي أيضاً على اللاكتوز، مما يرفع احتمال التفاعل المتقاطع.',
    safeAlternativeTip:
      'استبدلها بحليب الشوفان (ألبرو) أو حليب جوز الهند أو المنتجات النباتية المعتمدة خالية من الألبان.',
  },
  {
    id: 'cr-gluten-oat-ancient-grains',
    primaryAllergy: 'gluten',
    triggerGroupLabel: 'الشوفان والحبوب القديمة غير المعتمدة (تفاعل أفينين / تلوث)',
    keywords: [
      'شوفان',
      'حنطة',
      'سبلت',
      'كاموت',
      'فريك',
      'oats',
      'oat',
      'spelt',
      'kamut',
      'freekeh',
    ],
    riskLevel: 'moderate',
    explanation:
      'يحتوي الشوفان غير المعتمد على بروتين «الأفينين» المشابه للجلوتين أو يلامس خطوط القمح أثناء الطحن، بينما تحمل الحبوب القديمة جلوتيناً مقارباً.',
    safeAlternativeTip:
      'اختر شوفاناً معتمداً خالياً من الجلوتين أو استبدله بالكينوا والأرز البسمتي ودقيق الذرة النقي.',
  },
  {
    id: 'cr-seafood-mollusks-algae',
    primaryAllergy: 'seafood',
    triggerGroupLabel: 'الرخويات والمكملات البحرية (محار / كاليماري / أعشاب بحرية)',
    keywords: [
      'كاليماري',
      'سبيط',
      'حبار',
      'محار',
      'بلح البحر',
      'أخطبوط',
      'إستاكوزا',
      'سوريمي',
      'نوري',
      'أعشاب بحرية',
      'سبيرولينا',
      'جلوكوزامين',
      'calamari',
      'squid',
      'octopus',
      'oyster',
      'mussel',
      'clam',
      'surimi',
      'seaweed',
      'spirulina',
      'glucosamine',
    ],
    riskLevel: 'moderate',
    explanation:
      'بروتين التروبوميوزين مشترك بين القشريات والرخويات البحرية وبعض المكملات المستخلصة من البحر، مما قد يثير تفاعلاً تحسسياً متقاطعاً.',
    safeAlternativeTip:
      'اعتمد مصادر أوميجا-3 النباتية مثل بذور الشيا والكتان وزيت الزيتون بدلاً من المكونات البحرية.',
  },
  {
    id: 'cr-soy-legume-proteins',
    primaryAllergy: 'soy',
    triggerGroupLabel: 'البقوليات المركزة وبروتينات البازلاء والترمس',
    keywords: [
      'ترمس',
      'فول',
      'عدس',
      'حمص',
      'فاصوليا',
      'بروتين البازلاء',
      'بازلاء',
      'صمغ الغوار',
      'خرنوب',
      'pea protein',
      'chickpea',
      'lentil',
      'lupin',
      'guar gum',
      'locust bean',
    ],
    riskLevel: 'low',
    explanation:
      'ينتمي فول الصويا إلى عائلة البقوليات، وقد يحدث تفاعل متقاطع خفيف إلى متوسط مع الترمس وبروتين البازلاء المركّز والعدس.',
    safeAlternativeTip:
      'جرّب الكينوا أو بذور الشيا أو بروتين الأرز كمصادر بروتين نباتية بعيدة عن عائلة البقوليات.',
  },
  {
    id: 'cr-eggs-avian-eggs',
    primaryAllergy: 'eggs',
    triggerGroupLabel: 'بيض الطيور الأخرى ومستخلصات البيض (متلازمة الطائر والبيض)',
    keywords: [
      'بيض بط',
      'بيض سمان',
      'بيض أوز',
      'مرقة دجاج',
      'لحم دجاج',
      'دواجن',
      'duck egg',
      'quail egg',
      'ovotransferrin',
    ],
    riskLevel: 'low',
    explanation:
      'يشترك بيض البط والسمان في بروتينات الألبومين مع بيض الدجاج، كما قد يتقاطع مع بروتينات الطيور في متلازمة الطائر والبيض النادرة.',
    safeAlternativeTip:
      'في الوصفات والخبز استبدل البيضة بملعقة بذور كتان مطحونة مع 3 ملاعق ماء أو هريس الموز/التفاح.',
  },
  {
    id: 'cr-skin-essential-oils-resins',
    primaryAllergy: 'skin_allergies',
    triggerGroupLabel: 'الزيوت العطرية والبلسم النباتي (تفاعل متقاطع مع العطور)',
    keywords: [
      'زيت عطري',
      'زيوت عطرية',
      'زيت اللافندر',
      'زيت النعناع',
      'زيت شجرة الشاي',
      'بابونج',
      'شمع العسل',
      'عكبر',
      'بروبوليس',
      'ليمونين',
      'لينالول',
      'essential oil',
      'lavender',
      'tea tree',
      'peppermint oil',
      'chamomile',
      'beeswax',
      'propolis',
      'limonene',
      'linalool',
      'eugenol',
    ],
    riskLevel: 'moderate',
    explanation:
      'تتفاعل بعض الزيوت العطرية الطبيعية والعكبر والبابونج تفاعلاً متقاطعاً مع حساسية العطور وبلسم بيرو مسببةً التهاب الجلد التماسي.',
    safeAlternativeTip:
      'اختر مستحضرات طبية خالية تماماً من العطور والزيوت الأساسية مثل لاروش بوزيه توليريان أو سيرافي.',
  },
];

export function getCrossReactivityRulesForProfile(allergies: AllergyKey[]): CrossReactivityRule[] {
  if (!allergies || allergies.length === 0) return [];
  return CROSS_REACTIVITY_RULES.filter((rule) => allergies.includes(rule.primaryAllergy));
}

export function analyzeShoppingIngredient(
  ingredientText: string,
  profile: FamilyProfile
): Pick<ShoppingListItem, 'alertLevel' | 'matchedAllergens'> {
  const normalized = ingredientText.trim().toLowerCase();
  if (!normalized) {
    return { alertLevel: 'safe', matchedAllergens: [] };
  }

  // Respect explicit "خالي من ..." / "free from" ingredient labels so safe GF bread / oat milk isn't flagged as danger
  const explicitlySafeGluten =
    normalized.includes('خالٍ من الجلوتين') ||
    normalized.includes('خالي من الجلوتين') ||
    normalized.includes('خالية من الجلوتين') ||
    normalized.includes('معتمد خالياً من الجلوتين') ||
    normalized.includes('gluten free') ||
    normalized.includes('gluten-free') ||
    normalized.includes('دكتور شار') ||
    normalized.includes('مكرونة حواء');
  const explicitlySafeDairy =
    normalized.includes('خالٍ من اللاكتوز') ||
    normalized.includes('خالي من اللاكتوز') ||
    normalized.includes('خالية من اللاكتوز') ||
    normalized.includes('حليب ألبرو') ||
    normalized.includes('حليب الشوفان') ||
    normalized.includes('lactose free');
  const explicitlySafeNuts =
    normalized.includes('بذور عباد الشمس') ||
    normalized.includes('زبدة دوار الشمس') ||
    normalized.includes('خالية من المكسرات') ||
    normalized.includes('خالٍ من المكسرات') ||
    normalized.includes('nut free');

  const userAllergies: AllergyKey[] =
    profile.allergies.length > 0
      ? profile.allergies
      : (Object.keys(OFFLINE_ALLERGEN_PATTERNS) as AllergyKey[]);

  const matchedAllergens: ShoppingAllergenMatch[] = [];
  let hasRed = false;
  let hasOrange = false;

  // 1. Direct allergen, hidden derivative, and trace contamination checks
  for (const allergyKey of userAllergies) {
    if (allergyKey === 'gluten' && explicitlySafeGluten) continue;
    if (allergyKey === 'lactose' && explicitlySafeDairy) continue;
    if (allergyKey === 'nuts' && explicitlySafeNuts) continue;

    const pattern = OFFLINE_ALLERGEN_PATTERNS[allergyKey];
    const hit = pattern.keywords.find((kw) => normalized.includes(kw.toLowerCase()));
    if (hit) {
      const isOptionalOrTrace =
        normalized.includes('أو ') ||
        normalized.includes('اختياري') ||
        normalized.includes('بدلاً من') ||
        normalized.includes('آثار') ||
        normalized.includes('traces') ||
        normalized.includes('may contain');

      const isHidden = HIDDEN_DERIVATIVE_KEYWORDS.has(hit.toLowerCase());
      const subClassification: AllergySubClassification = isOptionalOrTrace
        ? 'trace_contamination'
        : isHidden
          ? 'hidden_derivative'
          : 'direct_allergen';

      if (subClassification === 'trace_contamination') {
        hasOrange = true;
      } else {
        hasRed = true;
      }

      matchedAllergens.push({
        allergen: formatAllergyLabel(allergyKey),
        subClassification,
        subClassificationLabel: ALLERGY_SUBCLASSIFICATION_LABELS[subClassification],
        sourceKeyword: hit,
        explanation: `${pattern.explanation} (الكلمة المرصودة: ${hit})`,
      });
    }
  }

  // 2. Cross-reactivity (الحساسية المتقاطعة) checks for user's selected allergies
  if (profile.allergies.length > 0) {
    for (const rule of CROSS_REACTIVITY_RULES) {
      if (!profile.allergies.includes(rule.primaryAllergy)) continue;
      if (rule.primaryAllergy === 'gluten' && explicitlySafeGluten) continue;
      if (rule.primaryAllergy === 'lactose' && explicitlySafeDairy) continue;
      if (rule.primaryAllergy === 'nuts' && explicitlySafeNuts) continue;

      const primaryLabel = formatAllergyLabel(rule.primaryAllergy);
      // Avoid duplicating if the same allergy already triggered a direct/hidden red warning
      const alreadyDirectHit = matchedAllergens.some(
        (m) =>
          m.allergen === primaryLabel &&
          (m.subClassification === 'direct_allergen' || m.subClassification === 'hidden_derivative')
      );
      if (alreadyDirectHit) continue;

      const crossHit = rule.keywords.find((kw) => normalized.includes(kw.toLowerCase()));
      if (crossHit) {
        hasOrange = true;
        matchedAllergens.push({
          allergen: `${primaryLabel} ← ${crossHit}`,
          subClassification: 'cross_reactivity',
          subClassificationLabel: ALLERGY_SUBCLASSIFICATION_LABELS.cross_reactivity,
          sourceKeyword: crossHit,
          crossReactiveWith: rule.primaryAllergy,
          explanation: `${rule.explanation} (المكون المتقاطع: ${crossHit})`,
          safeAlternativeTip: rule.safeAlternativeTip,
        });
      }
    }
  }

  return {
    alertLevel: hasRed ? 'red' : hasOrange ? 'orange' : 'safe',
    matchedAllergens,
  };
}

export async function lookupOpenFoodFactsDirect(
  rawBarcode: string,
  profile: FamilyProfile
): Promise<ScanResult | null> {
  const cleanDigits = rawBarcode.replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(cleanDigits)) {
    return null;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  const endpoints = [
    {
      url: `https://world.openfoodfacts.org/api/v2/product/${cleanDigits}.json`,
      source: 'Open Food Facts (قاعدة المنتجات العالمية)',
    },
    {
      url: `https://world.openbeautyfacts.org/api/v2/product/${cleanDigits}.json`,
      source: 'Open Beauty Facts (قاعدة مستحضرات العناية العالمية)',
    },
  ];

  for (const endpoint of endpoints) {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(() => controller.abort(), 4500) : null;
      const res = await fetch(endpoint.url, {
        signal: controller?.signal,
      });
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (!res.ok) continue;

      const data = (await res.json()) as {
        status?: number;
        product?: {
          product_name_ar?: string;
          product_name?: string;
          product_name_en?: string;
          generic_name?: string;
          brands?: string;
          ingredients_text_ar?: string;
          ingredients_text?: string;
          ingredients_text_en?: string;
          allergens_tags?: string[];
          traces_tags?: string[];
          nutriscore_grade?: string;
          image_front_url?: string;
          image_front_small_url?: string;
          image_url?: string;
        };
      };

      if (data.status !== 1 || !data.product) continue;

      const p = data.product;
      const productName =
        p.product_name_ar?.trim() ||
        p.product_name?.trim() ||
        p.product_name_en?.trim() ||
        p.generic_name?.trim() ||
        `منتج باركود ${cleanDigits}`;
      const ingredientsRaw =
        p.ingredients_text_ar?.trim() ||
        p.ingredients_text?.trim() ||
        p.ingredients_text_en?.trim() ||
        '';
      const brand = p.brands?.trim() || 'منتج خارجي موثق';
      const allergensTags = Array.isArray(p.allergens_tags) ? p.allergens_tags : [];
      const tracesTags = Array.isArray(p.traces_tags) ? p.traces_tags : [];
      const imageUrl =
        p.image_front_url?.startsWith('https://')
          ? p.image_front_url
          : p.image_front_small_url?.startsWith('https://')
            ? p.image_front_small_url
            : undefined;

      if (!ingredientsRaw && allergensTags.length === 0 && !p.product_name && !p.product_name_ar) {
        continue;
      }

      const combinedLower = [ingredientsRaw, ...allergensTags].join(' ').toLowerCase();
      const tracesLower = tracesTags.join(' ').toLowerCase();
      const userAllergies: AllergyKey[] =
        profile.allergies.length > 0
          ? profile.allergies
          : (Object.keys(OFFLINE_ALLERGEN_PATTERNS) as AllergyKey[]);

      const matchedAllergens: ScanResult['matchedAllergens'] = [];

      for (const allergyKey of userAllergies) {
        const pattern = OFFLINE_ALLERGEN_PATTERNS[allergyKey];
        const hit = pattern.keywords.find((kw) => combinedLower.includes(kw.toLowerCase()));
        if (hit) {
          matchedAllergens.push({
            allergen: formatAllergyLabel(allergyKey),
            severity: 'red',
            ingredientSource: hit,
            explanation: pattern.explanation,
          });
          continue;
        }
        const traceHit = pattern.keywords.find((kw) => tracesLower.includes(kw.toLowerCase()));
        if (traceHit) {
          matchedAllergens.push({
            allergen: formatAllergyLabel(allergyKey),
            severity: 'orange',
            ingredientSource: `آثار محتملة: ${traceHit}`,
            explanation: 'قد يحتوي المنتج على آثار تلوث متبادل مسجلة في Open Food Facts.',
          });
        }
      }

      const detectedIngredients = ingredientsRaw
        ? ingredientsRaw
            .split(/[،,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20)
        : allergensTags.map((t) => t.replace(/^[a-z]{2}:/, ''));

      const missingIngredientsList = !ingredientsRaw && allergensTags.length === 0;
      const alertLevel: ScanResult['alertLevel'] = matchedAllergens.some((m) => m.severity === 'red')
        ? 'red'
        : matchedAllergens.some((m) => m.severity === 'orange') ||
            tracesTags.length > 0 ||
            missingIngredientsList
          ? 'orange'
          : 'safe';

      let alertHeadline = `آمن ومطابق لملف ${profile.name} بناءً على بيانات ${endpoint.source}`;
      if (alertLevel === 'red') {
        alertHeadline = `تحذير: يحتوي المنتج على ${matchedAllergens
          .filter((m) => m.severity === 'red')
          .map((m) => m.allergen)
          .join('، ')}`;
      } else if (alertLevel === 'orange') {
        alertHeadline =
          matchedAllergens.length > 0
            ? `تنبيه برتقالي: احتمال آثار ${matchedAllergens.map((m) => m.allergen).join('، ')}`
            : 'تم العثور على المنتج بدون نص مكونات كامل — صوّر جدول المكونات للتأكد 100%';
      }

      const isEgyptianGs1 = cleanDigits.startsWith('622');
      const regionLabel = isEgyptianGs1 ? 'مصر (GS1 622)' : 'عالمي';
      const nutriscore =
        typeof (p as { nutriscore_grade?: unknown }).nutriscore_grade === 'string' &&
        (p as { nutriscore_grade: string }).nutriscore_grade.trim()
          ? (p as { nutriscore_grade: string }).nutriscore_grade.trim().toUpperCase()
          : null;

      const isCosmeticEndpoint = endpoint.url.includes('openbeautyfacts');
      return {
        productName,
        brand: p.brands?.trim() || (isEgyptianGs1 ? 'علامة مصرية' : 'علامة عالمية'),
        alertLevel,
        alertHeadline,
        detectedIngredients,
        matchedAllergens,
        benefits: [
          `تم جلب البيانات مباشرة من ${endpoint.source} · النطاق: ${regionLabel}`,
          ...(nutriscore ? [`التقييم الغذائي (Nutri-Score): ${nutriscore}`] : []),
          'تمت مطابقة المكونات والوسوم (allergens_tags و traces_tags) مع ملف حساسيتك تلقائياً',
          'النتيجة إرشادية — راجع ملصق العبوة الفعلي قبل الاستخدام',
        ],
        summary:
          alertLevel === 'red'
            ? `غير مناسب لملف ${profile.name} لوجود مسببات حساسية مسجلة.`
            : alertLevel === 'orange'
              ? `يرجى الحذر ومراجعة ظهر العبوة أو استخدام «تصوير المكونات بالكاميرا».`
              : `خالٍ من الحساسيات المحددة في ملف ${profile.name} وفق بيانات المنتج (${regionLabel}).`,
        externalImageUrl: imageUrl,
        externalSvgFallbackUrl: buildSvgPackDataUri(
          p.brands?.trim() || (isCosmeticEndpoint ? 'عناية' : 'OFF'),
          isCosmeticEndpoint ? 'مستحضر عناية' : 'منتج عالمي',
          isCosmeticEndpoint ? '#B45309' : '#0891b2'
        ),
        externalSource: `${endpoint.source} · ${regionLabel}`,
        domain: isCosmeticEndpoint ? 'cosmetics' : 'food',
        regionLabel,
        adviceNote: isCosmeticEndpoint
          ? 'تنبيه Patch Test: يُنصح باختبار كمية صغيرة على المعصم لمدة 24 ساعة قبل الاستخدام الكامل.'
          : undefined,
      };
    } catch {
      // Try next source or fallback cleanly
    }
  }

  return null;
}

function evaluateIngredientsAndTagsForProfile(
  ingredientsText: string,
  allergensTags: string[],
  tracesTags: string[],
  profile: FamilyProfile
): {
  alertLevel: ScanResult['alertLevel'];
  matchedAllergens: ScanResult['matchedAllergens'];
  detectedIngredients: string[];
} {
  const combinedLower = [ingredientsText, ...allergensTags].join(' ').toLowerCase();
  const tracesLower = tracesTags.join(' ').toLowerCase();
  const userAllergies: AllergyKey[] =
    profile.allergies.length > 0
      ? profile.allergies
      : (Object.keys(OFFLINE_ALLERGEN_PATTERNS) as AllergyKey[]);

  const matchedAllergens: ScanResult['matchedAllergens'] = [];

  for (const allergyKey of userAllergies) {
    const pattern = OFFLINE_ALLERGEN_PATTERNS[allergyKey];
    const hit = pattern.keywords.find((kw) => combinedLower.includes(kw.toLowerCase()));
    if (hit) {
      matchedAllergens.push({
        allergen: formatAllergyLabel(allergyKey),
        severity: 'red',
        ingredientSource: hit,
        explanation: pattern.explanation,
      });
      continue;
    }
    const traceHit = pattern.keywords.find((kw) => tracesLower.includes(kw.toLowerCase()));
    if (traceHit) {
      matchedAllergens.push({
        allergen: formatAllergyLabel(allergyKey),
        severity: 'orange',
        ingredientSource: `آثار محتملة: ${traceHit}`,
        explanation: 'قد يحتوي المنتج على آثار تلوث متبادل (Cross-Contamination).',
      });
    }
  }

  const detectedIngredients = ingredientsText
    ? ingredientsText
        .split(/[،,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 24)
    : allergensTags.map((t) => t.replace(/^[a-z]{2}:/, ''));

  const missingIngredients = !ingredientsText && allergensTags.length === 0;
  const alertLevel: ScanResult['alertLevel'] = matchedAllergens.some((m) => m.severity === 'red')
    ? 'red'
    : matchedAllergens.some((m) => m.severity === 'orange') ||
        tracesTags.length > 0 ||
        missingIngredients
      ? 'orange'
      : 'safe';

  return { alertLevel, matchedAllergens, detectedIngredients };
}

/**
 * دالة موحدة لفحص أي باركود مصري (622) أو عالمي:
 * الترتيب: 1) Supabase (products) -> 2) Open Food Facts v2 -> 3) الكتالوج المحلي أو fallback
 */
export async function scanAnyProduct(
  rawBarcode: string,
  profile: FamilyProfile,
  options?: { forceLocalMode?: boolean }
): Promise<ScanResult | null> {
  const cleanCode = String(rawBarcode || '').replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(cleanCode)) {
    return null;
  }

  const isEgyptianGs1 = cleanCode.startsWith('622');
  const regionLabel = isEgyptianGs1 ? 'مصر (GS1 622)' : 'عالمي';
  const allowRemote =
    !options?.forceLocalMode &&
    (typeof navigator === 'undefined' || navigator.onLine);

  // 1) البحث أولاً في قاعدة بيانات HEALTH MATCH (Supabase - products table)
  if (allowRemote) {
    try {
      const supabase = getPublicSupabaseClient();
      if (supabase) {
        const { data: localRow } = await supabase
          .from('products')
          .select('*')
          .eq('barcode', cleanCode)
          .maybeSingle();

        if (localRow && typeof localRow === 'object') {
          const row = localRow as Record<string, unknown>;
          const productName =
            (typeof row.name === 'string' && row.name.trim()) || `منتج باركود ${cleanCode}`;
          const brand =
            (typeof row.brand === 'string' && row.brand.trim()) ||
            (isEgyptianGs1 ? 'علامة مصرية' : 'علامة عالمية');
          const ingredientsText =
            typeof row.ingredients_text === 'string' ? row.ingredients_text : '';
          const allergensTags = Array.isArray(row.allergens_tags)
            ? (row.allergens_tags.filter((v): v is string => typeof v === 'string'))
            : [];
          const tracesTags = Array.isArray(row.traces_tags)
            ? (row.traces_tags.filter((v): v is string => typeof v === 'string'))
            : [];
          const imageUrl =
            typeof row.image_url === 'string' && row.image_url.startsWith('https://')
              ? row.image_url
              : undefined;
          const nutriscore =
            typeof row.nutriscore === 'string' && row.nutriscore.trim()
              ? row.nutriscore.trim().toUpperCase()
              : null;

          const { alertLevel, matchedAllergens, detectedIngredients } =
            evaluateIngredientsAndTagsForProfile(
              ingredientsText,
              allergensTags,
              tracesTags,
              profile
            );

          const alertHeadline =
            alertLevel === 'red'
              ? `تحذير حساسية: يحتوي المنتج على ${matchedAllergens
                  .filter((m) => m.severity === 'red')
                  .map((m) => m.allergen)
                  .join('، ')}`
              : alertLevel === 'orange'
                ? matchedAllergens.length > 0
                  ? `آثار محتملة / تنبيه احترازي: ${matchedAllergens
                      .map((m) => m.allergen)
                      .join('، ')}`
                : 'المكونات المسجلة غير مكتملة — يُنصح بتصوير الملصق للتأكد'
                : `آمن بناءً على بيانات HEALTH MATCH (${regionLabel}) لملف ${profile.name}`;

          return {
            productName,
            brand,
            alertLevel,
            alertHeadline,
            detectedIngredients,
            matchedAllergens,
            benefits: [
              `تم التحقق مباشرة من قاعدة بيانات HEALTH MATCH (Supabase) · ${regionLabel}`,
              ...(nutriscore ? [`التقييم الغذائي (Nutri-Score): ${nutriscore}`] : []),
              'النتيجة إرشادية — راجع العبوة الفعلية قبل الاستخدام',
            ],
            summary:
              alertLevel === 'red'
                ? `غير مناسب لملف ${profile.name} بناءً على المكونات المسجلة في Supabase.`
                : alertLevel === 'orange'
                  ? `تحقق من احتمالية التلوث المتبادل أو صوّر ظهر العبوة.`
                  : `خالٍ من الحساسيات المسجلة في ملف ${profile.name}.`,
            externalImageUrl: imageUrl,
            externalSource: `Supabase · ${regionLabel}`,
          };
        }
      }
    } catch {
      // Skip silently when products table does not exist yet or network is unavailable
    }

    // 2) البحث في Open Food Facts v2 / Open Beauty Facts v2
    const offResult = await lookupOpenFoodFactsDirect(cleanCode, profile);
    if (offResult) {
      return offResult;
    }
  }

  // 3) Fallback للكتالوج المحلي إن وُجد
  const catalogMatch = PRODUCTS_CATALOG.find((p) => p.barcode === cleanCode);
  if (catalogMatch) {
    return runLocalOfflineScan({
      barcode: cleanCode,
      productHint: {
        name: catalogMatch.name,
        brand: catalogMatch.brandName,
        ingredients: catalogMatch.ingredients,
      },
      profile,
    });
  }

  // 4) قاموس باركودات غذاء وتجميل مصرية (622) وعالمية مع صور حقيقية + fallback احتياطي + SVG فريد
  const knownHit = KNOWN_BARCODE_FALLBACKS.find(
    (item) => item.barcode === cleanCode || item.aliases?.includes(cleanCode)
  );
  if (knownHit) {
    const { alertLevel, matchedAllergens, detectedIngredients } =
      evaluateIngredientsAndTagsForProfile(
        knownHit.ingredients,
        knownHit.allergenTags || [],
        knownHit.traces,
        profile
      );
    const alertHeadline =
      alertLevel === 'red'
        ? `تحذير حساسية: يحتوي ${knownHit.name} على ${matchedAllergens
            .filter((m) => m.severity === 'red')
            .map((m) => m.allergen)
            .join('، ')}`
        : alertLevel === 'orange'
          ? `آثار محتملة / Cross-Contamination: ${matchedAllergens
              .map((m) => m.allergen)
              .join('، ')}`
          : `متوافق مع ملف ${profile.name} بناءً على المكونات المسجلة`;

    return {
      productName: knownHit.name,
      brand: knownHit.brand,
      alertLevel,
      alertHeadline,
      detectedIngredients,
      matchedAllergens,
      benefits: [
        `تم التعرف على المنتج (${knownHit.domain === 'cosmetics' ? 'تجميل وعناية' : 'غذاء'}) · ${knownHit.region}`,
        knownHit.advice,
      ],
      summary: `${knownHit.name} (${knownHit.brand} · ${knownHit.region}). ${knownHit.advice}`,
      externalImageUrl: knownHit.image,
      externalFallbackImageUrl: knownHit.fallbackImage,
      externalSvgFallbackUrl: knownHit.svgFallback,
      externalSource: `HEALTH MATCH · ${knownHit.region}`,
      domain: knownHit.domain,
      regionLabel: knownHit.region,
      adviceNote: knownHit.advice,
    };
  }

  return null;
}

function buildSvgPackDataUri(brand: string, subtitle: string, colorHex: string): string {
  const safeBrand = brand.replace(/[<>&"]/g, '');
  const safeSub = subtitle.replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200">
    <rect width="100%" height="100%" rx="18" fill="#F8FAFC"/>
    <rect x="65" y="28" width="190" height="144" rx="16" fill="${colorHex}"/>
    <text x="160" y="96" text-anchor="middle" fill="#fff" font-size="26" font-family="sans-serif" font-weight="800">${safeBrand}</text>
    <text x="160" y="132" text-anchor="middle" fill="#F1F5F9" font-size="14" font-family="sans-serif">${safeSub}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export interface KnownBarcodeFallbackItem {
  barcode: string;
  aliases?: string[];
  domain: 'food' | 'cosmetics';
  name: string;
  brand: string;
  region: string;
  category: string;
  ingredients: string;
  allergenTags?: string[];
  traces: string[];
  advice: string;
  image: string;
  fallbackImage: string;
  svgFallback: string;
}

export const KNOWN_BARCODE_FALLBACKS: KnownBarcodeFallbackItem[] = [
  {
    barcode: '6223001876366',
    aliases: ['6223001234561'],
    domain: 'food',
    name: 'حليب المراعي كامل الدسم',
    brand: 'المراعي',
    region: 'مصر (622)',
    category: 'ألبان',
    ingredients: 'حليب بقري طبيعي كامل الدسم، فيتامين أ، فيتامين د3',
    allergenTags: ['milk', 'ألبان'],
    traces: [],
    advice: 'بديل مقترح: حليب نباتي خالٍ من اللاكتوز في أقرب فرع فتح الله ماركت',
    image:
      'https://gourmetegypt.com/media/catalog/product/m/i/milk-4_hkgoecbp1qzvb8ye.jpg?optimize=high&bg-color=255,255,255&fit=bounds&height=&width=&canvas=:',
    fallbackImage:
      'https://cdn.mafrservices.com/sys-master-root/h55/hca/27727760261150/579692_main.jpg',
    svgFallback: buildSvgPackDataUri('المراعي', 'حليب كامل الدسم', '#0891b2'),
  },
  {
    barcode: '6223001234562',
    domain: 'food',
    name: 'جهينة بيور كوكتيل بدون سكر',
    brand: 'جهينة',
    region: 'مصر (622)',
    category: 'مشروبات',
    ingredients: 'عصير فواكه طبيعي (مانجو، تفاح، عنب، جوافة، برتقال)، ماء',
    allergenTags: [],
    traces: [],
    advice: 'مناسب لمعظم أنواع الحساسية الغذائية الشائعة',
    image: 'https://talabat.dhmedia.io/image/product-information-management/6a86bbff7aa5bdcb29b33238.jpg',
    fallbackImage:
      'https://cdn.mafrservices.com/sys-master-root/hd9/ha2/26751946817566/445692_main.jpg?im=Resize=400',
    svgFallback: buildSvgPackDataUri('جهينة', 'عصير كوكتيل', '#D97706'),
  },
  {
    barcode: '6221031002120',
    aliases: ['6223001234563'],
    domain: 'food',
    name: 'شيبسي بالجبنة المتبلة',
    brand: 'شيبسي',
    region: 'مصر (622)',
    category: 'سناكس',
    ingredients: 'بطاطس، زيت نباتي، مسحوق مصل اللبن، توابل، قد يحتوي على آثار جلوتين',
    allergenTags: ['milk', 'ألبان'],
    traces: ['gluten', 'جلوتين'],
    advice: 'بديل مقترح: مقرمشات ذرة خالية من الألبان والجلوتين',
    image:
      'https://mcprod.hyperone.com.eg/media/catalog/product/cache/8d4e6327d79fd11192282459179cc69e/6/2/6221031002120.jpg',
    fallbackImage:
      'https://cdn.mafrservices.com/pim-content/EGY/media/product/618172/1795338600/618172_main.jpg?im=Resize=376',
    svgFallback: buildSvgPackDataUri('شيبسي', 'جبنة متبلة', '#C81E3A'),
  },
  {
    barcode: '6223002000291',
    domain: 'food',
    name: 'حلاوة طحينية بالمكسرات',
    brand: 'محلي',
    region: 'مصر (622)',
    category: 'حلويات',
    ingredients: 'طحينة سمسم، سكر، جلوكوز، مكسرات',
    allergenTags: ['nuts', 'مكسرات', 'سمسم'],
    traces: ['soy', 'صويا'],
    advice: 'بديل مقترح: حلاوة سادة بدون مكسرات (بعد مراجعة الملصق)',
    image: 'https://cdn.mafrservices.com/sys-master-root/h1f/hfe/51742725865502/19476_main.jpg',
    fallbackImage: 'https://cdn.mafrservices.com/sys-master-root/h1f/hfe/51742725865502/19476_main.jpg',
    svgFallback: buildSvgPackDataUri('حلاوة طحينية', 'سمسم ومكسرات', '#92400E'),
  },
  {
    barcode: '6225003000512',
    domain: 'cosmetics',
    name: 'شامبو عناية يومية للشعر',
    brand: 'عناية محلية',
    region: 'مصر (622)',
    category: 'شعر',
    ingredients: 'Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Parfum, Citric Acid',
    allergenTags: ['fragrance', 'parfum', 'sulfate', 'عطور', 'سلفات'],
    traces: ['preservative', 'مواد حافظة'],
    advice:
      'تنبيه Patch Test: جرّب كمية صغيرة على المعصم 24 ساعة أو اختر شامبو خالٍ من العطور والسلفات',
    image: 'https://eg.jumia.is/unsafe/fit-in/500x500/filters:fill(white)/product/84/6039431/1.jpg?1026',
    fallbackImage:
      'https://eg.jumia.is/unsafe/fit-in/520x520/filters:fill(white)/product/84/6039431/4.jpg?1026',
    svgFallback: buildSvgPackDataUri('شامبو عناية', 'فحص بشرة وشعر', '#0e7490'),
  },
  {
    barcode: '6225003000628',
    domain: 'cosmetics',
    name: 'كريم ترطيب مكثف للوجه',
    brand: 'عناية محلية',
    region: 'مصر (622)',
    category: 'بشرة',
    ingredients: 'Aqua, Glycerin, Panthenol, Cetearyl Alcohol, Lanolin',
    allergenTags: ['lanolin', 'لانولين'],
    traces: [],
    advice: 'تنبيه Patch Test: يُنصح باختبار تحسس موضعي قبل الاستخدام الكامل للوجه',
    image:
      'https://www.thegreenkiss.com/cdn/shop/files/GlowJarBeautyMoisturizingFaceCreamImage.jpg?v=1768885438&width=1200',
    fallbackImage:
      'https://www.evolvebeauty.com/cdn/shop/files/evolve-organic-beauty-moisturizer-daily-renew-facial-cream-travel-size-1153161836.jpg?v=1768017310',
    svgFallback: buildSvgPackDataUri('كريم مرطب', 'عناية بالبشرة', '#0ea5e9'),
  },
  {
    barcode: '3017620422003',
    domain: 'food',
    name: 'نوتيلا بالشوكولاتة والبندق',
    brand: 'نوتيلا',
    region: 'عالمي',
    category: 'مكسرات',
    ingredients: 'سكر، زيت نخيل، بندق 13%، كاكاو، حليب خالي الدسم، ليسيثين الصويا',
    allergenTags: ['nuts', 'milk', 'مكسرات', 'ألبان'],
    traces: ['soy', 'صويا'],
    advice: 'بديل مقترح: كريمة كاكاو نباتية خالية من البندق والألبان',
    image:
      'https://i5.walmartimages.com/seo/Nutella-Hazelnut-Spread-with-Cocoa-for-Breakfast-33-5-oz-Jar_09afcbe9-0d75-429c-bcdc-dae4f117164a.cf5e2fe4ba88f7946b4218c1540aaa6e.jpeg',
    fallbackImage: buildSvgPackDataUri('Nutella', 'بندق وشوكولاتة', '#5C2D16'),
    svgFallback: buildSvgPackDataUri('Nutella', 'بندق وشوكولاتة', '#5C2D16'),
  },
  {
    barcode: '8000500179864',
    domain: 'food',
    name: 'نوتيلا بالشوكولاتة والبندق (عبوة عالمية)',
    brand: 'Nutella',
    region: 'عالمي',
    category: 'مكسرات',
    ingredients: 'سكر، زيت نخيل، بندق 13%، مسحوق حليب خالي الدسم 8.7%، كاكاو قليل الدسم 7.4%، ليسيثين الصويا، فانيلين',
    allergenTags: ['nuts', 'milk', 'soy', 'مكسرات', 'ألبان', 'صويا'],
    traces: ['gluten'],
    advice: 'بديل مقترح: كريمة كاكاو نباتية خالية من البندق والألبان والصويا',
    image:
      'https://i5.walmartimages.com/seo/Nutella-Hazelnut-Spread-with-Cocoa-for-Breakfast-33-5-oz-Jar_09afcbe9-0d75-429c-bcdc-dae4f117164a.cf5e2fe4ba88f7946b4218c1540aaa6e.jpeg',
    fallbackImage: buildSvgPackDataUri('Nutella', 'بندق وشوكولاتة', '#5C2D16'),
    svgFallback: buildSvgPackDataUri('Nutella', 'بندق وشوكولاتة', '#5C2D16'),
  },
];
