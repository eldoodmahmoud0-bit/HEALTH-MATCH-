import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  Barcode,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  Loader2,
  MapPin,
  Pause,
  Play,
  Plus,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  LOYALTY_REWARDS,
  PRODUCTS_CATALOG,
  PRODUCT_DATA_LAST_UPDATED,
  formatAllergyLabel,
} from '../data/catalog';
import { DEFAULT_SEASONAL_OFFERS } from '../data/seasonalOffers';
import { useI18n } from '../i18n/I18nContext';
import { translateAllergyLabel } from '../i18n/translations';
import type { AllergyKey, FamilyProfile, Product, ScanResult } from '../types/healthMatch';
import {
  computeEmergencyBarcode,
  findEmergencyProfileByCode,
} from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';
import {
  computeLoyaltyBarcode,
  findLoyaltyProfileByCode,
} from '../utils/loyaltyBarcode';
import {
  KNOWN_BARCODE_FALLBACKS,
  logActivityEvent,
  runLocalOfflineScan,
  scanAnyProduct,
  type ScanHistoryEntry,
} from '../utils/offlineSync';
import { getProductShelfLifeInfo } from '../utils/productDates';
import { ProductStudioImage } from './ProductStudioImage';
import { ReportErrorModal } from './ReportErrorModal';
import { ShelfLifeTrackerBox } from './ShelfLifeBadge';

interface ScannerViewProps {
  activeProfile: FamilyProfile;
  profiles?: FamilyProfile[];
  healthPoints?: number;
  initialProductToScan: Product | null;
  onClearInitialProduct: () => void;
  initialBarcodeToScan?: string | null;
  onClearInitialBarcode?: () => void;
  onPointsEarned: (points: number, reason: string) => void;
  onAddToCart: (product: Product) => void;
  scanHistory?: ScanHistoryEntry[];
  onRecordScanHistory?: (entry: ScanHistoryEntry) => void;
  onClearScanHistory?: () => void;
}

type ScanMode = 'barcode' | 'ocr';

const ALLERGEN_SYNONYMS: Array<{ keys: string[]; triggers: string[] }> = [
  {
    keys: ['لاكتوز', 'حليب', 'ألبان', 'lactose', 'dairy', 'milk'],
    triggers: ['حليب', 'لبن', 'لاكتوز', 'شرش', 'مصل', 'كازين', 'زبدة', 'قشدة', 'جبن', 'سمن', 'milk', 'lactose', 'whey', 'casein', 'butter', 'cream', 'cheese', 'dairy'],
  },
  {
    keys: ['جلوتين', 'قمح', 'gluten', 'wheat'],
    triggers: ['جلوتين', 'قمح', 'دقيق', 'شعير', 'جاودار', 'مالت', 'سميد', 'سيمولينا', 'gluten', 'wheat', 'barley', 'rye', 'malt', 'semolina', 'flour'],
  },
  {
    keys: ['مكسرات', 'سوداني', 'nut', 'peanut'],
    triggers: ['مكسرات', 'لوز', 'بندق', 'كاجو', 'فستق', 'سوداني', 'جوز', 'nut', 'almond', 'peanut', 'hazelnut', 'walnut', 'cashew', 'pistachio'],
  },
  {
    keys: ['بحرية', 'سمك', 'seafood', 'fish'],
    triggers: ['سمك', 'أسماك', 'جمبري', 'روبيان', 'قشريات', 'كابوريا', 'تونة', 'سلمون', 'fish', 'shrimp', 'crab', 'shellfish', 'seafood', 'salmon', 'tuna'],
  },
  {
    keys: ['صويا', 'soy'],
    triggers: ['صويا', 'ليسيثين', 'توفو', 'soy', 'soya', 'lecithin', 'e322', 'tofu'],
  },
  {
    keys: ['بيض', 'egg'],
    triggers: ['بيض', 'زلال', 'مايونيز', 'ألبومين', 'egg', 'albumin', 'mayonnaise'],
  },
  {
    keys: ['بشرة', 'عطور', 'جلد', 'skin', 'fragrance'],
    triggers: ['عطر', 'عطور', 'سلفات', 'بارابين', 'لانولين', 'كحول', 'fragrance', 'parfum', 'sls', 'sles', 'sulfate', 'paraben', 'lanolin'],
  },
];

function findMatchingWarningForIngredient(
  ingredient: string,
  matchedAllergens: ScanResult['matchedAllergens']
): ScanResult['matchedAllergens'][number] | null {
  const ingLower = ingredient.toLowerCase().trim();
  if (!ingLower || matchedAllergens.length === 0) return null;

  for (const warning of matchedAllergens) {
    const srcLower = (warning.ingredientSource || '').toLowerCase().trim();
    if (srcLower && (ingLower.includes(srcLower) || srcLower.includes(ingLower))) {
      return warning;
    }

    const allergenLower = (warning.allergen || '').toLowerCase();
    for (const group of ALLERGEN_SYNONYMS) {
      const warningMatchesGroup =
        group.keys.some((k) => allergenLower.includes(k)) ||
        group.triggers.some((t) => srcLower.includes(t));
      if (warningMatchesGroup && group.triggers.some((t) => ingLower.includes(t))) {
        return warning;
      }
    }
  }
  return null;
}

function isCrossContaminationWarning(
  warning: ScanResult['matchedAllergens'][number]
): boolean {
  if (warning.severity === 'orange') return true;
  const text = `${warning.allergen} ${warning.ingredientSource} ${warning.explanation}`.toLowerCase();
  return (
    text.includes('آثار') ||
    text.includes('متقاطع') ||
    text.includes('تبادل') ||
    text.includes('احتمال') ||
    text.includes('traces') ||
    text.includes('may contain') ||
    text.includes('cross')
  );
}

function getSafeAlternativeProducts(
  profile: FamilyProfile,
  result: ScanResult | null,
  matchedCatalogProduct?: Product,
  scannedBarcode?: string
): Product[] {
  if (!result || (result.alertLevel !== 'red' && result.alertLevel !== 'orange')) {
    return [];
  }

  const cleanBarcode = (scannedBarcode || '').replace(/\D/g, '');
  const detectedCategoryHints = new Set<AllergyKey>();
  if (matchedCatalogProduct && matchedCatalogProduct.category !== 'all') {
    detectedCategoryHints.add(matchedCatalogProduct.category);
  }
  for (const m of result.matchedAllergens) {
    const text = `${m.allergen} ${m.ingredientSource}`.toLowerCase();
    if (text.includes('لاكتوز') || text.includes('حليب') || text.includes('milk')) {
      detectedCategoryHints.add('lactose');
    }
    if (text.includes('جلوتين') || text.includes('قمح') || text.includes('wheat')) {
      detectedCategoryHints.add('gluten');
    }
    if (text.includes('مكسرات') || text.includes('nut') || text.includes('peanut')) {
      detectedCategoryHints.add('nuts');
    }
    if (text.includes('بحري') || text.includes('سمك') || text.includes('fish')) {
      detectedCategoryHints.add('seafood');
    }
    if (text.includes('صويا') || text.includes('soy')) {
      detectedCategoryHints.add('soy');
    }
    if (text.includes('بيض') || text.includes('egg')) {
      detectedCategoryHints.add('eggs');
    }
    if (text.includes('بشرة') || text.includes('عطر') || text.includes('skin') || text.includes('parfum')) {
      detectedCategoryHints.add('skin_allergies');
    }
  }

  const userAllergies = profile.allergies;

  const candidates = PRODUCTS_CATALOG.filter((p) => {
    if (matchedCatalogProduct && p.id === matchedCatalogProduct.id) return false;
    if (cleanBarcode && p.barcode.replace(/\D/g, '') === cleanBarcode) return false;
    if (p.name.toLowerCase() === result.productName.toLowerCase()) return false;

    if (userAllergies.length === 0) {
      return p.contains.length === 0 && !(p.mayContain && p.mayContain.length > 0);
    }

    return userAllergies.every(
      (a) =>
        !p.contains.includes(a) &&
        !(p.mayContain || []).includes(a) &&
        p.freeFrom.includes(a)
    );
  });

  const scored = candidates.map((p) => {
    let score = 0;
    if (p.category !== 'all' && detectedCategoryHints.has(p.category)) score += 10;
    if (p.category !== 'all' && userAllergies.includes(p.category)) score += 6;
    if (p.isEgyptian) score += 2;
    if (p.freeFrom.length >= 4) score += 1;
    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((item) => item.product);
}

export function ScannerView({
  activeProfile,
  profiles,
  healthPoints = 0,
  initialProductToScan,
  onClearInitialProduct,
  initialBarcodeToScan,
  onClearInitialBarcode,
  onPointsEarned,
  onAddToCart,
  scanHistory = [],
  onRecordScanHistory,
  onClearScanHistory,
}: ScannerViewProps) {
  const { language, t } = useI18n();
  const isAr = language === 'ar';
  const [mode, setMode] = useState<ScanMode>('ocr');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [reportTarget, setReportTarget] = useState<{ itemName: string; barcode?: string } | null>(
    null
  );
  const [copiedHistory, setCopiedHistory] = useState(false);
  const [domainFilter, setDomainFilter] = useState<'all' | 'food' | 'cosmetics'>('all');
  const [rapidScanMode, setRapidScanMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('hm_rapid_scan_mode') === '1';
    } catch {
      return false;
    }
  });
  const [cameraPaused, setCameraPaused] = useState(false);
  const [barcodeDetectorSupported, setBarcodeDetectorSupported] = useState<boolean | null>(null);
  const [rapidCooldownFlash, setRapidCooldownFlash] = useState(false);
  const [rapidToast, setRapidToast] = useState<{
    barcode: string;
    productName: string;
    alertLevel: ScanResult['alertLevel'] | 'scanning';
  } | null>(null);
  const [rapidSessionScans, setRapidSessionScans] = useState<
    Array<{
      id: string;
      barcode: string;
      productName: string;
      alertLevel: ScanResult['alertLevel'];
      result: ScanResult;
      scannedTime: string;
    }>
  >([]);
  const [localDemoOnly, setLocalDemoOnly] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('hm_app_mode') === 'demo';
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleCopyScanHistory = async () => {
    if (scanHistory.length === 0) return;
    playHapticFeedback('success');
    const lines = [
      `ملخص آخر فحوصات HEALTH MATCH — ملف: ${activeProfile.name}`,
      `عدد الفحوصات: ${Math.min(scanHistory.length, 10)}`,
      '────────────────────',
      ...scanHistory.slice(0, 10).map((entry, idx) => {
        const status =
          entry.result.alertLevel === 'red'
            ? '⚠️ خطر للحساسية'
            : entry.result.alertLevel === 'orange'
              ? '⚡ آثار محتملة / احترازي'
              : '✅ آمن ومطابق';
        return `${idx + 1}. ${entry.result.productName} (${entry.result.brand}) — ${status}`;
      }),
    ];
    const summaryText = lines.join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summaryText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      // Ignore clipboard errors on restricted contexts
    }
    setCopiedHistory(true);
    window.setTimeout(() => setCopiedHistory(false), 2200);
  };

  const handleDemoScan = (kind: 'safe' | 'warning' | 'ramadan') => {
    playHapticFeedback('tap');
    setError(null);
    stopCamera();

    if (kind === 'ramadan') {
      const basket = DEFAULT_SEASONAL_OFFERS.find((o) => o.id === 'ram-healthy-basket');
      if (!basket) return;
      const items = basket.bundle_items || [];
      const basketResult: ScanResult = {
        productName: basket.title,
        brand: 'HEALTH MATCH · عروض رمضان الصحية',
        alertLevel: 'safe',
        alertHeadline: `آمن 100% لملف ${activeProfile.name} — كرتونة رمضان الصحية (${basket.discounted_price} ج.م بدلاً من ${basket.original_price} ج.م)`,
        detectedIngredients: items,
        matchedAllergens: [],
        benefits: [
          'خالية تماماً من الجلوتين واللاكتوز والمكسرات والصويا والبيض والسكر المضاف',
          'مناسبة لمرضى السكري ومعتمدة ضمن باقات رمضان الصحية (خصم 28%)',
          `متوفرة في: ${(basket.available_branches || ['جميع الفروع']).join('، ')}`,
        ],
        summary: `${basket.description} السعر بعد الخصم: ${basket.discounted_price} ج.م (توفير ${basket.original_price - basket.discounted_price} ج.م).`,
      };
      setLoading(false);
      setResult(basketResult);
      setBarcodeInput('6229990002027');
      playHapticFeedback('success');
      if (onRecordScanHistory) {
        onRecordScanHistory({
          id: `demo-ramadan-${Date.now()}`,
          scannedAt: new Date().toISOString(),
          mode: 'barcode',
          barcode: '6229990002027',
          profileId: activeProfile.id,
          profileName: activeProfile.name,
          allergiesSnapshot: activeProfile.allergies || [],
          result: basketResult,
          synced: true,
        });
      }
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const userAllergies = activeProfile.allergies || [];
    if (kind === 'safe') {
      const safeProd =
        PRODUCTS_CATALOG.find((p) =>
          userAllergies.every((a) => !p.contains.includes(a) && !(p.mayContain || []).includes(a))
        ) || PRODUCTS_CATALOG[0];
      if (!safeProd) return;
      setBarcodeInput(safeProd.barcode);
      void runScan({
        mode: 'barcode',
        barcode: safeProd.barcode,
        productHint: {
          name: safeProd.name,
          brand: safeProd.brandName,
          ingredients: safeProd.ingredients,
        },
      });
      return;
    }

    const riskyProd =
      PRODUCTS_CATALOG.find((p) =>
        userAllergies.length > 0
          ? p.contains.some((a) => userAllergies.includes(a))
          : p.contains.length > 0
      ) || PRODUCTS_CATALOG.find((p) => p.barcode === '5000159461122') || PRODUCTS_CATALOG[0];
    if (!riskyProd) return;
    setBarcodeInput(riskyProd.barcode);
    void runScan({
      mode: 'barcode',
      barcode: riskyProd.barcode,
      productHint: {
        name: riskyProd.name,
        brand: riskyProd.brandName,
        ingredients: riskyProd.ingredients,
      },
    });
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeLoopRef = useRef<number | null>(null);
  const rapidScanModeRef = useRef<boolean>(rapidScanMode);
  const cameraPausedRef = useRef<boolean>(false);
  const rapidScanInFlightRef = useRef<boolean>(false);
  const lastRapidCodeRef = useRef<{ code: string; at: number } | null>(null);
  const rapidToastTimerRef = useRef<number | null>(null);
  const rapidFlashTimerRef = useRef<number | null>(null);

  const resultSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    rapidScanModeRef.current = rapidScanMode;
    try {
      window.localStorage.setItem('hm_rapid_scan_mode', rapidScanMode ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [rapidScanMode]);

  useEffect(() => {
    cameraPausedRef.current = cameraPaused;
  }, [cameraPaused]);

  const stopCamera = () => {
    if (barcodeLoopRef.current) {
      window.clearInterval(barcodeLoopRef.current);
      barcodeLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraPaused(false);
    rapidScanInFlightRef.current = false;
  };

  useEffect(() => {
    return () => {
      stopCamera();
      if (rapidToastTimerRef.current) window.clearTimeout(rapidToastTimerRef.current);
      if (rapidFlashTimerRef.current) window.clearTimeout(rapidFlashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    void videoEl.play().catch(() => {
      // Autoplay will be handled cleanly by muted + playsInline attributes
    });
  }, [cameraActive]);

  const compressImageDataUrl = (dataUrl: string, maxDim = 1400): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const handleEmergencyBarcodeLookup = (code: string): boolean => {
    const decoded = findEmergencyProfileByCode(
      code,
      profiles && profiles.length > 0 ? profiles : [activeProfile]
    );
    if (!decoded) return false;

    const allergenNames = decoded.allergies.map(formatAllergyLabel);
    const hasAllergies = decoded.allergies.length > 0;
    const ownerName = decoded.profile ? decoded.profile.name : 'بطاقة طوارئ طبية';

    setError(null);
    setLoading(false);
    setResult({
      productName: decoded.profile
        ? `بطاقة طوارئ الحساسية: ${decoded.profile.name}`
        : 'بطاقة طوارئ طبية للحساسية (EAN-13)',
      brand: `HEALTH MATCH · Emergency Barcode ${decoded.ean13}`,
      alertLevel: hasAllergies ? 'red' : 'safe',
      alertHeadline: hasAllergies
        ? `تنبيه طوارئ حرج — مسببات الحساسية المؤكدة لـ ${ownerName}: ${allergenNames.join('، ')}`
        : `ملف ${ownerName} سليم — لا توجد حساسيات مسجلة في هذا الباركود الطبي`,
      detectedIngredients: allergenNames,
      matchedAllergens: decoded.allergies.map((key) => ({
        allergen: formatAllergyLabel(key),
        severity: 'red' as const,
        ingredientSource: 'الباركود الطبي لبطاقة الطوارئ',
        explanation:
          'مسبب حساسية مؤكد مسجل في بطاقة الطوارئ. يجب التجنب التام ومنع التلوث المتبادل.',
      })),
      benefits: [
        'قراءة فورية ومعتمدة لملف الحساسية من باركود الطوارئ (EAN-13)',
        'تساعد المسعفين والصيدليات والمطاعم على تجنب أي مكونات خطرة فوراً',
        'في الحالات الحرجة: الإسعاف المصري 123 · الخط الساخن 15260',
      ],
      summary: decoded.profile
        ? `العضو: ${decoded.profile.name} (${decoded.profile.age} سنة · ${decoded.profile.gender}). ${
            decoded.profile.emergencyNote ||
            'يرجى الالتزام التام ببروتوكول الطوارئ وعدم تقديم أي أغذية تحتوي على المسببات المذكورة.'
          }`
        : `تم فك تشفير باركود الطوارئ الطبية (${decoded.ean13}) بنجاح وعرض الحساسيات المسجلة.`,
    });
    playHapticFeedback(hasAllergies ? 'alert' : 'success');
    return true;
  };

  const handleLoyaltyBarcodeLookup = (code: string): boolean => {
    const decoded = findLoyaltyProfileByCode(
      code,
      profiles && profiles.length > 0 ? profiles : [activeProfile]
    );
    if (!decoded) return false;

    const owner = decoded.profile || activeProfile;
    const totalPoints = healthPoints;
    const unlockedRewards = LOYALTY_REWARDS.filter((r) => totalPoints >= r.pointsCost);
    const nextReward = LOYALTY_REWARDS.find((r) => totalPoints < r.pointsCost);

    setError(null);
    setLoading(false);
    setResult({
      productName: `كرت نقاط صحتي: ${owner.name}`,
      brand: `HEALTH MATCH · كود العضوية ${decoded.loyaltyId} (${decoded.ean13})`,
      alertLevel: 'safe',
      alertHeadline: `كرت نقاط صحتي مفعّل وصالح · الرصيد الحالي: ${totalPoints} نقطة`,
      detectedIngredients: [
        `رقم العضوية: ${decoded.loyaltyId}`,
        `EAN-13: ${decoded.ean13}`,
        `الرصيد الحالي: ${totalPoints} نقطة`,
        `المكافآت المتاحة الآن: ${unlockedRewards.length}`,
      ],
      matchedAllergens: [],
      benefits: [
        unlockedRewards.length > 0
          ? `المكافآت المتاحة للاستبدال فوراً: ${unlockedRewards.map((r) => r.title).join(' · ')}`
          : 'تُجمع النقاط عند مسح المنتجات (+15)، الشراء من الفروع، أو طلب الدليفري 15260.',
        nextReward
          ? `متبقي ${Math.max(0, nextReward.pointsCost - totalPoints)} نقطة للوصول إلى: ${nextReward.title}`
          : 'أنت مؤهل لجميع مستويات مكافآت HEALTH MATCH الذهبية!',
        'يعمل الكرت في الكاشير أو عند الاستبدال أونلاين مع خط 15260.',
      ],
      summary: `تم التحقق من باركود كرت نقاط صحتي للعضو ${owner.name}. يبدأ الرصيد من 0 نقطة ويزيد مع مسح المنتجات أو الشراء أو طلب الدليفري.`,
      externalSource: 'نظام نقاط HEALTH MATCH المعتمد',
    });
    playHapticFeedback('success');
    return true;
  };

  const showRapidOverlayToast = (
    payload: {
      barcode: string;
      productName: string;
      alertLevel: ScanResult['alertLevel'] | 'scanning';
    },
    durationMs = 2600
  ) => {
    if (rapidToastTimerRef.current) window.clearTimeout(rapidToastTimerRef.current);
    setRapidToast(payload);
    if (durationMs > 0) {
      rapidToastTimerRef.current = window.setTimeout(() => {
        setRapidToast(null);
      }, durationMs);
    }
  };

  const triggerRapidCaptureFlash = () => {
    if (rapidFlashTimerRef.current) window.clearTimeout(rapidFlashTimerRef.current);
    setRapidCooldownFlash(true);
    rapidFlashTimerRef.current = window.setTimeout(() => {
      setRapidCooldownFlash(false);
    }, 520);
  };

  const processDetectedBarcode = async (
    rawCode: string,
    options?: { fromRapidCamera?: boolean }
  ) => {
    const code = rawCode.trim();
    if (!code) return;
    setBarcodeInput(code);
    if (handleEmergencyBarcodeLookup(code)) {
      return;
    }
    if (handleLoyaltyBarcodeLookup(code)) {
      return;
    }
    const matched = PRODUCTS_CATALOG.find((p) => p.barcode === code);
    await runScan(
      {
        mode: 'barcode',
        barcode: code,
        productHint: matched
          ? {
              name: matched.name,
              brand: matched.brandName,
              ingredients: matched.ingredients,
            }
          : undefined,
      },
      { stayOnCamera: Boolean(options?.fromRapidCamera) }
    );
  };

  useEffect(() => {
    if (initialProductToScan) {
      setMode('barcode');
      setBarcodeInput(initialProductToScan.barcode);
      void runScan({
        mode: 'barcode',
        barcode: initialProductToScan.barcode,
        productHint: {
          name: initialProductToScan.name,
          brand: initialProductToScan.brandName,
          ingredients: initialProductToScan.ingredients,
        },
      });
      onClearInitialProduct();
    }
  }, [initialProductToScan]);

  useEffect(() => {
    if (initialBarcodeToScan) {
      setMode('barcode');
      processDetectedBarcode(initialBarcodeToScan);
      onClearInitialBarcode?.();
    }
  }, [initialBarcodeToScan]);

  const createSafeBarcodeDetector = async () => {
    if (!('BarcodeDetector' in window)) return null;
    try {
      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector: {
            new (opts?: { formats: string[] }): {
              detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
            };
            getSupportedFormats?: () => Promise<string[]>;
          };
        }
      ).BarcodeDetector;
      const desiredFormats = [
        'ean_13',
        'ean_8',
        'upc_a',
        'upc_e',
        'code_128',
        'code_39',
        'qr_code',
      ];
      let formats = desiredFormats;
      if (typeof DetectorCtor.getSupportedFormats === 'function') {
        const supported = await DetectorCtor.getSupportedFormats();
        const filtered = desiredFormats.filter((f) => supported.includes(f));
        if (filtered.length > 0) formats = filtered;
      }
      return new DetectorCtor({ formats });
    } catch {
      try {
        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector: new () => {
              detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;
        return new DetectorCtor();
      } catch {
        return null;
      }
    }
  };

  const tryDetectBarcodeFromSource = async (
    source: HTMLCanvasElement | ImageBitmap
  ): Promise<string | null> => {
    const detector = await createSafeBarcodeDetector();
    if (!detector) return null;
    try {
      const codes = await detector.detect(source);
      return codes[0]?.rawValue?.trim() || null;
    } catch {
      return null;
    }
  };

  const startCamera = async (overrideMode?: ScanMode, forceRapid?: boolean) => {
    const targetMode = overrideMode || mode;
    if (overrideMode) {
      setMode(overrideMode);
    }
    if (typeof forceRapid === 'boolean') {
      setRapidScanMode(forceRapid);
      rapidScanModeRef.current = forceRapid;
    }
    playHapticFeedback('tap');
    setCameraError(null);
    setCameraPaused(false);
    cameraPausedRef.current = false;
    lastRapidCodeRef.current = null;
    rapidScanInFlightRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'المتصفح الحالي لا يسمح بالوصول المباشر للكاميرا. اضغط على «تصوير المكونات بالكاميرا» أو «رفع صورة من الجهاز» لالتقاط صورة المكونات.'
      );
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraActive(true);

      if (targetMode === 'barcode') {
        const detector = await createSafeBarcodeDetector();
        setBarcodeDetectorSupported(Boolean(detector));
        if (detector) {
          barcodeLoopRef.current = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            if (cameraPausedRef.current || rapidScanInFlightRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                const code = codes[0].rawValue.trim();
                if (!code) return;

                if (rapidScanModeRef.current) {
                  const now = Date.now();
                  const prev = lastRapidCodeRef.current;
                  if (prev && prev.code === code && now - prev.at < 2500) {
                    return;
                  }
                  lastRapidCodeRef.current = { code, at: now };
                  rapidScanInFlightRef.current = true;
                  triggerRapidCaptureFlash();
                  playHapticFeedback('tap');
                  showRapidOverlayToast(
                    {
                      barcode: code,
                      productName: isAr ? 'جاري فحص المنتج...' : 'Scanning product...',
                      alertLevel: 'scanning',
                    },
                    0
                  );
                  try {
                    await processDetectedBarcode(code, { fromRapidCamera: true });
                  } finally {
                    rapidScanInFlightRef.current = false;
                  }
                } else {
                  stopCamera();
                  await processDetectedBarcode(code);
                }
              }
            } catch {
              // Continue polling
            }
          }, 280);
        }
      } else {
        setBarcodeDetectorSupported(null);
      }
    } catch {
      setCameraError(
        'تعذر فتح الكاميرا (تأكد من منح إذن الكاميرا للمتصفح أو HTTPS). يمكنك أيضاً استخدام زر «تصوير المكونات بالكاميرا» أو إدخال الباركود يدوياً.'
      );
      setCameraActive(false);
    }
  };

  const capturePhotoFromCamera = async () => {
    if (!videoRef.current) return;
    playHapticFeedback('tap');
    const video = videoRef.current;
    const rawW = video.videoWidth || 1280;
    const rawH = video.videoHeight || 720;
    const scale = Math.min(1, 1400 / Math.max(rawW, rawH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(rawW * scale));
    canvas.height = Math.max(1, Math.round(rawH * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    const keepStreamOpen = mode === 'barcode' && rapidScanModeRef.current;

    if (!keepStreamOpen) {
      setPreviewImage(dataUrl);
      stopCamera();
    } else {
      triggerRapidCaptureFlash();
    }

    if (mode === 'barcode') {
      const detected = await tryDetectBarcodeFromSource(canvas);
      if (detected) {
        await processDetectedBarcode(detected, { fromRapidCamera: keepStreamOpen });
        return;
      }
    }

    await runScan(
      {
        mode,
        imageBase64: dataUrl,
        mimeType: 'image/jpeg',
      },
      { stayOnCamera: keepStreamOpen }
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    playHapticFeedback('tap');
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = String(reader.result || '');
      const compressedUrl = await compressImageDataUrl(rawDataUrl);
      setPreviewImage(compressedUrl);

      if (mode === 'barcode' && 'createImageBitmap' in window) {
        try {
          const bitmap = await createImageBitmap(file);
          const detected = await tryDetectBarcodeFromSource(bitmap);
          bitmap.close();
          if (detected) {
            processDetectedBarcode(detected);
            return;
          }
        } catch {
          // Fallback to server-side vision reading
        }
      }

      await runScan({
        mode,
        imageBase64: compressedUrl,
        mimeType: 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
  };

  const finalizeScanResult = (
    normalized: ScanResult,
    scanMode: 'barcode' | 'ocr' | 'text',
    barcodeValue?: string,
    offlineGenerated?: boolean,
    options?: { stayOnCamera?: boolean }
  ) => {
    setResult(normalized);
    playHapticFeedback(normalized.alertLevel === 'safe' ? 'success' : 'alert');
    onPointsEarned(15, `فحص منتج: ${normalized.productName}`);

    onRecordScanHistory?.({
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scannedAt: new Date().toISOString(),
      mode: scanMode,
      barcode: barcodeValue,
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      allergiesSnapshot: [...activeProfile.allergies],
      result: normalized,
      synced: false,
      offlineGenerated,
    });

    logActivityEvent({
      actionType: scanMode === 'ocr' ? 'ocr_scan' : 'product_scan',
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      productName: normalized.productName,
      alertLevel: normalized.alertLevel,
      details: `${normalized.alertHeadline}${offlineGenerated ? ' (أوفلاين)' : ''}`,
    });

    if (options?.stayOnCamera) {
      const entryId = `rapid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const timeStr = new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setRapidSessionScans((prev) =>
        [
          {
            id: entryId,
            barcode: barcodeValue || '',
            productName: normalized.productName,
            alertLevel: normalized.alertLevel,
            result: normalized,
            scannedTime: timeStr,
          },
          ...prev,
        ].slice(0, 25)
      );
      showRapidOverlayToast(
        {
          barcode: barcodeValue || '',
          productName: normalized.productName,
          alertLevel: normalized.alertLevel,
        },
        2600
      );
      return;
    }

    window.setTimeout(() => {
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
  };

  const handleOcrDirectCameraUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    playHapticFeedback('tap');
    setMode('ocr');
    stopCamera();
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = String(reader.result || '');
      const compressedUrl = await compressImageDataUrl(rawDataUrl);
      setPreviewImage(compressedUrl);
      await runScan({
        mode: 'ocr',
        imageBase64: compressedUrl,
        mimeType: 'image/jpeg',
      });
    };
    reader.readAsDataURL(file);
  };

  const runScan = async (
    payload: {
      mode: ScanMode | 'text';
      imageBase64?: string;
      mimeType?: string;
      ingredientsText?: string;
      barcode?: string;
      productHint?: {
        name: string;
        brand: string;
        ingredients: string[];
      };
    },
    options?: { stayOnCamera?: boolean }
  ) => {
    setLoading(true);
    setError(null);

    const canRunOfflineLocally =
      !payload.imageBase64 ||
      Boolean(payload.ingredientsText || payload.productHint || payload.barcode);

    if (localDemoOnly || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      if (canRunOfflineLocally) {
        if (payload.barcode && !payload.productHint) {
          const offlineKnown = await scanAnyProduct(payload.barcode, activeProfile, {
            forceLocalMode: true,
          });
          if (offlineKnown) {
            finalizeScanResult(offlineKnown, payload.mode, payload.barcode, true, options);
            setLoading(false);
            return;
          }
        }
        const offlineResult = runLocalOfflineScan({
          barcode: payload.barcode,
          ingredientsText: payload.ingredientsText,
          productHint: payload.productHint,
          profile: activeProfile,
        });
        finalizeScanResult(offlineResult, payload.mode, payload.barcode, true, options);
        setLoading(false);
        return;
      }
      setLoading(false);
      playHapticFeedback('alert');
      setError(
        localDemoOnly
          ? 'وضع العرض المحلي مفعّل — اختر أحد أزرار الاختبار السريعة أو أدخل الباركود للتحليل الفوري بدون إنترنت.'
          : 'أنت في وضع عدم الاتصال الآن — يمكنك فحص الباركود أو لصق نص المكونات للتحليل الفوري محلياً بدون إنترنت.'
      );
      return;
    }

    try {
      // Unified barcode lookup priority: Supabase (products) -> Open Food Facts v2 -> local catalog
      if (payload.barcode && !payload.productHint && !payload.imageBase64) {
        const unifiedResult = await scanAnyProduct(payload.barcode, activeProfile, {
          forceLocalMode: localDemoOnly,
        });
        if (unifiedResult) {
          finalizeScanResult(unifiedResult, payload.mode, payload.barcode, false, options);
          setLoading(false);
          return;
        }
      }

      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          profile: {
            name: activeProfile.name,
            age: activeProfile.age,
            gender: activeProfile.gender,
            allergies: activeProfile.allergies,
          },
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        throw new Error('استجابة غير متوقعة من الخادم. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error ? data.error : 'تعذر تحليل ملصق المنتج.'
        );
      }
      const normalized: ScanResult = {
        productName: (typeof data.productName === 'string' && data.productName) || 'المنتج المفحوص',
        brand: (typeof data.brand === 'string' && data.brand) || 'تحليل الملصق',
        alertLevel:
          data.alertLevel === 'red' || data.alertLevel === 'orange' ? data.alertLevel : 'safe',
        alertHeadline:
          (typeof data.alertHeadline === 'string' && data.alertHeadline) || 'اكتمل فحص المكونات',
        detectedIngredients: Array.isArray(data.detectedIngredients)
          ? (data.detectedIngredients as string[])
          : [],
        matchedAllergens: Array.isArray(data.matchedAllergens)
          ? (data.matchedAllergens as ScanResult['matchedAllergens'])
          : [],
        benefits: Array.isArray(data.benefits) ? (data.benefits as string[]) : [],
        summary: typeof data.summary === 'string' ? data.summary : '',
        externalImageUrl: typeof data.externalImageUrl === 'string' ? data.externalImageUrl : undefined,
        externalSource: typeof data.externalSource === 'string' ? data.externalSource : undefined,
      };
      finalizeScanResult(normalized, payload.mode, payload.barcode, false, options);
    } catch (err) {
      if (canRunOfflineLocally) {
        const offlineResult = runLocalOfflineScan({
          barcode: payload.barcode,
          ingredientsText: payload.ingredientsText,
          productHint: payload.productHint,
          profile: activeProfile,
        });
        finalizeScanResult(offlineResult, payload.mode, payload.barcode, true, options);
      } else {
        playHapticFeedback('alert');
        setError(err instanceof Error ? err.message : 'تعذر فحص المنتج في الوقت الحالي.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    playHapticFeedback('tap');
    processDetectedBarcode(code);
  };

  const handleIngredientTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = ingredientsText.trim();
    if (!text) return;
    playHapticFeedback('tap');
    void runScan({
      mode: 'text',
      ingredientsText: text,
    });
  };

  const matchedCatalogProduct = result
    ? PRODUCTS_CATALOG.find(
        (p) =>
          p.barcode === barcodeInput.trim() ||
          p.name.toLowerCase() === result.productName.toLowerCase()
      )
    : undefined;

  const safeAlternatives = useMemo(
    () =>
      getSafeAlternativeProducts(
        activeProfile,
        result,
        matchedCatalogProduct,
        barcodeInput
      ),
    [activeProfile, result, matchedCatalogProduct, barcodeInput]
  );

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-sky-200/70 dark:border-slate-700/60 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
            {t.scanner.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.home.showingSafeFor}{' '}
            <span className="font-bold text-[#0f2f4f] dark:text-slate-300">{activeProfile.name}</span>{' '}
            {activeProfile.allergies.length > 0
              ? `(${activeProfile.allergies
                  .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                  .join(' · ')})`
              : ''}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-2xl bg-gradient-to-l from-[#e0f2fe] to-[#d1fae5] dark:from-[#0C2B36] dark:to-[#0B2E2B] border border-sky-200/80 dark:border-slate-600/60 p-1.5 self-start hm-shadow-card">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              stopCamera();
              setMode('ocr');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              mode === 'ocr'
                ? 'text-[#0891b2] dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0f2f4f] dark:hover:text-white'
            }`}
          >
            {mode === 'ocr' && (
              <motion.span
                layoutId="scanner-mode-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#0f2f4f] shadow-sm"
              />
            )}
            <Camera className="w-4 h-4 relative z-10" />
            <span className="relative z-10">{t.scanner.cameraTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              stopCamera();
              setMode('barcode');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              mode === 'barcode'
                ? 'text-[#0891b2] dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0f2f4f] dark:hover:text-white'
            }`}
          >
            {mode === 'barcode' && (
              <motion.span
                layoutId="scanner-mode-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#0f2f4f] shadow-sm"
              />
            )}
            <Barcode className="w-4 h-4 relative z-10" />
            <span className="relative z-10">{t.scanner.barcodeTab}</span>
          </button>
        </div>
      </div>

      {/* Prominent Medical Advisory & Packaging Check Banner */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-gradient-to-l from-amber-50 via-[#FFFBF0] to-white dark:from-amber-950/35 dark:via-[#101b33] dark:to-[#101b33] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold text-amber-950 dark:text-amber-100">
        <div className="flex items-start sm:items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#0891b2] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · أي منتج مكتوب عليه «خالي من...» لازم تتأكدي من العبوة بنفسك قبل الاستخدام.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#0f2f4f] dark:text-slate-300 whitespace-nowrap shrink-0">
          آخر تحديث: {PRODUCT_DATA_LAST_UPDATED}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input / Camera Surface */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-3xl border border-sky-200/80 dark:border-slate-700/60 bg-white dark:bg-[#101b33] p-6 space-y-5 hm-shadow-card">
            {cameraActive ? (
              <div className="space-y-4">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#0c4a6e]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-full w-full object-cover transition-opacity duration-200 ${
                      cameraPaused ? 'opacity-50' : 'opacity-100'
                    }`}
                  />

                  {/* Active Mode Top Overlay Pill */}
                  <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between gap-2 z-10">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-md shadow-sm ${
                        mode === 'barcode' && rapidScanMode
                          ? 'bg-amber-400/95 text-[#0f172a]'
                          : 'bg-[#0f2f4f]/80 text-white'
                      }`}
                    >
                      {mode === 'barcode' && rapidScanMode ? (
                        <>
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {cameraPaused
                              ? isAr
                                ? 'مسح سريع (متوقف مؤقتاً)'
                                : 'Rapid Scan (Paused)'
                              : isAr
                                ? 'وضع المسح السريع المتواصل'
                                : 'Rapid Continuous Mode'}
                          </span>
                        </>
                      ) : (
                        <span>
                          {mode === 'barcode'
                            ? isAr
                              ? 'مسح باركود منفرد'
                              : 'Single Barcode Scan'
                            : isAr
                              ? 'تصوير المكونات'
                              : 'Ingredients Camera'}
                        </span>
                      )}
                    </span>
                    {mode === 'barcode' && rapidSessionScans.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#0f2f4f]/85 text-white px-2.5 py-1 text-[11px] font-bold font-mono tabular-nums backdrop-blur-md">
                        {isAr ? 'مفحوص:' : 'Scanned:'} {rapidSessionScans.length}
                      </span>
                    )}
                  </div>

                  {/* Viewfinder Frame */}
                  <div
                    className={`pointer-events-none absolute inset-6 border-2 rounded-xl overflow-hidden transition-colors duration-200 ${
                      rapidCooldownFlash
                        ? 'border-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.9)]'
                        : cameraPaused
                          ? 'border-amber-300/70'
                          : mode === 'barcode' && rapidScanMode
                            ? 'border-amber-300/90'
                            : 'border-[#0d9488]/90'
                    }`}
                  >
                    {!cameraPaused && (
                      <div
                        className={`hm-scan-line h-1 w-full bg-gradient-to-r from-transparent ${
                          rapidCooldownFlash
                            ? 'via-emerald-300 shadow-[0_0_18px_rgba(52,211,153,1)]'
                            : mode === 'barcode' && rapidScanMode
                              ? 'via-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]'
                              : 'via-[#0d9488] shadow-[0_0_16px_rgba(13,148,136,0.9)]'
                        } to-transparent`}
                      />
                    )}
                  </div>

                  {/* Live Rapid Scan Feedback Overlay */}
                  <AnimatePresence>
                    {rapidToast && (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        className="pointer-events-none absolute bottom-3 inset-x-3 z-20"
                      >
                        <div
                          className={`rounded-xl px-3.5 py-2.5 text-xs font-extrabold shadow-lg backdrop-blur-md flex items-center justify-between gap-2 border ${
                            rapidToast.alertLevel === 'scanning'
                              ? 'bg-[#0f2f4f]/92 text-white border-cyan-300/60'
                              : rapidToast.alertLevel === 'red'
                                ? 'bg-rose-600/95 text-white border-rose-200/70'
                                : rapidToast.alertLevel === 'orange'
                                  ? 'bg-amber-500/95 text-[#0f172a] border-amber-200/80'
                                  : 'bg-emerald-600/95 text-white border-emerald-200/70'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            {rapidToast.alertLevel === 'scanning' ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            ) : rapidToast.alertLevel === 'red' ? (
                              <ShieldAlert className="w-4 h-4 shrink-0" />
                            ) : rapidToast.alertLevel === 'orange' ? (
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                            )}
                            <span className="truncate">{rapidToast.productName}</span>
                          </span>
                          <span className="shrink-0 text-[10px] font-bold opacity-90">
                            {rapidToast.alertLevel === 'scanning'
                              ? isAr
                                ? 'جاري الفحص'
                                : 'Checking'
                              : rapidToast.alertLevel === 'red'
                                ? isAr
                                  ? 'خطر للحساسية'
                                  : 'Danger'
                                : rapidToast.alertLevel === 'orange'
                                  ? isAr
                                    ? 'تحذير'
                                    : 'Warning'
                                  : isAr
                                    ? 'آمن'
                                    : 'Safe'}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Live barcode mode controls (switchable without reloading camera) */}
                {mode === 'barcode' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 dark:border-slate-700 bg-[#f0fdfa] dark:bg-[#15223e] px-3.5 py-2.5">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100">
                        <input
                          type="checkbox"
                          checked={rapidScanMode}
                          onChange={(e) => {
                            playHapticFeedback('tap');
                            setRapidScanMode(e.target.checked);
                          }}
                          className="h-4 w-4 accent-[#0891b2] rounded"
                        />
                        <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>
                          {isAr
                            ? 'المسح السريع المتواصل (بدون إغلاق الكاميرا)'
                            : 'Rapid Continuous Scan (keep camera open)'}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          setCameraPaused((p) => !p);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] px-3 py-1.5 text-[11px] font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] transition-colors"
                      >
                        {cameraPaused ? (
                          <>
                            <Play className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{isAr ? 'استئناف' : 'Resume'}</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3.5 h-3.5 text-amber-600" />
                            <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {barcodeDetectorSupported === false && (
                      <p className="rounded-xl border border-amber-200 dark:border-amber-600/50 bg-amber-50/90 dark:bg-amber-950/35 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        {isAr
                          ? 'متصفحك لا يدعم القراءة التلقائية المباشرة للباركود — اضغط «التقاط وفحص التالي» وسيظل البث مفتوحاً لفحص المنتجات تباعاً.'
                          : 'Live auto-detect is unavailable in this browser — tap "Capture & Scan Next" and the camera will stay open for rapid scanning.'}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={capturePhotoFromCamera}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(8,145,178,0.48)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    <ScanLine className="w-4 h-4" />
                    <span>
                      {mode === 'ocr'
                        ? 'التقاط الصورة وتحليل المكونات'
                        : rapidScanMode
                          ? isAr
                            ? 'التقاط وفحص التالي'
                            : 'Capture & Scan Next'
                          : 'التقاط صورة الباركود وفحصه'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      stopCamera();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-slate-600 px-4 py-2.5 text-sm font-semibold text-[#0f2f4f] dark:text-slate-100 hover:bg-[#ecfeff] dark:hover:bg-slate-800 active:scale-[0.97] min-h-[44px]"
                  >
                    <X className="w-4 h-4" />
                    <span>إغلاق الكاميرا</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {previewImage ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#f0fdfa] to-[#ecfeff]">
                    <img
                      src={previewImage}
                      alt={mode === 'ocr' ? 'صورة ملصق المكونات' : 'صورة الباركود'}
                      className="h-full w-full object-contain"
                    />
                    {loading && (
                      <div className="pointer-events-none absolute inset-4 rounded-xl overflow-hidden border border-[#0d9488]/60">
                        <div className="hm-scan-line h-1 w-full bg-gradient-to-r from-transparent via-[#0d9488] to-transparent shadow-[0_0_16px_rgba(13,148,136,0.9)]" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewImage(null)}
                      aria-label="حذف الصورة"
                      className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f2f4f]/90 text-white hover:bg-[#0f2f4f] active:scale-[0.95]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-sky-300 dark:border-sky-600/70 bg-gradient-to-br from-[#dbeafe] via-[#f0fdfa] to-[#DCFCE7] dark:from-[#172747] dark:via-[#111e38] dark:to-[#12223d] p-8 text-center space-y-3">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/90 dark:bg-[#163a5f] hm-shadow-card hm-float-slow">
                      {mode === 'ocr' ? (
                        <Camera className="w-8 h-8 text-[#0891b2]" />
                      ) : (
                        <Barcode className="w-8 h-8 text-[#0891b2]" />
                      )}
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
                      {mode === 'ocr' ? t.scanner.cameraTab : t.scanner.barcodeTab}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                      {t.scanner.subtitle}
                    </p>
                  </div>
                )}

                {cameraError && (
                  <p className="rounded-xl border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
                    {cameraError}
                  </p>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(8,145,178,0.48)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t.scanner.startCamera}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void startCamera('barcode', true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-amber-500 to-[#0d9488] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    <span>
                      {isAr ? 'مسح سريع متواصل للباركود' : 'Rapid Barcode Mode'}
                    </span>
                  </button>

                  <label className="inline-flex items-center gap-2 rounded-xl border border-sky-200 dark:border-slate-600/70 bg-gradient-to-l from-[#ecfeff] to-white dark:from-[#18294a] dark:to-[#101b33] px-5 py-2.5 text-sm font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] active:scale-[0.97] cursor-pointer transition-all min-h-[44px]">
                    <Camera className="w-4 h-4 text-[#0891b2]" />
                    <span>{t.scanner.captureAnalyze}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleOcrDirectCameraUpload}
                      className="sr-only"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#101b33] px-4 py-2.5 text-sm font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] active:scale-[0.97] cursor-pointer transition-all min-h-[44px]">
                    <Upload className="w-4 h-4 text-[#0891b2]" />
                    <span>{t.scanner.uploadImage}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Continuous Rapid Scan Session Tray */}
            {rapidSessionScans.length > 0 && (
              <div className="rounded-2xl border border-amber-200/90 dark:border-amber-600/45 bg-gradient-to-l from-amber-50/70 via-white to-[#f0fdfa] dark:from-amber-950/25 dark:via-[#101b33] dark:to-[#0f243a] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100">
                    <Zap className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>
                      {isAr
                        ? `سلة المسح السريع (${rapidSessionScans.length})`
                        : `Rapid Scan Session (${rapidSessionScans.length})`}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {isAr ? 'آمن' : 'Safe'}:{' '}
                      {rapidSessionScans.filter((s) => s.alertLevel === 'safe').length}
                    </span>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {isAr ? 'تحذير' : 'Warn'}:{' '}
                      {rapidSessionScans.filter((s) => s.alertLevel === 'orange').length}
                    </span>
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                      {isAr ? 'خطر' : 'Danger'}:{' '}
                      {rapidSessionScans.filter((s) => s.alertLevel === 'red').length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setRapidSessionScans([]);
                      lastRapidCodeRef.current = null;
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'مسح الجلسة' : 'Clear'}</span>
                  </button>
                </div>

                <div className="max-h-44 overflow-y-auto space-y-1.5 pe-1">
                  {rapidSessionScans.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setResult(entry.result);
                        setBarcodeInput(entry.barcode);
                        resultSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                        });
                      }}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-sky-100 dark:border-slate-700/70 bg-white/95 dark:bg-[#0b1326] px-3 py-2 text-start text-xs hover:border-[#0891b2] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            entry.alertLevel === 'red'
                              ? 'bg-rose-500'
                              : entry.alertLevel === 'orange'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-[#0f2f4f] dark:text-slate-100 truncate">
                            {entry.productName}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {entry.barcode || '—'} · {entry.scannedTime}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[10px] font-extrabold ${
                          entry.alertLevel === 'red'
                            ? 'text-rose-700 dark:text-rose-300'
                            : entry.alertLevel === 'orange'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {entry.alertLevel === 'red'
                          ? isAr
                            ? 'خطر'
                            : 'Danger'
                          : entry.alertLevel === 'orange'
                            ? isAr
                              ? 'تحذير'
                              : 'Warn'
                            : isAr
                              ? 'آمن'
                              : 'Safe'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live / Local Demo Mode Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#101b33] px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <strong className="text-[#0f2f4f] dark:text-slate-100">
                  {localDemoOnly
                    ? isAr
                      ? 'الوضع: عرض محلي مضمون (Demo)'
                      : 'Mode: Local Demo'
                    : isAr
                      ? 'الوضع: مباشر (Live API)'
                      : 'Mode: Live API'}
                </strong>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    isOnline
                      ? 'text-[#15803D] dark:text-emerald-300'
                      : 'text-[#C81E3A] dark:text-rose-300'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isOnline ? 'bg-[#16A34A]' : 'bg-[#C81E3A]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {isOnline
                      ? isAr
                        ? 'متصل'
                        : 'Online'
                      : isAr
                        ? 'بدون إنترنت (يعمل من الكاش)'
                        : 'Offline (Cached)'}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setLocalDemoOnly((prev) => {
                    const next = !prev;
                    try {
                      window.localStorage.setItem('hm_app_mode', next ? 'demo' : 'live');
                    } catch {
                      // Ignore storage errors
                    }
                    return next;
                  });
                }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold text-white transition-colors min-h-[32px] ${
                  localDemoOnly
                    ? 'bg-[#B45309] hover:bg-amber-800'
                    : 'bg-[#0891b2] hover:bg-[#0e7490]'
                }`}
              >
                {localDemoOnly
                  ? isAr
                    ? 'العودة إلى الوضع المباشر'
                    : 'Switch to Live Mode'
                  : isAr
                    ? 'تبديل إلى وضع العرض المحلي'
                    : 'Switch to Local Demo'}
              </button>
            </div>

            {/* Instant Demo Mode Bar for Testing / Judges */}
            <div className="rounded-2xl border border-sky-200/80 dark:border-slate-600/60 bg-gradient-to-l from-[#ecfeff] via-white to-[#f0fdfa] dark:from-[#18294a] dark:via-[#101b33] dark:to-[#13262C] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
                  <span>تجربة فورية بمنتجات جاهزة (وضع التحكيم Demo Mode)</span>
                </p>
                <span className="text-[10px] font-bold text-slate-500 dark:text-sky-300">
                  بدون كاميرا
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleDemoScan('safe')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-500/50 dark:text-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900 transition-colors min-h-[40px]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>منتج آمن لملفك</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoScan('warning')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:border-red-500/50 dark:text-red-200 px-3 py-2 text-xs font-bold text-red-900 transition-colors min-h-[40px]"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                  <span>تحذير حساسية + بديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoScan('ramadan')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:border-amber-500/50 dark:text-amber-200 px-3 py-2 text-xs font-bold text-amber-950 transition-colors min-h-[40px]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>كرتونة رمضان الصحية</span>
                </button>
              </div>

              {/* 4 Quick-Test Committee Barcode Buttons */}
              <div className="pt-2 border-t border-sky-200/60 dark:border-slate-700/60 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isAr ? 'أزرار باركودات اختبار سريعة للّجنة:' : 'Quick test barcodes:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { code: '6223001876366', label: 'حليب المراعي (622)' },
                    { code: '6221031002120', label: 'شيبسي جبنة (622)' },
                    { code: '8000500179864', label: 'نوتيلا (عالمي)' },
                    { code: '6225003000512', label: 'شامبو (تجميل)' },
                  ].map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setMode('barcode');
                        setBarcodeInput(item.code);
                        void runScan({ mode: 'barcode', barcode: item.code });
                      }}
                      className="rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] hover:border-[#0891b2] hover:bg-[#ecfeff] dark:hover:bg-[#172747] px-2.5 py-1.5 text-[11px] font-bold text-[#0f2f4f] dark:text-slate-100 transition-colors min-h-[34px]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {mode === 'barcode' ? (
              <div className="border-t border-sky-100 dark:border-slate-700/60 pt-5 space-y-4">
                <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder={t.scanner.barcodePlaceholder}
                    className="flex-1 rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white px-4 py-2.5 text-sm font-mono tabular-nums focus:border-[#0891b2] focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-[#0f2f4f] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0c4a6e] disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    {t.scanner.searchBarcodeBtn}
                  </button>
                </form>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#0f2f4f] dark:text-slate-300">
                    باركودات سريعة: كرت النقاط + الطوارئ + منتجات عالمية خارج التطبيق
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const loyaltyInfo = computeLoyaltyBarcode(activeProfile);
                        processDetectedBarcode(loyaltyInfo.ean13);
                      }}
                      className="text-right rounded-xl border border-amber-300 bg-gradient-to-l from-amber-50 to-white px-3.5 py-2.5 hover:border-[#0891b2] transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f2f4f]">
                        <Award className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
                        <span>مسح كرت نقاط صحتي</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#0891b2] tabular-nums mt-0.5">
                        {computeLoyaltyBarcode(activeProfile).ean13} · {computeLoyaltyBarcode(activeProfile).loyaltyId}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const info = computeEmergencyBarcode(activeProfile);
                        processDetectedBarcode(info.ean13);
                      }}
                      className="text-right rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 hover:border-rose-400 hover:bg-rose-50 transition-colors"
                    >
                      <div className="text-xs font-bold text-rose-900">
                        مسح كرت الطوارئ لـ {activeProfile.name}
                      </div>
                      <div className="font-mono text-[11px] text-rose-700 tabular-nums mt-0.5">
                        {computeEmergencyBarcode(activeProfile).ean13} · {computeEmergencyBarcode(activeProfile).medicalId}
                      </div>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'الكل (غذاء + تجميل)' },
                          { id: 'food', label: 'منتجات غذائية' },
                          { id: 'cosmetics', label: 'تجميل وعناية' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setDomainFilter(tab.id);
                          }}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold border transition-colors ${
                            domainFilter === tab.id
                              ? 'bg-[#0891b2]/15 border-[#0891b2] text-[#0891b2] dark:bg-emerald-900/50 dark:text-emerald-200 dark:border-emerald-500'
                              : 'bg-white dark:bg-[#101b33] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300/80 hover:border-[#0891b2]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {KNOWN_BARCODE_FALLBACKS.filter(
                        (item) => domainFilter === 'all' || item.domain === domainFilter
                      ).map((item) => (
                        <button
                          key={item.barcode}
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setBarcodeInput(item.barcode);
                            processDetectedBarcode(item.barcode);
                          }}
                          className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors min-h-[36px] ${
                            item.domain === 'cosmetics'
                              ? 'border-amber-200 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 hover:border-amber-500'
                              : 'border-sky-200 dark:border-slate-600/70 bg-[#cffafe] dark:bg-[#18294a] text-[#0F172A] dark:text-slate-100 hover:border-[#0891b2] hover:bg-white'
                          }`}
                        >
                          {item.domain === 'cosmetics' ? '✨ ' : ''}
                          {item.brand} ({item.barcode.slice(-4)}) · {item.region}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      processDetectedBarcode('3017620422003');
                    }}
                    className="w-full text-right rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 hover:border-emerald-400 transition-colors"
                  >
                    <div className="text-xs font-bold text-emerald-900">
                      تجربة منتج عالمي خارج التطبيق (Open Food Facts): نوتيلا 3017620422003
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5">
                      جلب المكونات والصورة الحقيقية من قاعدة البيانات العالمية ومطابقتها لحساسيتك فوراً
                    </div>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      '5000159461122',
                      '6281007043528',
                      '6223000318843',
                      '6221155081014',
                    ]
                      .map((code) => PRODUCTS_CATALOG.find((p) => p.barcode === code))
                      .filter((p): p is Product => Boolean(p))
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setBarcodeInput(item.barcode);
                            void runScan({
                              mode: 'barcode',
                              barcode: item.barcode,
                              productHint: {
                                name: item.name,
                                brand: item.brandName,
                                ingredients: item.ingredients,
                              },
                            });
                          }}
                          className="text-right rounded-xl border border-sky-200/70 bg-[#f8fcff] px-3.5 py-2.5 hover:border-[#0891b2] hover:bg-[#ecfeff] transition-colors"
                        >
                          <div className="text-xs font-bold text-[#0f2f4f] truncate">
                            {item.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {item.barcode}
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleIngredientTextSubmit}
                className="border-t border-sky-100 dark:border-slate-700/60 pt-5 space-y-3"
              >
                <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-300">
                  {t.scanner.textTab}
                </label>
                <textarea
                  rows={3}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  placeholder={t.scanner.ingredientsPlaceholder}
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] px-4 py-3 text-sm text-[#0f172a] dark:text-white focus:border-[#0891b2] focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setIngredientsText(
                        'شوفان معتمد خالٍ من الجلوتين، ماء، زيت دوار الشمس، ملح بحري. قد يحتوي على آثار من المكسرات.'
                      );
                    }}
                    className="text-xs font-bold text-[#0891b2] hover:underline"
                  >
                    {isAr ? 'تجربة نص مكونات نموذجي' : 'Try Sample Ingredients'}
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !ingredientsText.trim()}
                    className="rounded-xl bg-[#0f2f4f] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0c4a6e] disabled:opacity-50 min-h-[44px]"
                  >
                    {t.scanner.analyzeTextBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Output: Benefits + Orange/Red Alerts + Safe Alternatives */}
        <div ref={resultSectionRef} className="lg:col-span-6 space-y-6">
          <div className="rounded-3xl border border-sky-200/80 dark:border-slate-700/60 bg-white dark:bg-[#101b33] p-6 space-y-6 hm-shadow-card">
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="scan-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-16 flex flex-col items-center justify-center text-center space-y-3"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e0f2fe] to-[#DCFCE7] dark:from-[#0F3C47] dark:to-[#123247]">
                    <Loader2 className="w-7 h-7 text-[#0891b2] animate-spin" />
                  </div>
                  <p className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-slate-100">
                    {t.scanner.analyzing}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.home.showingSafeFor} {activeProfile.name}
                  </p>
                </motion.div>
              ) : error ? (
                <motion.div
                  key="scan-error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl border border-red-200 dark:border-red-500/40 bg-gradient-to-l from-red-50 to-white dark:from-red-950/40 dark:to-[#101b33] p-5 space-y-2"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-red-800 dark:text-red-300">
                    <ShieldAlert className="w-5 h-5" />
                    <span>{isAr ? 'تعذر إتمام الفحص' : 'Scan Error'}</span>
                  </div>
                  <p className="text-sm text-red-700 dark:text-red-200">{error}</p>
                </motion.div>
              ) : !result ? (
                <motion.div
                  key="scan-idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-14 text-center space-y-3"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e0f7fa] to-[#ECFDF5] dark:from-[#0F3842] dark:to-[#0C342B] hm-float-slow">
                    <ScanLine className="w-7 h-7 text-[#0d9488]" />
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
                    {t.common.scanNow}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {t.scanner.subtitle}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key={`${result.productName}-${result.alertLevel}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-6"
                >
                  {result.alertLevel === 'red' ? (
                    <div className="rounded-2xl border border-red-300 bg-gradient-to-l from-red-50 to-rose-50/70 p-5 space-y-2 shadow-xs">
                      <div className="flex items-center gap-2 text-sm font-bold text-red-800">
                        <ShieldAlert className="w-5 h-5 shrink-0" />
                        <span>{t.scanner.dangerResultTitle}</span>
                      </div>
                      <p className="text-sm font-medium text-red-900">{result.alertHeadline}</p>
                    </div>
                  ) : result.alertLevel === 'orange' ? (
                    <div className="rounded-2xl border border-orange-300 bg-gradient-to-l from-orange-50 to-amber-50/70 p-5 space-y-2 shadow-xs">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0891b2]">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <span>{t.scanner.warningResultTitle}</span>
                      </div>
                      <p className="text-sm font-medium text-orange-950">{result.alertHeadline}</p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-300 bg-gradient-to-l from-emerald-50 to-sky-50/70 p-5 space-y-2 shadow-xs">
                      <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                        <ShieldCheck className="w-5 h-5 shrink-0" />
                        <span>{t.scanner.safeResultTitle}</span>
                      </div>
                      <p className="text-sm font-medium text-emerald-950">{result.alertHeadline}</p>
                    </div>
                  )}

                  {result.matchedAllergens.some((m) => isCrossContaminationWarning(m)) && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/45 dark:border-amber-500/60 px-3.5 py-2 text-xs font-extrabold text-amber-950 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>آثار محتملة / Cross-Contamination — خطر تلوث متبادل أثناء التصنيع</span>
                    </div>
                  )}

                <div className="flex items-start gap-4">
                  {(result.externalImageUrl || result.externalSvgFallbackUrl) && (
                    <div className="relative h-24 w-28 rounded-2xl bg-white border border-slate-200/90 p-2 flex items-center justify-center shrink-0 shadow-xs">
                      <img
                        src={result.externalImageUrl || result.externalSvgFallbackUrl}
                        alt={result.productName}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={(e) => {
                          const img = e.currentTarget;
                          const stage = img.dataset.fallbackStage || '0';
                          if (stage === '0' && result.externalFallbackImageUrl) {
                            img.dataset.fallbackStage = '1';
                            img.src = result.externalFallbackImageUrl;
                          } else if (stage !== '2' && result.externalSvgFallbackUrl) {
                            img.dataset.fallbackStage = '2';
                            img.src = result.externalSvgFallbackUrl;
                          }
                        }}
                        className="max-h-full max-w-full object-contain"
                      />
                      {result.domain && (
                        <span
                          className={`absolute -top-2 -right-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-xs ${
                            result.domain === 'cosmetics'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          }`}
                        >
                          {result.domain === 'cosmetics' ? 'تجميل وعناية' : 'غذاء'}
                        </span>
                      )}
                      {(result.regionLabel || barcodeInput.replace(/\D/g, '').length >= 8) && (
                        <span className="absolute -top-2 -left-1 rounded-full bg-[#cffafe] border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-[#475569] shadow-xs">
                          {result.regionLabel ||
                            (barcodeInput.replace(/\D/g, '').startsWith('622') ? 'مصر 622' : 'عالمي')}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold">
                      <span className="text-[#0891b2]">{result.brand}</span>
                      {result.externalSource && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#10b981] dark:text-emerald-300">{result.externalSource}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-[#0f2f4f] dark:text-slate-100 mt-0.5">
                      {result.productName}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{result.summary}</p>
                    {result.adviceNote && (
                      <div
                        className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                          result.domain === 'cosmetics'
                            ? 'border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:border-amber-500/50 dark:text-amber-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/35 dark:border-emerald-500/40 dark:text-emerald-200'
                        }`}
                      >
                        {result.adviceNote}
                      </div>
                    )}

                    <div className="mt-3">
                      <ShelfLifeTrackerBox
                        shelf={getProductShelfLifeInfo({
                          idOrBarcode:
                            barcodeInput.replace(/\D/g, '') ||
                            matchedCatalogProduct?.barcode ||
                            result.productName,
                          name: result.productName,
                          category: result.domain || matchedCatalogProduct?.category,
                          productionDate:
                            result.productionDate || matchedCatalogProduct?.productionDate,
                          expiryDate: result.expiryDate || matchedCatalogProduct?.expiryDate,
                        })}
                        isAr={isAr}
                        titleAr="تاريخ الإنتاج والانتهاء"
                        titleEn="MFG & EXP Dates"
                      />
                    </div>
                  </div>
                </div>

                {result.matchedAllergens.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="font-display text-sm font-bold text-[#0f2f4f] dark:text-slate-100">
                      المكونات الخطرة وسبب التحذير
                    </h4>
                    <div className="space-y-2">
                      {result.matchedAllergens.map((item, idx) => (
                        <div
                          key={`${item.allergen}-${idx}`}
                          className={`rounded-xl border p-3.5 text-sm ${
                            item.severity === 'red'
                              ? 'border-red-300 dark:border-red-500/50 bg-red-50/80 dark:bg-red-950/40 text-red-900 dark:text-red-100'
                              : 'border-orange-200 dark:border-amber-500/40 bg-orange-50/70 dark:bg-amber-950/30 text-orange-950 dark:text-amber-100'
                          }`}
                        >
                          <div className="font-bold">
                            {item.severity === 'red' ? 'تحذير حرج' : 'تنبيه احترازي'} · {item.allergen}{' '}
                            <span className="font-normal text-xs">
                              (المكون المكتشف: {item.ingredientSource})
                            </span>
                          </div>
                          <p className="text-xs mt-1 opacity-90 leading-relaxed">{item.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.detectedIngredients.length > 0 && (
                  <div className="space-y-2.5 border-t border-sky-100 dark:border-slate-700/60 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-[#0f2f4f] dark:text-slate-100">
                        المكونات المستخرجة من العبوة
                      </h4>
                      {result.matchedAllergens.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span className="text-red-600 dark:text-red-300">● أحمر: خطر مباشر</span>
                          <span className="text-amber-600 dark:text-amber-300">● برتقالي: آثار محتملة</span>
                        </div>
                      )}
                    </div>

                    {/* Inline Highlighted Ingredients Paragraph */}
                    <p className="rounded-xl border border-sky-100 dark:border-slate-700/70 bg-[#f0fdfb] dark:bg-[#152340] px-3.5 py-2.5 text-xs leading-7 text-slate-700 dark:text-slate-200">
                      {result.detectedIngredients.map((ing, idx) => {
                        const danger = findMatchingWarningForIngredient(
                          ing,
                          result.matchedAllergens
                        );
                        const isCross = danger ? isCrossContaminationWarning(danger) : false;
                        return (
                          <span key={`inline-${ing}-${idx}`}>
                            {danger ? (
                              <mark
                                title={`${danger.allergen}: ${danger.explanation}`}
                                className={`rounded px-1.5 py-0.5 font-extrabold ${
                                  isCross
                                    ? 'bg-amber-200/90 text-amber-950 dark:bg-amber-500/35 dark:text-amber-100'
                                    : 'bg-red-200/90 text-red-950 dark:bg-red-500/40 dark:text-red-50 underline decoration-red-500/70'
                                }`}
                              >
                                {ing}
                              </mark>
                            ) : (
                              <span>{ing}</span>
                            )}
                            {idx < result.detectedIngredients.length - 1 ? '، ' : ''}
                          </span>
                        );
                      })}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {result.detectedIngredients.map((ing, idx) => {
                        const danger = findMatchingWarningForIngredient(
                          ing,
                          result.matchedAllergens
                        );
                        const isCross = danger ? isCrossContaminationWarning(danger) : false;
                        return (
                          <span
                            key={`${ing}-${idx}`}
                            title={danger ? `${danger.allergen}: ${danger.explanation}` : undefined}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              danger
                                ? isCross
                                  ? 'border-amber-400 dark:border-amber-400/70 bg-amber-500/15 dark:bg-amber-500/25 text-amber-900 dark:text-amber-100 font-bold'
                                  : 'border-red-400 dark:border-red-400/70 bg-red-600/15 dark:bg-red-500/25 text-red-800 dark:text-red-200 font-bold'
                                : 'border-sky-200/70 dark:border-slate-600/60 bg-[#f0fdfb] dark:bg-[#1b2b4e] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {danger && (
                              <AlertTriangle
                                className={`w-3 h-3 shrink-0 ${
                                  isCross
                                    ? 'text-amber-600 dark:text-amber-300'
                                    : 'text-red-600 dark:text-red-300'
                                }`}
                              />
                            )}
                            <span>{ing}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {result.benefits.length > 0 && (
                  <div className="space-y-2.5 border-t border-sky-100 dark:border-slate-700/60 pt-4">
                    <h4 className="font-display text-sm font-bold text-[#0f2f4f] dark:text-slate-100">
                      الفوائد الصحية والغذائية
                    </h4>
                    <ul className="space-y-2">
                      {result.benefits.map((benefit, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0 mt-0.5" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {matchedCatalogProduct && matchedCatalogProduct.availableBranches.length > 0 && (
                  <div className="border-t border-sky-100 dark:border-slate-700/60 pt-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductStudioImage product={matchedCatalogProduct} variant="thumb" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0f2f4f] dark:text-slate-100 truncate">
                          {matchedCatalogProduct.brandName}
                        </p>
                        <span className="text-xs text-slate-600 dark:text-slate-300 block">
                          متوفر في {matchedCatalogProduct.availableBranches.length} فروع ·{' '}
                          <strong className="text-[#0f2f4f] dark:text-slate-300">
                            {matchedCatalogProduct.unit}
                          </strong>
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('success');
                        onAddToCart(matchedCatalogProduct);
                      }}
                      className="rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(8,145,178,0.42)] hover:from-[#0e7490] hover:to-[#0891b2] active:scale-[0.97] transition-all min-h-[40px] whitespace-nowrap shrink-0"
                    >
                      اطلب من الفرع الآن
                    </button>
                  </div>
                )}

                {/* Result Safety Reminder + Last Updated + Report Error Button */}
                <div className="border-t border-sky-100 dark:border-slate-700/60 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-amber-900 dark:text-amber-200 font-semibold leading-relaxed">
                    النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · تأكدي من العبوة بنفسك · آخر تحديث للبيانات:{' '}
                    <span className="text-[#0f2f4f] dark:text-slate-300 font-bold">{PRODUCT_DATA_LAST_UPDATED}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setReportTarget({
                        itemName: result.productName,
                        barcode: barcodeInput.trim() || undefined,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2 text-xs font-bold text-rose-800 dark:text-rose-200 hover:bg-rose-600 hover:text-white transition-colors min-h-[38px] whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>بلّغ عن غلط</span>
                  </button>
                </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Instant Safe Alternatives Section when product is unsafe */}
          {safeAlternatives.length > 0 && (
            <section
              aria-label="بدائل آمنة مقترحة لك"
              className="rounded-3xl border border-emerald-300/80 dark:border-emerald-500/40 bg-gradient-to-br from-[#ECFDF5] via-white to-[#ecfeff] dark:from-[#082622] dark:via-[#101b33] dark:to-[#0A2930] p-5 sm:p-6 space-y-4 hm-shadow-card"
            >
              <div className="flex items-center justify-between gap-2 border-b border-emerald-200/70 dark:border-emerald-500/25 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-emerald-100">
                      بدائل آمنة مقترحة لك ({safeAlternatives.length})
                    </h3>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                      منتجات خالية من مسببات الحساسية المسجلة لملف {activeProfile.name}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {safeAlternatives.map((alt) => {
                  const basePrice = matchedCatalogProduct?.priceEgp;
                  const priceDiff =
                    typeof basePrice === 'number' && basePrice > 0
                      ? alt.priceEgp - basePrice
                      : null;
                  const preferredBranch = activeProfile.preferredBranch?.trim();
                  const nearestBranch =
                    preferredBranch &&
                    alt.availableBranches.some((b) =>
                      b.toLowerCase().includes(preferredBranch.toLowerCase())
                    )
                      ? preferredBranch
                      : alt.availableBranches[0] || 'فروع فتح الله ماركت';

                  return (
                  <div
                    key={alt.id}
                    className="rounded-2xl border border-emerald-200/80 dark:border-slate-600/60 bg-white dark:bg-[#1a2a4c] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-emerald-400"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ProductStudioImage product={alt} variant="thumb" />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{alt.brandName}</span>
                          <span className="rounded-md bg-emerald-100 dark:bg-emerald-900/50 px-1.5 py-0.5 text-[10px] text-emerald-800 dark:text-emerald-200">
                            متوافق صحياً مع {activeProfile.name}
                          </span>
                        </div>
                        <p className="font-display text-sm font-extrabold text-[#0f2f4f] dark:text-slate-100 truncate">
                          {alt.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300/90">
                          <span>
                            {alt.unit} · <strong className="text-[#0f2f4f] dark:text-white tabular-nums">{alt.priceEgp} ج.م</strong>
                          </span>
                          {priceDiff !== null && (
                            <span
                              className={`tabular-nums font-bold ${
                                priceDiff <= 0
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {priceDiff === 0
                                ? 'نفس السعر'
                                : priceDiff < 0
                                  ? `أوفر بـ ${Math.abs(priceDiff)} ج.م`
                                  : `فرق +${priceDiff} ج.م`}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[#0f2f4f] dark:text-sky-300">
                            <MapPin className="w-3 h-3 text-[#0891b2] shrink-0" />
                            <span className="truncate max-w-[180px]">{nearestBranch}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          logActivityEvent({
                            actionType: 'alternative_selected',
                            profileId: activeProfile.id,
                            profileName: activeProfile.name,
                            productName: alt.name,
                            alertLevel: 'safe',
                            details: `فحص البديل الآمن بدلاً من ${result?.productName || ''}`,
                          });
                          setBarcodeInput(alt.barcode);
                          void runScan({
                            mode: 'barcode',
                            barcode: alt.barcode,
                            productHint: {
                              name: alt.name,
                              brand: alt.brandName,
                              ingredients: alt.ingredients,
                            },
                          });
                        }}
                        className="rounded-xl border border-sky-200 dark:border-sky-600/60 bg-[#ecfeff] dark:bg-[#0F333D] px-3 py-2 text-[11px] font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] min-h-[36px] whitespace-nowrap"
                      >
                        فحص البديل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('success');
                          onAddToCart(alt);
                          logActivityEvent({
                            actionType: 'alternative_selected',
                            profileId: activeProfile.id,
                            profileName: activeProfile.name,
                            productName: alt.name,
                            alertLevel: 'safe',
                            details: `إضافة بديل آمن للسلة (${alt.brandName})`,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-l from-[#10b981] to-[#10B981] px-3 py-2 text-[11px] font-bold text-white shadow-xs hover:opacity-95 min-h-[36px] whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>أضف للسلة</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {scanHistory.length > 0 && (
        <section className="rounded-3xl border border-sky-200/80 dark:border-slate-700/60 bg-white dark:bg-[#101b33] p-6 space-y-4 hm-shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-100 dark:border-slate-700/60 pb-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
                {t.scanner.recentScans} ({scanHistory.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.common.offlineReady}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyScanHistory()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-slate-600 bg-[#ecfeff] dark:bg-[#1e293b] px-3 py-1.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] transition-colors min-h-[36px]"
              >
                {copiedHistory ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-300">تم نسخ الملخص</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#0891b2]" />
                    <span>نسخ ملخص الفحوصات</span>
                  </>
                )}
              </button>
              {onClearScanHistory && (
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    onClearScanHistory();
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-rose-300 hover:text-rose-700 transition-colors min-h-[36px]"
                >
                  {t.scanner.clearHistory}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {scanHistory.slice(0, 9).map((entry) => {
              const badgeColor =
                entry.result.alertLevel === 'red'
                  ? 'border-red-200 bg-red-50/70 text-red-900'
                  : entry.result.alertLevel === 'orange'
                    ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-950';

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setError(null);
                    setResult(entry.result);
                    if (entry.barcode) setBarcodeInput(entry.barcode);
                    resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }}
                  className={`text-right rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5 ${badgeColor}`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span>
                      {entry.result.alertLevel === 'red'
                        ? 'تنبيه أحمر'
                        : entry.result.alertLevel === 'orange'
                          ? 'تنبيه برتقالي'
                          : 'آمن ومطابق'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] ${
                        entry.synced
                          ? 'bg-emerald-600/15 text-emerald-900'
                          : 'bg-amber-500/20 text-amber-950'
                      }`}
                    >
                      {entry.synced ? 'متزامن' : 'محفوظ أوفلاين'}
                    </span>
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#0f2f4f] mt-1 truncate">
                    {entry.result.productName}
                  </div>
                  <div className="text-[11px] opacity-80 truncate mt-0.5">
                    {entry.result.brand} · ملف {entry.profileName}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <ReportErrorModal
        open={Boolean(reportTarget)}
        itemName={reportTarget?.itemName || ''}
        barcode={reportTarget?.barcode}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
