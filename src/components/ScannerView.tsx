import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  Barcode,
  Camera,
  CheckCircle2,
  Flag,
  Loader2,
  Plus,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  LOYALTY_REWARDS,
  PRODUCTS_CATALOG,
  PRODUCT_DATA_LAST_UPDATED,
  formatAllergyLabel,
} from '../data/catalog';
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
  logActivityEvent,
  lookupOpenFoodFactsDirect,
  runLocalOfflineScan,
  type ScanHistoryEntry,
} from '../utils/offlineSync';
import { ProductStudioImage } from './ProductStudioImage';
import { ReportErrorModal } from './ReportErrorModal';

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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeLoopRef = useRef<number | null>(null);

  const resultSectionRef = useRef<HTMLDivElement | null>(null);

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
  };

  useEffect(() => {
    return () => {
      stopCamera();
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

  const processDetectedBarcode = (rawCode: string) => {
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
    void runScan({
      mode: 'barcode',
      barcode: code,
      productHint: matched
        ? {
            name: matched.name,
            brand: matched.brandName,
            ingredients: matched.ingredients,
          }
        : undefined,
    });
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

  const startCamera = async (overrideMode?: ScanMode) => {
    const targetMode = overrideMode || mode;
    if (overrideMode) {
      setMode(overrideMode);
    }
    playHapticFeedback('tap');
    setCameraError(null);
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
        if (detector) {
          barcodeLoopRef.current = window.setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                const code = codes[0].rawValue;
                stopCamera();
                processDetectedBarcode(code);
              }
            } catch {
              // Continue polling
            }
          }, 420);
        }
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
    setPreviewImage(dataUrl);
    stopCamera();

    if (mode === 'barcode') {
      const detected = await tryDetectBarcodeFromSource(canvas);
      if (detected) {
        processDetectedBarcode(detected);
        return;
      }
    }

    await runScan({
      mode,
      imageBase64: dataUrl,
      mimeType: 'image/jpeg',
    });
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
    offlineGenerated?: boolean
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

  const runScan = async (payload: {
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
  }) => {
    setLoading(true);
    setError(null);

    const canRunOfflineLocally =
      !payload.imageBase64 ||
      Boolean(payload.ingredientsText || payload.productHint || payload.barcode);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (canRunOfflineLocally) {
        const offlineResult = runLocalOfflineScan({
          barcode: payload.barcode,
          ingredientsText: payload.ingredientsText,
          productHint: payload.productHint,
          profile: activeProfile,
        });
        finalizeScanResult(offlineResult, payload.mode, payload.barcode, true);
        setLoading(false);
        return;
      }
      setLoading(false);
      playHapticFeedback('alert');
      setError(
        'أنت في وضع عدم الاتصال الآن — يمكنك فحص الباركود أو لصق نص المكونات للتحليل الفوري محلياً بدون إنترنت.'
      );
      return;
    }

    try {
      // If external barcode (not found in local catalog) & no OCR image yet: query Open Food Facts API v2 directly
      if (payload.barcode && !payload.productHint && !payload.imageBase64) {
        const offDirectResult = await lookupOpenFoodFactsDirect(payload.barcode, activeProfile);
        if (offDirectResult) {
          finalizeScanResult(offDirectResult, payload.mode, payload.barcode, false);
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
      finalizeScanResult(normalized, payload.mode, payload.barcode, false);
    } catch (err) {
      if (canRunOfflineLocally) {
        const offlineResult = runLocalOfflineScan({
          barcode: payload.barcode,
          ingredientsText: payload.ingredientsText,
          productHint: payload.productHint,
          profile: activeProfile,
        });
        finalizeScanResult(offlineResult, payload.mode, payload.barcode, true);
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/60 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-100">
            الماسح الذكي (تصوير المكونات + مسح الباركود)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            يتم الفحص لملف <span className="font-bold text-[#0F4C5C] dark:text-teal-200">{activeProfile.name}</span>{' '}
            {activeProfile.allergies.length > 0
              ? `(${activeProfile.allergies.map(formatAllergyLabel).join('، ')})`
              : '(فحص عام لجميع مسببات الحساسية)'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-2xl bg-gradient-to-l from-[#FFF0DC] to-[#E6FBF3] dark:from-[#0C2B36] dark:to-[#0B2E2B] border border-orange-200/80 dark:border-teal-700/60 p-1.5 self-start hm-shadow-card">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              stopCamera();
              setMode('ocr');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              mode === 'ocr'
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {mode === 'ocr' && (
              <motion.span
                layoutId="scanner-mode-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#0F4C5C] shadow-sm"
              />
            )}
            <Camera className="w-4 h-4 relative z-10" />
            <span className="relative z-10">تصوير المكونات</span>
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
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {mode === 'barcode' && (
              <motion.span
                layoutId="scanner-mode-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#0F4C5C] shadow-sm"
              />
            )}
            <Barcode className="w-4 h-4 relative z-10" />
            <span className="relative z-10">ماسح الباركود</span>
          </button>
        </div>
      </div>

      {/* Prominent Medical Advisory & Packaging Check Banner */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-gradient-to-l from-amber-50 via-[#FFFBF0] to-white dark:from-amber-950/35 dark:via-[#091F26] dark:to-[#091F26] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold text-amber-950 dark:text-amber-100">
        <div className="flex items-start sm:items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#FF5E1A] shrink-0 mt-0.5 sm:mt-0" />
          <span>
            النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · أي منتج مكتوب عليه «خالي من...» لازم تتأكدي من العبوة بنفسك قبل الاستخدام.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#0F4C5C] dark:text-teal-200 whitespace-nowrap shrink-0">
          آخر تحديث: {PRODUCT_DATA_LAST_UPDATED}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input / Camera Surface */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-3xl border border-orange-200/80 dark:border-teal-800/60 bg-white dark:bg-[#091F26] p-6 space-y-5 hm-shadow-card">
            {cameraActive ? (
              <div className="space-y-4">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#0B3B49]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-6 border-2 border-[#FF8A00]/90 rounded-xl overflow-hidden">
                    <div className="hm-scan-line h-1 w-full bg-gradient-to-r from-transparent via-[#FF8A00] to-transparent shadow-[0_0_16px_rgba(255,138,0,0.9)]" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={capturePhotoFromCamera}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(255,94,26,0.48)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    <ScanLine className="w-4 h-4" />
                    <span>
                      {mode === 'ocr'
                        ? 'التقاط الصورة وتحليل المكونات'
                        : 'التقاط صورة الباركود وفحصه'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      stopCamera();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 px-4 py-2.5 text-sm font-semibold text-[#0F4C5C] hover:bg-[#FFF5EA] active:scale-[0.97] min-h-[44px]"
                  >
                    <X className="w-4 h-4" />
                    <span>إغلاق الكاميرا</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {previewImage ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-orange-200/70 bg-gradient-to-br from-[#FFF9F2] to-[#F0FDFA]">
                    <img
                      src={previewImage}
                      alt={mode === 'ocr' ? 'صورة ملصق المكونات' : 'صورة الباركود'}
                      className="h-full w-full object-contain"
                    />
                    {loading && (
                      <div className="pointer-events-none absolute inset-4 rounded-xl overflow-hidden border border-[#FF8A00]/60">
                        <div className="hm-scan-line h-1 w-full bg-gradient-to-r from-transparent via-[#FF8A00] to-transparent shadow-[0_0_16px_rgba(255,138,0,0.9)]" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewImage(null)}
                      aria-label="حذف الصورة"
                      className="absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F4C5C]/90 text-white hover:bg-[#0F4C5C] active:scale-[0.95]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-orange-300 dark:border-teal-600/70 bg-gradient-to-br from-[#FFEED8] via-[#FFF9F0] to-[#DCFCE7] dark:from-[#0C2933] dark:via-[#0A222B] dark:to-[#0A2B26] p-8 text-center space-y-3">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/90 dark:bg-[#0F3642] hm-shadow-card hm-float-slow">
                      {mode === 'ocr' ? (
                        <Camera className="w-8 h-8 text-[#FF5E1A]" />
                      ) : (
                        <Barcode className="w-8 h-8 text-[#FF5E1A]" />
                      )}
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-100">
                      {mode === 'ocr'
                        ? 'تصوير المكونات الذكي بالذكاء الاصطناعي'
                        : 'امسح أي باركود داخل أو خارج التطبيق (EAN / UPC / كرت النقاط)'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                      {mode === 'ocr'
                        ? 'التقط صورة واضحة لقائمة المكونات المكتوبة على العبوة (بالعربية أو الإنجليزية) وسيقوم التطبيق بتحليلها فوراً وإبراز المكونات الخطرة باللون الأحمر.'
                        : 'يدعم مسح أي منتج من السوبر ماركت خارج التطبيق عبر قاعدة البيانات العالمية المفتوحة، بالإضافة لمسح كرت نقاط صحتي وكرت الطوارئ.'}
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
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(255,94,26,0.48)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{mode === 'ocr' ? 'فتح كاميرا تصوير المكونات' : 'فتح كاميرا الباركود'}</span>
                  </button>

                  <label className="inline-flex items-center gap-2 rounded-xl border border-teal-200 dark:border-teal-700/70 bg-gradient-to-l from-[#F0FDFA] to-white dark:from-[#0C2B35] dark:to-[#092028] px-5 py-2.5 text-sm font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] active:scale-[0.97] cursor-pointer transition-all min-h-[44px]">
                    <Camera className="w-4 h-4 text-[#FF5E1A]" />
                    <span>تصوير المكونات بالكاميرا</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleOcrDirectCameraUpload}
                      className="sr-only"
                    />
                  </label>

                  <label className="inline-flex items-center gap-2 rounded-xl border border-orange-200 dark:border-teal-700/70 bg-white dark:bg-[#092028] px-4 py-2.5 text-sm font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] active:scale-[0.97] cursor-pointer transition-all min-h-[44px]">
                    <Upload className="w-4 h-4 text-[#FF5E1A]" />
                    <span>{mode === 'ocr' ? 'رفع صورة من المعرض' : 'رفع صورة باركود خارجي'}</span>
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

            {mode === 'barcode' ? (
              <div className="border-t border-orange-100 dark:border-teal-800/60 pt-5 space-y-4">
                <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="أدخل أي رقم باركود خارجي أو محلي (مثال: 3017620422003)"
                    className="flex-1 rounded-xl border border-orange-200 dark:border-teal-700/70 bg-white dark:bg-[#071920] dark:text-white px-4 py-2.5 text-sm font-mono tabular-nums focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-[#0F4C5C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0B3B49] disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    فحص الباركود
                  </button>
                </form>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#0F4C5C] dark:text-teal-200">
                    باركودات سريعة: كرت النقاط + الطوارئ + منتجات عالمية خارج التطبيق
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const loyaltyInfo = computeLoyaltyBarcode(activeProfile);
                        processDetectedBarcode(loyaltyInfo.ean13);
                      }}
                      className="text-right rounded-xl border border-amber-300 bg-gradient-to-l from-amber-50 to-white px-3.5 py-2.5 hover:border-[#FF5E1A] transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F4C5C]">
                        <Award className="w-3.5 h-3.5 text-[#FF5E1A] shrink-0" />
                        <span>مسح كرت نقاط صحتي</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#FF5E1A] tabular-nums mt-0.5">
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
                          className="text-right rounded-xl border border-orange-200/70 bg-[#FFFCF7] px-3.5 py-2.5 hover:border-[#FF5E1A] hover:bg-[#FFF5EA] transition-colors"
                        >
                          <div className="text-xs font-bold text-[#0F4C5C] truncate">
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
                className="border-t border-orange-100 dark:border-teal-800/60 pt-5 space-y-3"
              >
                <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-200">
                  أو الصق نص المكونات للتحليل الفوري
                </label>
                <textarea
                  rows={3}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  placeholder="مثال: دقيق قمح، شرش اللبن (حليب)، ليسيثين الصويا، بندق محمص، عطور..."
                  className="w-full rounded-xl border border-orange-200 dark:border-teal-700/70 bg-white dark:bg-[#071920] px-4 py-3 text-sm text-[#17252A] dark:text-white focus:border-[#FF5E1A] focus:outline-none"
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
                    className="text-xs font-bold text-[#FF5E1A] hover:underline"
                  >
                    تجربة نص مكونات نموذجي
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !ingredientsText.trim()}
                    className="rounded-xl bg-[#0F4C5C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0B3B49] disabled:opacity-50 min-h-[44px]"
                  >
                    تحليل المكونات
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Output: Benefits + Orange/Red Alerts + Safe Alternatives */}
        <div ref={resultSectionRef} className="lg:col-span-6 space-y-6">
          <div className="rounded-3xl border border-orange-200/80 dark:border-teal-800/60 bg-white dark:bg-[#091F26] p-6 space-y-6 hm-shadow-card">
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="scan-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-16 flex flex-col items-center justify-center text-center space-y-3"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF0DC] to-[#DCFCE7] dark:from-[#0F3C47] dark:to-[#0C352E]">
                    <Loader2 className="w-7 h-7 text-[#FF5E1A] animate-spin" />
                  </div>
                  <p className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-100">
                    جارٍ فحص المكونات ومطابقة الحساسية بالذكاء الاصطناعي...
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    مطابقة تلقائية مع ملف {activeProfile.name}
                  </p>
                </motion.div>
              ) : error ? (
                <motion.div
                  key="scan-error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="rounded-2xl border border-red-200 dark:border-red-500/40 bg-gradient-to-l from-red-50 to-white dark:from-red-950/40 dark:to-[#091F26] p-5 space-y-2"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-red-800 dark:text-red-300">
                    <ShieldAlert className="w-5 h-5" />
                    <span>تعذر إتمام الفحص</span>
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
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF2E3] to-[#ECFDF5] dark:from-[#0F3842] dark:to-[#0C342B] hm-float-slow">
                    <ScanLine className="w-7 h-7 text-[#FF8A00]" />
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-100">
                    جاهز للفحص الفوري
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    صوّر قائمة المكونات (عربي/إنجليزي) أو امسح باركود أي منتج لإبراز المكونات الخطرة واقتراح بدائل آمنة فوراً.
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
                        <span>تنبيه أحمر حرج — يحتوي على مسبب حساسية مؤكد</span>
                      </div>
                      <p className="text-sm font-medium text-red-900">{result.alertHeadline}</p>
                    </div>
                  ) : result.alertLevel === 'orange' ? (
                    <div className="rounded-2xl border border-orange-300 bg-gradient-to-l from-orange-50 to-amber-50/70 p-5 space-y-2 shadow-xs">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#FF5E1A]">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <span>تنبيه برتقالي — احتمال آثار أو تلوث متبادل</span>
                      </div>
                      <p className="text-sm font-medium text-orange-950">{result.alertHeadline}</p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-300 bg-gradient-to-l from-emerald-50 to-teal-50/70 p-5 space-y-2 shadow-xs">
                      <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                        <ShieldCheck className="w-5 h-5 shrink-0" />
                        <span>آمن ومطابق — خالٍ من الحساسيات المحددة في ملفك</span>
                      </div>
                      <p className="text-sm font-medium text-emerald-950">{result.alertHeadline}</p>
                    </div>
                  )}

                <div className="flex items-start gap-4">
                  {result.externalImageUrl && (
                    <img
                      src={result.externalImageUrl}
                      alt={result.productName}
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-2xl object-contain bg-[#FFF9F2] border border-orange-200/70 p-1.5 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold">
                      <span className="text-[#FF5E1A]">{result.brand}</span>
                      {result.externalSource && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#059669] dark:text-emerald-300">{result.externalSource}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl font-extrabold text-[#0F4C5C] dark:text-teal-100 mt-0.5">
                      {result.productName}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{result.summary}</p>
                  </div>
                </div>

                {result.matchedAllergens.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="font-display text-sm font-bold text-[#0F4C5C] dark:text-teal-100">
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
                  <div className="space-y-2.5 border-t border-orange-100 dark:border-teal-800/60 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-[#0F4C5C] dark:text-teal-100">
                        المكونات المستخرجة من العبوة
                      </h4>
                      {result.matchedAllergens.length > 0 && (
                        <span className="text-[11px] font-bold text-red-600 dark:text-red-300">
                          الأحمر = مكون خطر لحساسيتك
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.detectedIngredients.map((ing, idx) => {
                        const danger = findMatchingWarningForIngredient(
                          ing,
                          result.matchedAllergens
                        );
                        return (
                          <span
                            key={`${ing}-${idx}`}
                            title={danger ? `${danger.allergen}: ${danger.explanation}` : undefined}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              danger
                                ? 'border-red-400 dark:border-red-400/70 bg-red-600/15 dark:bg-red-500/25 text-red-800 dark:text-red-200 font-bold'
                                : 'border-orange-200/70 dark:border-teal-700/60 bg-[#FFFAF3] dark:bg-[#0D2832] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {danger && <AlertTriangle className="w-3 h-3 text-red-600 dark:text-red-300 shrink-0" />}
                            <span>{ing}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {result.benefits.length > 0 && (
                  <div className="space-y-2.5 border-t border-orange-100 dark:border-teal-800/60 pt-4">
                    <h4 className="font-display text-sm font-bold text-[#0F4C5C] dark:text-teal-100">
                      الفوائد الصحية والغذائية
                    </h4>
                    <ul className="space-y-2">
                      {result.benefits.map((benefit, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {matchedCatalogProduct && matchedCatalogProduct.availableBranches.length > 0 && (
                  <div className="border-t border-orange-100 dark:border-teal-800/60 pt-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductStudioImage product={matchedCatalogProduct} variant="thumb" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F4C5C] dark:text-teal-100 truncate">
                          {matchedCatalogProduct.brandName}
                        </p>
                        <span className="text-xs text-slate-600 dark:text-slate-300 block">
                          متوفر في {matchedCatalogProduct.availableBranches.length} فروع ·{' '}
                          <strong className="text-[#FF5E1A] tabular-nums">
                            {matchedCatalogProduct.priceEgp} ج.م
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
                      className="rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,94,26,0.42)] hover:from-[#E64D0D] hover:to-[#F57C00] active:scale-[0.97] transition-all min-h-[40px] whitespace-nowrap shrink-0"
                    >
                      اطلب من الفرع الآن
                    </button>
                  </div>
                )}

                {/* Result Safety Reminder + Last Updated + Report Error Button */}
                <div className="border-t border-orange-100 dark:border-teal-800/60 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-amber-900 dark:text-amber-200 font-semibold leading-relaxed">
                    النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · تأكدي من العبوة بنفسك · آخر تحديث للبيانات:{' '}
                    <span className="text-[#0F4C5C] dark:text-teal-200 font-bold">{PRODUCT_DATA_LAST_UPDATED}</span>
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
              className="rounded-3xl border border-emerald-300/80 dark:border-emerald-500/40 bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDFA] dark:from-[#082622] dark:via-[#091F26] dark:to-[#0A2930] p-5 sm:p-6 space-y-4 hm-shadow-card"
            >
              <div className="flex items-center justify-between gap-2 border-b border-emerald-200/70 dark:border-emerald-500/25 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-emerald-100">
                      بدائل آمنة مقترحة لك ({safeAlternatives.length})
                    </h3>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                      منتجات خالية من مسببات الحساسية المسجلة لملف {activeProfile.name}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {safeAlternatives.map((alt) => (
                  <div
                    key={alt.id}
                    className="rounded-2xl border border-emerald-200/80 dark:border-teal-700/60 bg-white dark:bg-[#0D2730] p-3.5 flex items-center justify-between gap-3 transition-all hover:border-emerald-400"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductStudioImage product={alt} variant="thumb" />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{alt.brandName}</span>
                        </div>
                        <p className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-100 truncate">
                          {alt.name}
                        </p>
                        <p className="text-xs font-bold text-[#FF5E1A] tabular-nums">
                          {alt.priceEgp} ج.م · {alt.unit}
                        </p>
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
                        className="rounded-xl border border-teal-200 dark:border-teal-600/60 bg-[#F0FDFA] dark:bg-[#0F333D] px-3 py-2 text-[11px] font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[36px] whitespace-nowrap"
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
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-l from-[#059669] to-[#10B981] px-3 py-2 text-[11px] font-bold text-white shadow-xs hover:opacity-95 min-h-[36px] whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>أضف للسلة</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {scanHistory.length > 0 && (
        <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/60 bg-white dark:bg-[#091F26] p-6 space-y-4 hm-shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 dark:border-teal-800/60 pb-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-100">
                سجل الفحوصات المحفوظة ({scanHistory.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                محفوظ محلياً على جهازك ليعمل حتى دون اتصال بالإنترنت، وتتم مزامنته تلقائياً عند عودة الشبكة.
              </p>
            </div>
            {onClearScanHistory && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onClearScanHistory();
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-rose-300 hover:text-rose-700 transition-colors"
              >
                مسح السجل
              </button>
            )}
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
                  <div className="font-display text-sm font-extrabold text-[#0F4C5C] mt-1 truncate">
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
