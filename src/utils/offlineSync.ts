import { PRODUCTS_CATALOG, SAFE_RECIPES, formatAllergyLabel } from '../data/catalog';
import type {
  ActivityLogPayload,
  AllergyKey,
  DeliveryOrder,
  FamilyProfile,
  Product,
  SafeRecipe,
  ScanResult,
} from '../types/healthMatch';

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
      enqueueOfflineSync({
        id: payload.id!,
        type: 'activity',
        endpoint: '/api/activity-logs',
        payload,
        createdAt: payload.createdAt!,
      });
    });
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
