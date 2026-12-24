import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Film,
  Globe,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MoonStar,
  Network,
  Package,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Save,
  ScanLine,
  Search,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  PRODUCTS_CATALOG,
  formatAllergyLabel,
} from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { getLocalizedLanguageName, WORLD_LANGUAGES } from '../i18n/languages';
import type {
  AllergyKey,
  AppMaintenanceSettings,
  AppTab,
  DeliveryOrder,
  OwnerOverviewData,
  ProductErrorReport,
  RegisteredUserRecord,
  SeasonalBannerSlide,
  SeasonalOfferType,
} from '../types/healthMatch';
import { MANAGEMENT_FLOW_MEMBERS } from '../data/projectGovernance';
import { playHapticFeedback } from '../utils/haptics';
import {
  buildOrdersTable,
  buildPromotionsTable,
  buildRegistrationsTable,
  buildReportsTable,
  exportOwnerMultiSheetExcel,
  exportSingleCsvSheet,
} from '../utils/ownerSheetExport';
import { AdminBrandingManagerSection } from './AdminBrandingManagerSection';
import { AdminMusicManagerSection } from './AdminMusicManagerSection';
import { AdminSeasonalOffersSection } from './AdminSeasonalOffersSection';
import { AdminVideoAdsSection } from './AdminVideoAdsSection';
import { ProjectGovernanceSection } from './ProjectGovernanceSection';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onPromotionsUpdated: () => void;
  onSeasonalOffersUpdated?: () => void;
  onVideoAdsUpdated?: () => void;
  onNavigate: (tab: AppTab) => void;
  onUpdateLocalOrderStage?: (orderId: string, stageIndex: number) => void;
  onAppSettingsUpdated?: (settings: AppMaintenanceSettings) => void;
}

interface AdminAccountInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  tier: 'executive' | 'lead';
}

interface AdminStatusResponse {
  configured: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  member?: AdminAccountInfo | null;
  accounts?: AdminAccountInfo[];
}

type OwnerTab =
  | 'registrations'
  | 'orders'
  | 'promotions'
  | 'videos'
  | 'ramadan'
  | 'new_year'
  | 'reports'
  | 'governance';

const ORDER_STAGES = [
  'استلام الطلب',
  'تجهيز وفحص الحساسية',
  'خرج مع المندوب',
  'تم التسليم',
];

const CURATED_ASSET_IMAGES = [
  {
    label: 'شركة جلاكسي للشوكولاتة',
    url: '/src/assets/images/brand_ad_galaxy_chocolate_1796060127010.jpg',
  },
  {
    label: 'المراعي ولبنيتا للألبان',
    url: '/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg',
  },
  {
    label: 'شركة مكرونة حواء',
    url: '/src/assets/images/brand_ad_hawa_pasta_1796060127844.jpg',
  },
  {
    label: 'شركة شاي ليبتون',
    url: '/src/assets/images/brand_ad_lipton_tea_1796060129051.jpg',
  },
  {
    label: 'جهينة ودومتي وبيتي',
    url: '/src/assets/images/brand_ad_juhayna_domty_beyti_1796060129523.jpg',
  },
  {
    label: 'العناية الطبية للبشرة',
    url: '/src/assets/images/brand_ad_skincare_derma_1796060130681.jpg',
  },
];

function formatDateTimeAr(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AdminDashboardView({
  adminToken,
  onSetAdminToken,
  onPromotionsUpdated,
  onSeasonalOffersUpdated,
  onVideoAdsUpdated,
  onNavigate,
  onUpdateLocalOrderStage,
  onAppSettingsUpdated,
}: AdminDashboardViewProps) {
  const { lang, t, setLanguage, syncAppDefaultLanguage } = useI18n();
  const isAr = lang === 'ar';

  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [authError, setAuthError] = useState<{
    kind: 'empty' | 'short' | 'wrong' | 'timeout' | 'network' | 'server';
    title: string;
    detail: string;
  } | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>(() => {
    try {
      return window.localStorage.getItem('hm_selected_owner_id') || 'mgr-mahmoud';
    } catch {
      return 'mgr-mahmoud';
    }
  });

  const [ownerTab, setOwnerTab] = useState<OwnerTab>('registrations');
  const [overview, setOverview] = useState<OwnerOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [regSearch, setRegSearch] = useState('');
  const [advancingOrderId, setAdvancingOrderId] = useState<string | null>(null);
  const [copiedOwnerLink, setCopiedOwnerLink] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [showPromoPreview, setShowPromoPreview] = useState(false);
  const [confirmDeletePromoId, setConfirmDeletePromoId] = useState<string | null>(null);
  const [confirmDeleteRegId, setConfirmDeleteRegId] = useState<string | null>(null);

  // App Status, Maintenance Mode & Default Language State (app_settings id = 1)
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من التحديث'
  );
  const [defaultLanguage, setDefaultLanguage] = useState<string>('ar');
  const [ramadanSectionEnabled, setRamadanSectionEnabled] = useState<boolean>(false);
  const [newYearSectionEnabled, setNewYearSectionEnabled] = useState<boolean>(true);
  const [maintenanceSource, setMaintenanceSource] = useState<'supabase' | 'local'>('local');
  const [maintenanceSupabaseReady, setMaintenanceSupabaseReady] = useState(false);
  const [loadedAppSettings, setLoadedAppSettings] = useState<AppMaintenanceSettings | null>(null);
  const [loadingMaintenance, setLoadingMaintenance] = useState(false);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [maintenanceNotice, setMaintenanceNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Add Promotion Form State
  const [selectedBrandId, setSelectedBrandId] = useState<string>(BRANDS_DIRECTORY[0].id);
  const [customCompanyName, setCustomCompanyName] = useState('');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [seasonLabel, setSeasonLabel] = useState('إعلان شركة معتمد · منتجات مختارة');
  const [headline, setHeadline] = useState('');
  const [subtext, setSubtext] = useState('');
  const [voiceScript, setVoiceScript] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('تسوق منتجات الشركة');
  const [targetTab, setTargetTab] = useState<AppTab>('home');
  const [promoVideoUrl, setPromoVideoUrl] = useState('');
  const [uploadingPromoVideo, setUploadingPromoVideo] = useState(false);
  const [promoVideoProgress, setPromoVideoProgress] = useState<number | null>(null);
  const [imageMode, setImageMode] = useState<'none' | 'preset' | 'custom'>('none');
  const [selectedPresetImage, setSelectedPresetImage] = useState(CURATED_ASSET_IMAGES[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [safeAllergies, setSafeAllergies] = useState<AllergyKey[]>(['lactose', 'gluten']);
  const [saving, setSaving] = useState(false);
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const promoVideoInputRef = useRef<HTMLInputElement | null>(null);

  const fetchAdminStatus = useCallback(
    async (token: string | null) => {
      setStatusLoading(true);
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch('/api/admin/status', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('status_error');
        const data = (await res.json()) as AdminStatusResponse;
        setStatus(data);
        if (token && !data.authenticated) {
          onSetAdminToken(null);
        }
      } catch {
        setStatus((prev) => ({
          configured: prev?.configured ?? true,
          envConfigured: prev?.envConfigured ?? false,
          authenticated: false,
        }));
      } finally {
        window.clearTimeout(timeoutId);
        setStatusLoading(false);
      }
    },
    [onSetAdminToken]
  );

  const fetchOverview = useCallback(
    async (token: string) => {
      setLoadingOverview(true);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          onSetAdminToken(null);
          return;
        }
        if (!res.ok) throw new Error('تعذر تحميل بيانات لوحة المالك');
        const data = (await res.json()) as OwnerOverviewData;
        setOverview(data);
        setLastRefreshedAt(
          new Date().toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        setFeedback({ type: 'err', text: 'تعذر تحديث بيانات المالك من الخادم.' });
      } finally {
        setLoadingOverview(false);
      }
    },
    [onSetAdminToken]
  );

  const fetchMaintenanceSettings = useCallback(async () => {
    setLoadingMaintenance(true);
    try {
      const res = await fetch(`/api/app-settings?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
      });
      if (!res.ok) return;
      const data = (await res.json()) as AppMaintenanceSettings;
      setLoadedAppSettings(data);
      setIsMaintenance(Boolean(data.is_maintenance));
      if (typeof data.maintenance_message === 'string' && data.maintenance_message.trim()) {
        setMaintenanceMessage(data.maintenance_message);
      }
      if (typeof data.default_language === 'string' && data.default_language.trim()) {
        setDefaultLanguage(data.default_language);
      }
      setRamadanSectionEnabled(data.ramadan_section_enabled === true);
      setNewYearSectionEnabled(data.new_year_section_enabled !== false);
      setMaintenanceSource(data.storageSource === 'supabase' ? 'supabase' : 'local');
      setMaintenanceSupabaseReady(Boolean(data.supabaseConfigured));
    } catch {
      // Keep current local state on transient network errors
    } finally {
      setLoadingMaintenance(false);
    }
  }, []);

  const handleToggleSeasonVisibility = async (
    seasonType: SeasonalOfferType,
    nextEnabled: boolean
  ) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    const payload =
      seasonType === 'ramadan'
        ? { ramadan_section_enabled: nextEnabled }
        : { new_year_section_enabled: nextEnabled };
    try {
      const res = await fetch('/api/admin/app-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        settings?: AppMaintenanceSettings;
      };
      if (res.status === 401) {
        onSetAdminToken(null);
        return;
      }
      if (!res.ok || !data.settings) return;
      if (seasonType === 'ramadan') {
        setRamadanSectionEnabled(data.settings.ramadan_section_enabled === true);
      } else {
        setNewYearSectionEnabled(data.settings.new_year_section_enabled !== false);
      }
      setLoadedAppSettings(data.settings);
      onAppSettingsUpdated?.(data.settings);
      playHapticFeedback('success');
    } catch {
      // Ignore transient network errors
    }
  };

  useEffect(() => {
    void fetchAdminStatus(adminToken);
  }, [adminToken, fetchAdminStatus]);

  useEffect(() => {
    if (adminToken && status?.authenticated) {
      void fetchOverview(adminToken);
      void fetchMaintenanceSettings();
    }
  }, [adminToken, status?.authenticated, fetchOverview, fetchMaintenanceSettings]);

  const handleSaveMaintenanceSettings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!adminToken) return;
    playHapticFeedback('tap');
    setSavingMaintenance(true);
    setMaintenanceNotice(null);
    try {
      const res = await fetch('/api/admin/app-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          is_maintenance: isMaintenance,
          maintenance_message: maintenanceMessage.trim(),
          default_language: defaultLanguage,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: AppMaintenanceSettings;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        if (res.status === 401) {
          onSetAdminToken(null);
        }
        setMaintenanceNotice({
          type: 'err',
          text:
            data.error ||
            (isAr ? 'تعذر تحديث إعدادات التطبيق ووضع الصيانة.' : 'Could not save app settings.'),
        });
        return;
      }

      playHapticFeedback('success');
      setIsMaintenance(Boolean(data.settings.is_maintenance));
      setMaintenanceMessage(data.settings.maintenance_message);
      if (data.settings.default_language) {
        setDefaultLanguage(data.settings.default_language);
        syncAppDefaultLanguage(data.settings.default_language);
      }
      setMaintenanceSource(data.settings.storageSource === 'supabase' ? 'supabase' : 'local');
      setMaintenanceSupabaseReady(Boolean(data.settings.supabaseConfigured));
      onAppSettingsUpdated?.(data.settings);
      setMaintenanceNotice({
        type: 'ok',
        text: isAr
          ? data.settings.is_maintenance
            ? 'تم حفظ إعدادات التطبيق واللغة الافتراضية وتفعيل وضع الصيانة بنجاح.'
            : 'تم حفظ إعدادات التطبيق واللغة الافتراضية، والتطبيق يعمل الآن لجميع المستخدمين.'
          : data.settings.is_maintenance
            ? 'App settings & default language saved. Maintenance mode is now ACTIVE.'
            : 'App settings & default language saved. App is LIVE for all users.',
      });
    } catch {
      setMaintenanceNotice({
        type: 'err',
        text: isAr
          ? 'حدث خطأ أثناء الاتصال بالخادم لتحديث إعدادات التطبيق.'
          : 'Network error while saving app settings.',
      });
    } finally {
      setSavingMaintenance(false);
    }
  };

  const normalizePasscodeDigits = (raw: string) =>
    raw
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .trim();

  const focusPasscodeField = (selectAll = false) => {
    window.setTimeout(() => {
      const el = passcodeInputRef.current;
      if (!el) return;
      el.focus();
      if (selectAll) el.select();
    }, 20);
  };

  const handleClearAndRetry = () => {
    playHapticFeedback('tap');
    setPasscodeInput('');
    setAuthError(null);
    setAuthSuccess(null);
    focusPasscodeField(false);
  };

  const performAuthAttempt = async () => {
    const pass = normalizePasscodeDigits(passcodeInput);
    if (!pass) {
      playHapticFeedback('alert');
      setAuthError({
        kind: 'empty',
        title: isAr ? 'يرجى إدخال كلمة السر أولاً.' : 'Please enter your passcode first.',
        detail: isAr
          ? 'اكتب كلمة السر المكوّنة من 6 خانات على الأقل ثم اضغط تفعيل.'
          : 'Type a passcode of at least 6 characters and tap Activate.',
      });
      focusPasscodeField(false);
      return;
    }
    if (pass.length < 6) {
      playHapticFeedback('alert');
      setAuthError({
        kind: 'short',
        title: isAr ? 'كلمة السر قصيرة جداً.' : 'Passcode is too short.',
        detail: isAr
          ? `أدخلت ${pass.length} ${pass.length === 1 ? 'خانة' : 'خانات'} فقط — يجب إدخال 6 خانات على الأقل دون مسافات.`
          : `You entered ${pass.length} character${pass.length === 1 ? '' : 's'} — minimum is 6 characters.`,
      });
      focusPasscodeField(true);
      return;
    }

    playHapticFeedback('tap');
    setAuthError(null);
    setAuthSuccess(null);
    setAuthSubmitting(true);
    const endpoint = status?.configured ? '/api/admin/login' : '/api/admin/claim';
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    const availableAccounts: AdminAccountInfo[] =
      status?.accounts && status.accounts.length > 0
        ? status.accounts
        : MANAGEMENT_FLOW_MEMBERS.map((m) => ({
            id: m.id,
            name: m.name,
            email: m.email,
            role: m.roleBadge,
            tier: m.tier,
          }));
    const activeAccount =
      availableAccounts.find((a) => a.id === selectedOwnerId) || availableAccounts[0];

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: pass,
          rememberDevice,
          memberId: activeAccount?.id,
          email: activeAccount?.email,
        }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        member?: AdminAccountInfo;
      };
      if (!res.ok || !data.token) {
        playHapticFeedback('alert');
        if (res.status === 401) {
          const nextAttempts = failedAttempts + 1;
          setFailedAttempts(nextAttempts);
          setAuthError({
            kind: 'wrong',
            title: isAr ? 'كلمة السر غير صحيحة.' : 'Incorrect passcode.',
            detail: isAr
              ? nextAttempts >= 2
                ? `تأكد من الأرقام/الأحرف دون مسافات إضافية، أو اضغط أيقونة العين لمراجعة ما كتبته (المحاولة ${nextAttempts}).`
                : 'تحقق من إدخال كلمة السر الصحيحة — يتم تحويل الأرقام العربية إلى إنجليزية تلقائياً.'
              : nextAttempts >= 2
                ? `Double-check your passcode without extra spaces, or tap the eye icon to review it (attempt ${nextAttempts}).`
                : 'Check your passcode — Arabic digits are automatically converted to standard digits.',
          });
          focusPasscodeField(true);
        } else {
          setAuthError({
            kind: 'server',
            title:
              data.error ||
              (isAr ? 'تعذر إتمام تسجيل الدخول حالياً.' : 'Unable to complete login right now.'),
            detail: isAr
              ? 'حاول مرة أخرى بعد لحظات أو اضغط «إعادة المحاولة الآن».'
              : 'Please try again in a moment or tap Retry.',
          });
        }
        return;
      }
      playHapticFeedback('success');
      setFailedAttempts(0);
      const loggedInMember = data.member || activeAccount;
      setAuthSuccess(
        isAr
          ? `تم التفعيل بنجاح — أهلاً ${loggedInMember?.name || ''}.`
          : `Activated successfully — welcome ${loggedInMember?.name || ''}.`
      );
      window.setTimeout(() => {
        onSetAdminToken(data.token!);
        setPasscodeInput('');
        setAuthSuccess(null);
        setStatus((prev) => ({
          configured: true,
          envConfigured: prev?.envConfigured || false,
          authenticated: true,
          member: loggedInMember || null,
          accounts: prev?.accounts || availableAccounts,
        }));
      }, 300);
    } catch (err) {
      playHapticFeedback('alert');
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setAuthError(
        isTimeout
          ? {
              kind: 'timeout',
              title: isAr
                ? 'انتهت مهلة الاتصال بالخادم (6 ثوانٍ).'
                : 'Server request timed out (6s).',
              detail: isAr
                ? 'الشبكة بطيئة حالياً — تم الاحتفاظ بما كتبته لتتمكن من إعادة المحاولة بضغطة واحدة.'
                : 'Connection is slow — your input was kept so you can retry with one tap.',
            }
          : {
              kind: 'network',
              title: isAr ? 'تعذر الاتصال بالخادم.' : 'Could not reach the server.',
              detail: isAr
                ? 'تأكد من اتصالك بالإنترنت ثم اضغط «إعادة المحاولة الآن».'
                : 'Check your internet connection and tap Retry.',
            }
      );
    } finally {
      window.clearTimeout(timeoutId);
      setAuthSubmitting(false);
    }
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performAuthAttempt();
  };

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setSafeAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const uploadPromoVideoBinary = (
    file: File,
    onProgress: (pct: number) => void
  ): Promise<{ ok?: boolean; url?: string; error?: string; status: number }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/videos/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-Video-Filename', encodeURIComponent(file.name));

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as {
            ok?: boolean;
            url?: string;
            error?: string;
          };
          resolve({ ...parsed, status: xhr.status });
        } catch {
          resolve({ status: xhr.status, error: 'استجابة غير متوقعة من الخادم.' });
        }
      };

      xhr.onerror = () => reject(new Error('Network error'));
      xhr.send(file);
    });

  const handleUploadPromoVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;

    const lower = file.name.toLowerCase();
    const validExt =
      lower.endsWith('.mp4') ||
      lower.endsWith('.webm') ||
      lower.endsWith('.mov') ||
      lower.endsWith('.m4v');
    if (!validExt && !file.type.includes('video')) {
      setFeedback({ type: 'err', text: 'يرجى اختيار ملف فيديو صالح بصيغة MP4 أو WebM أو MOV.' });
      return;
    }
    if (file.size > 40 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'الحد الأقصى لحجم ملف الفيديو هو 40 ميجابايت.' });
      return;
    }

    setUploadingPromoVideo(true);
    setPromoVideoProgress(0);
    setFeedback(null);

    try {
      const result = await uploadPromoVideoBinary(file, (pct) => {
        setPromoVideoProgress(pct);
      });
      if (result.status === 401) {
        onSetAdminToken(null);
        return;
      }
      if (result.status < 200 || result.status >= 300 || !result.url) {
        setFeedback({ type: 'err', text: result.error || 'تعذر رفع ملف الفيديو.' });
        return;
      }
      setPromoVideoProgress(100);
      setPromoVideoUrl(result.url);
      playHapticFeedback('success');
      setFeedback({
        type: 'ok',
        text: 'تم رفع الفيديو وحفظ رابطه العام! سيتم عرضه كأولوية أولى عند نشر الإعلان.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'حدث خطأ أثناء رفع ملف الفيديو.' });
    } finally {
      setUploadingPromoVideo(false);
      setPromoVideoProgress(null);
    }
  };

  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFeedback(null);

    const matchedBrand = BRANDS_DIRECTORY.find((b) => b.id === selectedBrandId);
    const sponsorLabel =
      selectedBrandId === 'custom'
        ? customCompanyName.trim()
        : matchedBrand
          ? `عرض رسمي · ${matchedBrand.name}`
          : '';

    if (!sponsorLabel || !headline.trim() || !subtext.trim() || !promoCode.trim()) {
      setFeedback({ type: 'err', text: 'يرجى استكمال اسم الشركة وعنوان العرض والوصف وكود الخصم.' });
      return;
    }

    const cleanVideoUrl = promoVideoUrl.trim();
    const resolvedOptionalImage =
      imageMode === 'none'
        ? ''
        : imageMode === 'custom'
          ? customImageUrl.trim()
          : selectedPresetImage;

    setSaving(true);
    try {
      const res = await fetch('/api/promotions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          sponsorLabel,
          seasonLabel: seasonLabel.trim() || `عرض حصري · خصم ${discountPercent}%`,
          headline: headline.trim(),
          subtext: subtext.trim(),
          promoCode: promoCode.trim().toUpperCase(),
          discountPercent,
          voiceScript: voiceScript.trim() || undefined,
          ctaLabel: ctaLabel.trim() || 'تسوق العرض الآن',
          brandId: selectedBrandId === 'custom' ? 'all' : selectedBrandId,
          targetTab,
          safeForAllergies: safeAllergies,
          videoUrl: cleanVideoUrl || undefined,
          image: resolvedOptionalImage,
          alt: headline.trim(),
          active: true,
        }),
      });
      const data = (await res.json()) as {
        promotion?: SeasonalBannerSlide;
        pushNotificationSent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.promotion) {
        if (res.status === 401) {
          onSetAdminToken(null);
        }
        setFeedback({ type: 'err', text: data.error || 'تعذر حفظ العرض الترويجي.' });
        return;
      }

      playHapticFeedback('success');
      setHeadline('');
      setSubtext('');
      setVoiceScript('');
      setPromoCode('');
      setCustomCompanyName('');
      setPromoVideoUrl('');
      setCustomImageUrl('');
      setImageMode('none');
      setFeedback({
        type: 'ok',
        text: data.pushNotificationSent
          ? `تم نشر العرض الترويجي بنجاح وإرسال إشعار دفع (Push Notification) فوري بخصم ${discountPercent}% للمستخدمين.`
          : 'تم نشر العرض الترويجي بنجاح وسيظهر فوراً في الصفحة الرئيسية.',
      });
      onPromotionsUpdated();
      await fetchOverview(adminToken);
    } catch {
      setFeedback({ type: 'err', text: 'حدث خطأ أثناء الاتصال بالخادم.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendPushForPromotion = async (promo: SeasonalBannerSlide) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    setNotifyingId(promo.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/promotions/${promo.id}/notify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        pushStats?: { sseDelivered: number; webPushSent: number; webPushTotal: number };
      };
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'تعذر إرسال إشعار الدفع.' });
        return;
      }
      playHapticFeedback('success');
      const totalReach = (data.pushStats?.sseDelivered || 0) + (data.pushStats?.webPushSent || 0);
      setFeedback({
        type: 'ok',
        text: `تم إرسال إشعار الدفع لعرض ${promo.promoCode} بنجاح (${totalReach} تنبيه فوري مُرسل).`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لإرسال الإشعار.' });
    } finally {
      setNotifyingId(null);
    }
  };

  const handleToggleActive = async (promo: SeasonalBannerSlide) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    const nextActive = promo.active === false;
    try {
      const res = await fetch(`/api/promotions/${promo.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ active: nextActive }),
      });
      if (!res.ok) return;
      onPromotionsUpdated();
      await fetchOverview(adminToken);
    } catch {
      // Ignore transient network errors
    }
  };

  const handleDeletePromotion = async (promoId: string) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    try {
      const res = await fetch(`/api/promotions/${promoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      onPromotionsUpdated();
      await fetchOverview(adminToken);
    } catch {
      // Ignore transient network errors
    }
  };

  const handleDeleteRegistration = async (regId: string) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    try {
      const res = await fetch(`/api/admin/registrations/${encodeURIComponent(regId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      await fetchOverview(adminToken);
      setFeedback({ type: 'ok', text: 'تم حذف سجل العضو المحدد من القائمة.' });
    } catch {
      setFeedback({ type: 'err', text: 'تعذر حذف سجل العضو.' });
    }
  };

  const handleAdvanceOrderStage = async (order: DeliveryOrder) => {
    if (!adminToken) return;
    const nextStage = Math.min(3, order.stageIndex + 1);
    if (nextStage === order.stageIndex) return;
    playHapticFeedback('tap');
    setAdvancingOrderId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ stageIndex: nextStage }),
      });
      if (!res.ok) return;
      onUpdateLocalOrderStage?.(order.id, nextStage);
      await fetchOverview(adminToken);
      setFeedback({
        type: 'ok',
        text: `تم تحديث حالة الطلب #${order.id} إلى: ${ORDER_STAGES[nextStage]}`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'تعذر تحديث حالة الطلب.' });
    } finally {
      setAdvancingOrderId(null);
    }
  };

  const registrations: RegisteredUserRecord[] = overview?.registrations || [];
  const orders: DeliveryOrder[] = overview?.orders || [];
  const promotions: SeasonalBannerSlide[] = overview?.promotions || [];
  const reports: ProductErrorReport[] = overview?.reports || [];

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter((user) => {
      const allergiesText = user.allergies.map(formatAllergyLabel).join(' ');
      return [
        user.name,
        user.phone,
        user.governorate,
        user.preferredBranch,
        user.loyaltyId,
        user.medicalId,
        allergiesText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [registrations, regSearch]);

  const handleExportFullExcel = () => {
    if (!overview) return;
    playHapticFeedback('success');
    exportOwnerMultiSheetExcel(overview);
    setFeedback({
      type: 'ok',
      text: 'تم تنزيل شيت Excel الشامل (يضم المسجلين، الطلبات، الإعلانات، البلاغات، والملخص) بنجاح.',
    });
  };

  const handleExportTabCsv = (tab: OwnerTab) => {
    const stamp = new Date().toISOString().slice(0, 10);
    playHapticFeedback('success');
    if (tab === 'registrations') {
      const { headers, rows } = buildRegistrationsTable(registrations);
      exportSingleCsvSheet(`health-match-registrations-${stamp}.csv`, headers, rows);
    } else if (tab === 'orders') {
      const { headers, rows } = buildOrdersTable(orders);
      exportSingleCsvSheet(`health-match-orders-${stamp}.csv`, headers, rows);
    } else if (tab === 'promotions') {
      const { headers, rows } = buildPromotionsTable(promotions);
      exportSingleCsvSheet(`health-match-promotions-${stamp}.csv`, headers, rows);
    } else if (tab === 'governance') {
      const headers = ['العضو / المسئول', 'الدور التنفيذي', 'نطاق العمل والمسؤوليات التقنية'];
      const rows = MANAGEMENT_FLOW_MEMBERS.map((m) => [
        m.name,
        m.roleTitle,
        m.responsibilities,
      ]);
      exportSingleCsvSheet(`health-match-management-flow-${stamp}.csv`, headers, rows);
    } else {
      const { headers, rows } = buildReportsTable(reports);
      exportSingleCsvSheet(`health-match-reports-${stamp}.csv`, headers, rows);
    }
  };

  if (statusLoading) {
    return (
      <div className="rounded-3xl border border-neutral-200 bg-white dark:bg-[#0f172a] dark:border-slate-700 p-10 text-center text-sm text-neutral-600 dark:text-slate-300">
        {t.admin.checkingBtn}
      </div>
    );
  }

  if (!adminToken || !status?.authenticated) {
    const isClaimSetup = !status?.configured;
    const ownerAccounts: AdminAccountInfo[] =
      status?.accounts && status.accounts.length > 0
        ? status.accounts
        : MANAGEMENT_FLOW_MEMBERS.map((m) => ({
            id: m.id,
            name: m.name,
            email: m.email,
            role: m.roleBadge,
            tier: m.tier,
          }));
    const selectedAccount =
      ownerAccounts.find((a) => a.id === selectedOwnerId) || ownerAccounts[0];

    return (
      <div className="mx-auto max-w-[520px] py-8 px-4">
        <main className="rounded-[26px] border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#101b33] px-5 sm:px-6 py-7 shadow-[0_14px_38px_-12px_rgba(15,47,79,0.16)] space-y-5">
          <div className="space-y-2">
            <span className="inline-block rounded-full bg-[#0891b2]/12 dark:bg-cyan-500/20 px-3.5 py-1 text-[11px] font-extrabold tracking-wide text-[#0891b2] dark:text-cyan-300">
              HEALTH MATCH • OWNER PORTAL
            </span>
            <h1 className="font-display text-2xl font-extrabold text-[#0f2f4f] dark:text-white">
              {isClaimSetup
                ? isAr
                  ? 'تفعيل كلمة سر الإدارة لأول مرة'
                  : 'Set Admin Passcode (First Setup)'
                : isAr
                  ? 'دخول المالك وفريق الإدارة'
                  : 'Owner & Admin Login'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isClaimSetup
                ? isAr
                  ? 'اختر حسابك وحدد كلمة سر قوية (6 خانات أو أكثر) لتفعيل الصلاحية على هذا الجهاز.'
                  : 'Select your account and set a passcode (6+ characters) to activate admin access.'
                : isAr
                  ? 'اختر اسمك وإيميلك من القائمة أدناه ثم أدخل كلمة السر للدخول إلى لوحة الإدارة.'
                  : 'Select your name and email below, then enter your passcode to sign in.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
            {/* Selectable Owner / Team Member Account Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200">
                  {isAr ? 'اختر حسابك (الاسم والإيميل)' : 'Choose Your Account'}
                </span>
                <span className="text-[11px] font-bold text-[#0891b2] dark:text-cyan-300">
                  {ownerAccounts.length} {isAr ? 'حسابات معتمدة' : 'accounts'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label={isAr ? 'حسابات فريق الإدارة' : 'Management accounts'}>
                {ownerAccounts.map((acc) => {
                  const isSelected = selectedAccount?.id === acc.id;
                  const isExec = acc.tier === 'executive';
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        playHapticFeedback('tap');
                        setSelectedOwnerId(acc.id);
                        try {
                          window.localStorage.setItem('hm_selected_owner_id', acc.id);
                        } catch {
                          // Ignore storage errors
                        }
                        if (authError) setAuthError(null);
                        focusPasscodeField(false);
                      }}
                      className={`text-start rounded-2xl border p-3 transition-all flex items-center gap-2.5 ${
                        isExec ? 'sm:col-span-2' : ''
                      } ${
                        isSelected
                          ? isExec
                            ? 'border-amber-400 dark:border-amber-400/80 bg-gradient-to-l from-amber-50 via-[#ecfeff] to-white dark:from-amber-950/35 dark:via-[#122645] dark:to-[#101b33] ring-2 ring-amber-300/60 dark:ring-amber-500/35 shadow-sm'
                            : 'border-[#0891b2] dark:border-cyan-400 bg-[#ecfeff] dark:bg-cyan-950/40 ring-2 ring-cyan-200/70 dark:ring-cyan-500/30 shadow-sm'
                          : 'border-sky-100 dark:border-slate-700 bg-[#f7fcff] dark:bg-[#0b1326] hover:border-sky-300 dark:hover:border-slate-500'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold shrink-0 ${
                          isExec
                            ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-xs'
                            : isSelected
                              ? 'bg-gradient-to-br from-[#0891b2] to-[#10b981] text-white'
                              : 'bg-sky-100 dark:bg-slate-800 text-[#0f2f4f] dark:text-slate-200'
                        }`}
                      >
                        {acc.name.trim().charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold text-[#0f2f4f] dark:text-white truncate">
                            {acc.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isExec
                                ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                                : 'bg-sky-100/90 text-[#0e7490] dark:bg-slate-800 dark:text-cyan-300'
                            }`}
                          >
                            {acc.role}
                          </span>
                        </div>
                        <p
                          dir="ltr"
                          className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5"
                        >
                          {acc.email}
                        </p>
                      </div>
                      {isSelected && (
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            isExec ? 'text-amber-600 dark:text-amber-300' : 'text-[#0891b2] dark:text-cyan-300'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedAccount && (
                <div className="rounded-xl border border-sky-200/80 dark:border-slate-700 bg-[#f0fdfa] dark:bg-[#0d1c33] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#0f2f4f] dark:text-slate-200">
                    {isAr ? 'الدخول باسم:' : 'Signing in as:'}{' '}
                    <strong className="text-[#0891b2] dark:text-cyan-300">
                      {selectedAccount.name} ({selectedAccount.role})
                    </strong>
                  </span>
                  <span dir="ltr" className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                    {selectedAccount.email}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <label
                  htmlFor="adminPass"
                  className="text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200"
                >
                  {isAr ? 'كلمة سر الإدارة' : 'Admin Passcode'}
                </label>
                {passcodeInput.length > 0 && (
                  <span
                    className={`text-[11px] font-bold font-mono tabular-nums ${
                      normalizePasscodeDigits(passcodeInput).length < 6
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {normalizePasscodeDigits(passcodeInput).length}{' '}
                    {isAr ? 'خانات' : 'chars'}
                  </span>
                )}
              </div>

              <div className="relative">
                <input
                  ref={passcodeInputRef}
                  id="adminPass"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  dir="ltr"
                  aria-invalid={Boolean(authError)}
                  aria-describedby={authError ? 'adminPass-error' : 'adminPass-hint'}
                  value={passcodeInput}
                  onKeyUp={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                  onKeyDown={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                  onBlur={() => setCapsLockOn(false)}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="•••••••••"
                  className={`w-full rounded-[14px] border-[1.5px] py-3.5 pl-24 pr-10 text-center text-lg font-mono tracking-[3px] text-[#0f2f4f] dark:text-white focus:outline-none min-h-[52px] transition-colors ${
                    authError
                      ? 'border-rose-400 dark:border-rose-500 bg-[#FFF5F7] dark:bg-rose-950/25 focus:border-rose-500 focus:ring-2 focus:ring-rose-200/70 dark:focus:ring-rose-500/30'
                      : 'border-sky-200 dark:border-slate-600 bg-[#f7fcff] dark:bg-[#0b1326] focus:border-[#0891b2] focus:bg-white dark:focus:bg-[#0f1c36]'
                  }`}
                />

                {passcodeInput.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAndRetry}
                    aria-label={isAr ? 'مسح كلمة السر' : 'Clear passcode'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={
                    showPasscode
                      ? isAr
                        ? 'إخفاء كلمة السر'
                        : 'Hide passcode'
                      : isAr
                        ? 'إظهار كلمة السر'
                        : 'Show passcode'
                  }
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-extrabold text-[#0891b2] dark:text-cyan-300 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {showPasscode ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إخفاء' : 'Hide'}</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إظهار' : 'Show'}</span>
                    </>
                  )}
                </button>
              </div>

              <div id="adminPass-hint" className="space-y-1 px-1">
                {capsLockOn && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isAr
                        ? 'تنبيه: زر الحروف الكبيرة (Caps Lock) مفعّل.'
                        : 'Caps Lock is currently turned on.'}
                    </span>
                  </p>
                )}
                {/[٠-٩۰-۹]/.test(passcodeInput) && (
                  <p className="text-[11px] font-semibold text-[#0891b2] dark:text-cyan-300">
                    {isAr
                      ? 'تم اكتشاف أرقام عربية — سيتم تحويلها تلقائياً إلى أرقام إنجليزية عند الدخول.'
                      : 'Arabic digits detected — they will be converted automatically on submit.'}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2.5 px-1 cursor-pointer select-none text-xs font-bold text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="h-4 w-4 accent-[#0891b2] rounded"
              />
              <span>
                {isAr
                  ? 'تفعيل صلاحية الإدارة بشكل دائم على هذا الهاتف (30 يوماً)'
                  : 'Keep admin activated on this device (30 days)'}
              </span>
            </label>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[14px] bg-gradient-to-l from-[#0891b2] via-[#0d9488] to-[#10b981] py-3.5 text-base font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(8,145,178,0.45)] hover:brightness-105 active:scale-[0.99] transition-all min-h-[52px] disabled:opacity-60"
            >
              {authSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isAr ? 'جاري التحقق...' : 'Verifying...'}</span>
                </>
              ) : (
                <span>{isAr ? 'تفعيل ودخول الإدارة' : 'Activate & Enter Admin'}</span>
              )}
            </button>

            {authSuccess && (
              <div
                role="status"
                className="rounded-xl bg-[#ECFDF3] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 px-3.5 py-2.5 text-center text-xs sm:text-sm font-bold text-[#15803D] dark:text-emerald-200 inline-flex w-full items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{authSuccess}</span>
              </div>
            )}

            {authError && (
              <div
                id="adminPass-error"
                role="alert"
                className="rounded-xl bg-[#FFF1F3] dark:bg-rose-950/45 border border-rose-300 dark:border-rose-700/60 p-3.5 text-xs space-y-2.5 text-[#9F1239] dark:text-rose-100"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#C81E3A] dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 text-start">
                    <p className="font-extrabold text-[#C81E3A] dark:text-rose-200">
                      {authError.title}
                    </p>
                    <p className="leading-relaxed opacity-90">{authError.detail}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {authError.kind === 'timeout' ||
                  authError.kind === 'network' ||
                  authError.kind === 'server' ? (
                    <button
                      type="button"
                      disabled={authSubmitting}
                      onClick={() => void performAuthAttempt()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E3A] hover:bg-rose-700 px-3 py-1.5 text-[11px] font-extrabold text-white transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إعادة المحاولة الآن' : 'Retry Now'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleClearAndRetry}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E3A] hover:bg-rose-700 px-3 py-1.5 text-[11px] font-extrabold text-white transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isAr ? 'مسح وإعادة الإدخال' : 'Clear & Try Again'}</span>
                    </button>
                  )}

                  {!showPasscode && passcodeInput.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasscode(true);
                        focusPasscodeField(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#0b1326] px-3 py-1.5 text-[11px] font-bold text-[#9F1239] dark:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إظهار ما كتبته' : 'Reveal Input'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </form>

          <div className="flex items-center justify-between gap-3 border-t border-sky-100 dark:border-slate-700 pt-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs font-bold text-[#0f2f4f] dark:text-slate-300 hover:text-[#0891b2] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.admin.backToAppBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchAdminStatus(adminToken)}
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0891b2] inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isAr ? 'إعادة فحص الخادم' : 'Recheck server'}</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  const activePromosCount = promotions.filter((p) => p.active !== false).length;

  return (
    <div className="space-y-8 pb-16">
      {/* Owner Header & Full Export Bar */}
      <div className="rounded-3xl border border-sky-200/80 dark:border-slate-700 bg-gradient-to-l from-[#e6f9f8] via-white to-[#ecfeff] dark:from-[#162544] dark:via-[#0f172a] dark:to-[#10203a] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hm-shadow-card">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#0891b2] dark:text-cyan-300">
            <LayoutDashboard className="w-4 h-4" />
            <span>{t.admin.headerKicker}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300/70 dark:border-emerald-700/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              <span>{isAr ? 'مفعّلة على هذا الجهاز' : 'Active on this device'}</span>
            </span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] dark:text-sky-50">
            {t.admin.headerTitle}
          </h1>
          {status?.member && (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-cyan-200/80 dark:border-cyan-700/60 bg-white/90 dark:bg-[#0b1326] px-3 py-1.5 text-xs">
              <span className="font-extrabold text-[#0f2f4f] dark:text-white">
                {isAr ? `أهلاً ${status.member.name}` : `Welcome, ${status.member.name}`}
              </span>
              <span className="rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 px-2 py-0.5 text-[10px] font-bold">
                {status.member.role}
              </span>
              <span dir="ltr" className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {status.member.email}
              </span>
            </div>
          )}
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85">
            {t.admin.headerDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!overview}
            onClick={handleExportFullExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#10b981] to-[#0ea5e9] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.45)] hover:-translate-y-0.5 transition-all min-h-[44px] disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t.admin.exportExcel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              const directUrl = `${window.location.origin}/#admin`;
              void navigator.clipboard?.writeText(directUrl).catch(() => {});
              setCopiedOwnerLink(true);
              setFeedback({
                type: 'ok',
                text: isAr
                  ? 'تم نسخ رابط إدارة المالك المباشر — أي شخص يفتحه ويدخل كلمة المرور يتحكم فوراً.'
                  : 'Direct owner link copied.',
              });
              window.setTimeout(() => setCopiedOwnerLink(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0f2f4f]/25 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[44px]"
          >
            {copiedOwnerLink ? (
              <Check className="w-4 h-4 text-[#10b981]" />
            ) : (
              <Copy className="w-4 h-4 text-[#0f2f4f] dark:text-slate-300" />
            )}
            <span>{copiedOwnerLink ? t.admin.copiedLink : t.admin.copyOwnerLink}</span>
          </button>

          <button
            type="button"
            disabled={loadingOverview}
            onClick={() => {
              if (adminToken) {
                void fetchOverview(adminToken);
                void fetchMaintenanceSettings();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[44px]"
          >
            <RefreshCw className={`w-4 h-4 ${loadingOverview || loadingMaintenance ? 'animate-spin' : ''}`} />
            <span>{t.admin.refreshData}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('home');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2.5 text-xs font-bold text-white shadow-sm min-h-[44px]"
          >
            <span>{t.admin.backToStore}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onSetAdminToken(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-red-400 hover:text-red-700 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.admin.logout}</span>
          </button>
        </div>
      </div>

      {/* Quick-Action Control Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: isAr ? 'الشعار واللوجو' : 'Logo & Slogan',
            action: () => {
              document
                .getElementById('admin-branding-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
          },
          {
            label: isAr ? 'إدارة العروض والإعلانات' : 'Offers & Ads',
            action: () => setOwnerTab('promotions'),
          },
          {
            label: isAr ? 'الفيديوهات والموسيقى' : 'Videos & Audio',
            action: () => setOwnerTab('videos'),
          },
          {
            label: isAr ? 'إدارة الطلبات والتنبيهات' : 'Orders & Alerts',
            action: () => setOwnerTab('orders'),
          },
        ].map((tile) => (
          <button
            key={tile.label}
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              tile.action();
            }}
            className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#101b33] hover:border-[#0891b2] hover:bg-[#ecfeff]/60 dark:hover:bg-[#172747] px-4 py-3.5 text-center text-xs sm:text-sm font-extrabold text-[#0f2f4f] dark:text-slate-100 transition-colors min-h-[48px] hm-shadow-card"
          >
            {tile.label}
          </button>
        ))}
      </div>

      {/* Live Last Updated Badge & KPI Stats Counters (with Skeleton Loading) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-[#0891b2]" />
            <span>{isAr ? 'مؤشرات الأداء الحية — HEALTH MATCH' : 'Live Admin KPI Stats'}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#cffafe] dark:bg-[#1e293b] border border-sky-200/70 dark:border-slate-600/60 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5 text-[#0891b2] dark:text-emerald-400" />
            <span>
              {isAr ? 'آخر تحديث:' : 'Last updated:'}{' '}
              {lastRefreshedAt ||
                (loadedAppSettings?.updatedAt
                  ? new Date(loadedAppSettings.updatedAt).toLocaleString('ar-EG', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })
                  : isAr
                    ? 'جاري المزامنة...'
                    : 'Syncing...')}
            </span>
          </div>
        </div>

        {loadingOverview && !overview ? (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" aria-busy="true">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-white dark:bg-[#0f172a] p-4 space-y-2.5 animate-pulse"
              >
                <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-700/80" />
                <div className="h-7 w-14 rounded bg-slate-200 dark:bg-sky-700/70" />
                <div className="h-2.5 w-24 rounded bg-slate-100 dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        ) : (
          (() => {
            const seasonStatusLabel =
              ramadanSectionEnabled && newYearSectionEnabled
                ? isAr
                  ? 'رمضان + رأس السنة'
                  : 'Ramadan + New Year'
                : ramadanSectionEnabled
                  ? isAr
                    ? 'موسم رمضان'
                    : 'Ramadan'
                  : newYearSectionEnabled
                    ? isAr
                      ? 'رأس السنة'
                      : 'New Year'
                    : isAr
                      ? 'الوضع العادي'
                      : 'Standard';

            let scansTodayCount = 0;
            try {
              const rawScans = window.localStorage.getItem('health_match_scan_history_v1');
              const parsed = rawScans ? JSON.parse(rawScans) : [];
              if (Array.isArray(parsed)) {
                const todayStr = new Date().toISOString().slice(0, 10);
                scansTodayCount = parsed.filter((e) => {
                  const ts = typeof e?.scannedAt === 'string' ? e.scannedAt : e?.createdAt;
                  return typeof ts === 'string' && ts.startsWith(todayStr);
                }).length;
              }
            } catch {
              scansTodayCount = 0;
            }

            return (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-4 hm-shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-sky-300">
                    <Package className="w-3.5 h-3.5 text-[#0891b2]" />
                    <span>{isAr ? 'عدد المنتجات' : 'Products'}</span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#0f2f4f] dark:text-white tabular-nums mt-1">
                    {PRODUCTS_CATALOG.length}
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {isAr ? 'كتالوج مفحوص للحساسية' : 'Allergen-indexed catalog'}
                  </div>
                </div>

                <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-4 hm-shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-sky-300">
                    <ScanLine className="w-3.5 h-3.5 text-[#0891b2]" />
                    <span>{isAr ? 'عمليات الفحص اليوم' : 'Scans Today'}</span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#0891b2] tabular-nums mt-1">
                    {scansTodayCount}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-sky-300/80 mt-0.5">
                    {isAr ? 'محدّث لحظياً' : 'Live count'}
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-200/90 dark:border-amber-700/60 bg-[#f0f9ff] dark:bg-[#152538] p-4 hm-shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                    <Sparkles className="w-3.5 h-3.5 text-[#B68D3E]" />
                    <span>{isAr ? 'حالة الموسم الحالي' : 'Active Season'}</span>
                  </div>
                  <div className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-amber-100 mt-1.5 truncate">
                    {seasonStatusLabel}
                  </div>
                  <div className="text-[10px] font-semibold text-amber-800 dark:text-amber-300/90 mt-0.5">
                    {maintenanceSource === 'supabase' ? 'Supabase Live' : 'Local Sync'}
                  </div>
                </div>

                <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-4 hm-shadow-card">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-sky-300">
                    <Users className="w-3.5 h-3.5 text-[#0f2f4f] dark:text-sky-300" />
                    <span>{isAr ? 'الأعضاء المسجلون' : 'Registrations'}</span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#0f2f4f] dark:text-white tabular-nums mt-1">
                    {overview?.summary.totalRegistrations ?? 0}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-sky-300/80 mt-0.5">
                    {isAr ? `${overview?.summary.activePromotions ?? 0} عرض نشط` : 'Registered users'}
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-4 hm-shadow-card col-span-2 lg:col-span-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-sky-300">
                    <Truck className="w-3.5 h-3.5 text-[#10b981]" />
                    <span>{isAr ? 'إجمالي الطلبات' : 'Orders'}</span>
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#10b981] dark:text-emerald-300 tabular-nums mt-1">
                    {overview?.summary.totalOrders ?? 0}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-sky-300/80 mt-0.5">
                    {isAr
                      ? `${overview?.summary.totalRevenueEgp ?? 0} ج.م`
                      : `${overview?.summary.totalRevenueEgp ?? 0} EGP`}
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>

      {/* App Settings, Maintenance Mode & Default Language Section (app_settings id = 1) */}
      <form
        onSubmit={handleSaveMaintenanceSettings}
        className={`rounded-3xl border bg-white dark:bg-[#0f172a] p-5 sm:p-6 space-y-5 hm-shadow-card transition-colors ${
          isMaintenance
            ? 'border-red-200 dark:border-red-800/60 bg-gradient-to-l from-red-50/40 via-white to-white dark:from-red-950/20 dark:via-[#0f172a] dark:to-[#0f172a]'
            : 'border-emerald-200/80 dark:border-slate-700 bg-gradient-to-l from-emerald-50/40 via-white to-white dark:from-emerald-950/20 dark:via-[#0f172a] dark:to-[#0f172a]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700/60 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shrink-0 ${
                isMaintenance
                  ? 'bg-gradient-to-br from-red-600 to-rose-500'
                  : 'bg-gradient-to-br from-[#10b981] to-[#0ea5e9]'
              }`}
            >
              {isMaintenance ? <Wrench className="w-5 h-5" /> : <Power className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f] dark:text-sky-50">
                  {t.admin.appSettingsTitle}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                    isMaintenance
                      ? 'bg-red-100 text-red-700 border border-red-200'
                      : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isMaintenance ? 'bg-red-600' : 'bg-emerald-600'
                    }`}
                  />
                  <span>
                    {isMaintenance
                      ? isAr
                        ? 'متوقف للتحديث'
                        : 'Maintenance'
                      : isAr
                        ? 'شغال'
                        : 'Online'}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300/80 mt-1">
                {t.admin.appSettingsBadge} ·{' '}
                <span dir="ltr" className="font-mono font-bold text-[#0f2f4f] dark:text-slate-100">
                  app_settings (id = 1)
                </span>{' '}
                {maintenanceSupabaseReady || maintenanceSource === 'supabase'
                  ? '· Supabase'
                  : isAr
                    ? '· متصل بالمخزن المحلي'
                    : '· Local Cache'}
              </p>
            </div>
          </div>

          {/* Clear Green/Red Toggle Switch */}
          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
            <span
              className={`text-xs font-extrabold whitespace-nowrap ${
                isMaintenance ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {isMaintenance
                ? t.admin.appStatusMaintenance
                : t.admin.appStatusActive}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isMaintenance}
              aria-label={
                isMaintenance ? t.admin.deactivateMaintenanceBtn : t.admin.activateMaintenanceBtn
              }
              onClick={() => {
                playHapticFeedback('tap');
                setIsMaintenance((prev) => !prev);
                setMaintenanceNotice(null);
              }}
              className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                isMaintenance
                  ? 'bg-red-600 focus:ring-red-500'
                  : 'bg-emerald-600 focus:ring-emerald-500'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                  isMaintenance ? '-translate-x-8' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* App Default Language Control inside App Settings */}
        <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-[#f0fdfb] dark:bg-[#15223e] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label
                htmlFor="admin-default-language"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#0f2f4f] dark:text-sky-50"
              >
                <Globe className="w-4 h-4 text-[#0891b2]" />
                <span>{t.admin.defaultLanguageLabel}</span>
              </label>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300/80 mt-0.5">
                {t.admin.defaultLanguageHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setDefaultLanguage('ar');
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold border ${
                  defaultLanguage === 'ar'
                    ? 'border-[#0891b2] bg-[#0891b2] text-white'
                    : 'border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0f172a] text-[#0f2f4f] dark:text-slate-100'
                }`}
              >
                العربية (RTL)
              </button>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setDefaultLanguage('en');
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold border ${
                  defaultLanguage === 'en'
                    ? 'border-[#0f2f4f] bg-[#0f2f4f] text-white'
                    : 'border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0f172a] text-[#0f2f4f] dark:text-slate-100'
                }`}
              >
                English (LTR)
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
            <select
              id="admin-default-language"
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value)}
              className="flex-1 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0f172a] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#0f2f4f] dark:text-sky-50 focus:border-[#0891b2] focus:outline-none min-h-[44px]"
            >
              {WORLD_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.nativeName} — {getLocalizedLanguageName(item, lang)} ({item.code.toUpperCase()} ·{' '}
                  {item.dir.toUpperCase()})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setLanguage(defaultLanguage, { manual: false });
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-300 dark:border-slate-600 bg-[#ecfeff] dark:bg-[#0f172a] px-4 py-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] min-h-[44px] whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#0891b2]" />
              <span>{t.admin.applyDefaultNow}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-9">
            <label
              htmlFor="admin-maintenance-message"
              className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5"
            >
              {t.admin.maintenanceMessageLabel}
            </label>
            <input
              id="admin-maintenance-message"
              type="text"
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              placeholder={t.admin.maintenancePlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-[#f8fafc] dark:bg-[#15223e] px-4 py-3 text-sm text-[#0f172a] dark:text-sky-50 focus:border-[#0f2f4f] focus:bg-white focus:outline-none min-h-[46px]"
            />
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={savingMaintenance}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm transition-all min-h-[46px] disabled:opacity-60 ${
                isMaintenance
                  ? 'bg-gradient-to-l from-red-600 to-rose-500 hover:opacity-95'
                  : 'bg-gradient-to-l from-[#10b981] to-[#0ea5e9] hover:opacity-95'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>
                {savingMaintenance ? t.admin.savingAppSettingsBtn : t.admin.saveAppSettingsBtn}
              </span>
            </button>
          </div>
        </div>

        {maintenanceNotice && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 ${
              maintenanceNotice.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{maintenanceNotice.text}</span>
          </div>
        )}
      </form>

      {/* Brand Identity: Logo & Slogan Manager (إدارة الشعار واللوجو) */}
      <div id="admin-branding-section" className="scroll-mt-20">
        <AdminBrandingManagerSection
          adminToken={adminToken}
          initialSettings={loadedAppSettings}
          onAuthExpired={() => onSetAdminToken(null)}
          onSettingsSaved={(updatedSettings) => {
            setLoadedAppSettings(updatedSettings);
            onAppSettingsUpdated?.(updatedSettings);
          }}
        />
      </div>

      {/* Background Music Management Section (إدارة موسيقى التطبيق) */}
      <AdminMusicManagerSection
        adminToken={adminToken}
        initialSettings={loadedAppSettings}
        onAuthExpired={() => onSetAdminToken(null)}
        onSettingsSaved={(updatedSettings) => {
          setLoadedAppSettings(updatedSettings);
          onAppSettingsUpdated?.(updatedSettings);
        }}
      />

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setOwnerTab('registrations')}
          className="text-start rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-gradient-to-l from-[#ECFDF5] to-white dark:from-emerald-950/30 dark:to-[#0f172a] p-4 sm:p-5 hover:border-[#10b981] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{t.admin.kpiRegistrations}</span>
            <Users className="w-4 h-4 text-[#10b981]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0f2f4f] dark:text-sky-50 tabular-nums mt-1.5">
            {registrations.length}
          </p>
          <p className="text-[11px] font-semibold text-[#10b981] mt-1 tabular-nums">
            {overview?.summary.totalPointsIssued || 0} {t.common.points}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('orders')}
          className="text-start rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-gradient-to-l from-[#cffafe] to-white dark:from-amber-950/20 dark:to-[#0f172a] p-4 sm:p-5 hover:border-[#0891b2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{t.admin.kpiOrders}</span>
            <Truck className="w-4 h-4 text-[#0891b2]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0891b2] tabular-nums mt-1.5">
            {orders.length}
          </p>
          <p className="text-[11px] font-semibold text-slate-600 dark:text-sky-300 mt-1 tabular-nums">
            {orders.reduce((sum, order) => sum + (order.itemsCount || 0), 0)}{' '}
            {lang === 'ar' ? 'منتج مطلوب' : 'items ordered'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('promotions')}
          className="text-start rounded-2xl border border-sky-200/70 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-4 sm:p-5 hover:border-[#0891b2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{t.admin.kpiPromotions}</span>
            <Megaphone className="w-4 h-4 text-[#0f2f4f] dark:text-sky-300" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0f2f4f] dark:text-sky-50 tabular-nums mt-1.5">
            {activePromosCount}
            <span className="text-base text-slate-400 font-normal"> / {promotions.length}</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-sky-300 mt-1">
            {overview?.subscriberCount || 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('reports')}
          className="text-start rounded-2xl border border-amber-200/80 dark:border-slate-700 bg-gradient-to-l from-[#FFFBEB] to-white dark:from-amber-950/20 dark:to-[#0f172a] p-4 sm:p-5 hover:border-amber-500 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{t.admin.kpiReports}</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display text-3xl font-extrabold text-amber-700 dark:text-amber-300 tabular-nums mt-1.5">
            {reports.length}
          </p>
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">
            {isAr ? 'مراجعة دقة المكونات' : 'Ingredient QA'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('governance')}
          className="col-span-2 md:col-span-1 text-start rounded-2xl border border-sky-300/80 dark:border-slate-700 bg-gradient-to-l from-[#cffafe] to-white dark:from-amber-950/25 dark:to-[#0f172a] p-4 sm:p-5 hover:border-[#0891b2] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{t.admin.tabGovernance}</span>
            <Network className="w-4 h-4 text-[#0891b2]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0891b2] tabular-nums mt-1.5">
            {MANAGEMENT_FLOW_MEMBERS.length}
          </p>
          <p className="text-[11px] font-semibold text-[#0f2f4f] dark:text-slate-300 mt-1">
            Group13 · 2027.3.0
          </p>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Owner Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200/70 dark:border-slate-700 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'registrations' as const, label: `${t.admin.tabRegistrations} (${registrations.length})`, Icon: Users },
            { id: 'orders' as const, label: `${t.admin.tabOrders} (${orders.length})`, Icon: ShoppingBag },
            { id: 'promotions' as const, label: `${t.admin.tabPromotions} (${promotions.length})`, Icon: Megaphone },
            { id: 'videos' as const, label: 'فيديوهات الإعلانات', Icon: Film },
            { id: 'ramadan' as const, label: 'إدارة عروض رمضان', Icon: MoonStar },
            { id: 'new_year' as const, label: 'إدارة عروض رأس السنة والكريسماس', Icon: Snowflake },
            { id: 'reports' as const, label: `${t.admin.tabReports} (${reports.length})`, Icon: AlertTriangle },
            { id: 'governance' as const, label: t.admin.tabGovernance, Icon: Network },
          ].map(({ id, label, Icon }) => {
            const active = ownerTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setOwnerTab(id);
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-all min-h-[42px] ${
                  active
                    ? 'bg-[#0f2f4f] text-white shadow-sm'
                    : 'border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleExportTabCsv(ownerTab)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#ECFDF5] px-3.5 py-2 text-xs font-extrabold text-[#10b981] hover:bg-emerald-100 min-h-[40px]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.admin.exportSheetBtn}</span>
        </button>
      </div>

      {/* TAB 1: REGISTERED USERS */}
      {ownerTab === 'registrations' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f]">
                سجل العملاء المسجلين بالتطبيق ({filteredRegistrations.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                يظهر هنا كل عميل سجّل بياناته ونوع حساسيته والفرع المفضل وعدد نقاطه فور إتمام التسجيل.
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الموبايل أو الحساسية..."
                className="w-full rounded-xl border border-sky-200 bg-white pr-10 pl-3.5 py-2.5 text-xs sm:text-sm focus:border-[#0f2f4f] focus:outline-none min-h-[42px]"
              />
            </div>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-sky-200 bg-white p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0f2f4f]">
                {registrations.length === 0
                  ? 'لم يتم تسجيل عملاء جدد حتى الآن'
                  : 'لا توجد نتائج مطابقة لبحثك'}
              </p>
              <p className="text-xs text-slate-500">
                بمجرد إتمام أي عميل لصفحة التسجيل سيظهر ملفه الكامل هنا فوراً ويمكنك تصديره في الشيت.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRegistrations.map((reg) => (
                <article
                  key={reg.id}
                  className="rounded-2xl border border-sky-200/80 bg-white p-5 space-y-3 hm-shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f]">
                        {reg.name}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {reg.relation} · {reg.age} سنة · {reg.gender}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#ecfeff] border border-sky-200 px-2.5 py-1 text-xs font-extrabold text-[#0891b2] tabular-nums">
                        <Award className="w-3.5 h-3.5" />
                        <span>{reg.points} نقطة</span>
                      </span>
                      {confirmDeleteRegId === reg.id ? (
                        <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                          <span className="text-[11px] font-bold text-red-800">حذف؟</span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteRegId(null);
                              void handleDeleteRegistration(reg.id);
                            }}
                            className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-red-700"
                          >
                            نعم
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRegId(null)}
                            className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRegId(reg.id)}
                          aria-label={`حذف سجل ${reg.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 bg-[#f8fcff] rounded-xl p-3 border border-sky-100">
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
                      <span dir="ltr" className="font-mono font-bold">
                        {reg.phone || 'غير مسجل'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0f2f4f] shrink-0" />
                      <span className="truncate">
                        {reg.governorate || 'الإسكندرية'} — {reg.preferredBranch || 'غير محدد'}
                      </span>
                    </div>
                    {reg.loyaltyId && (
                      <div className="text-[11px] font-mono text-slate-600">
                        الولاء: <span className="font-bold text-[#0f2f4f]">{reg.loyaltyId}</span>
                      </div>
                    )}
                    {reg.medicalId && (
                      <div className="text-[11px] font-mono text-slate-600">
                        الطوارئ: <span className="font-bold text-[#0f2f4f]">{reg.medicalId}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {reg.allergies.length > 0 ? (
                      reg.allergies.map((key) => (
                        <span
                          key={key}
                          className="rounded-lg bg-[#ECFDF5] border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#10b981]"
                        >
                          {formatAllergyLabel(key)}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-400">بدون حساسية محددة</span>
                    )}
                  </div>

                  {reg.emergencyNote && (
                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                      ملاحظة الطوارئ: {reg.emergencyNote}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-sky-50">
                    <span>تاريخ التسجيل: {formatDateTimeAr(reg.registeredAt)}</span>
                    <span>آخر تحديث: {formatDateTimeAr(reg.updatedAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: DELIVERY ORDERS */}
      {ownerTab === 'orders' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f]">
              طلبات الدليفري والاستلام ({orders.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              متابعة الطلبات المؤكدة من جميع الفروع وتحديث مرحلة تجهيز الطلب وتوصيله.
            </p>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-sky-200 bg-white p-10 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0f2f4f]">
                لا توجد طلبات مسجلة بعد
              </p>
              <p className="text-xs text-slate-500">
                عند تأكيد أي عميل لطلب دليفري أو استلام من الفرع سيظهر هنا وتُحسب قيمته في الشيت تلقائياً.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-sky-200/80 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hm-shadow-card"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-extrabold text-[#0f2f4f]">#{order.id}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-bold text-[#0891b2]">{order.branchName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="rounded-lg bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#10b981]">
                        {ORDER_STAGES[order.stageIndex] || ORDER_STAGES[0]}
                      </span>
                    </div>
                    <p className="font-display text-base font-extrabold text-[#0f172a]">
                      {order.customerName} ·{' '}
                      <span dir="ltr" className="font-mono text-sm text-[#0f2f4f]">
                        {order.customerPhone}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600">
                      {order.fulfillmentType === 'pickup' ? 'استلام من الفرع' : `${order.area} — ${order.address}`}
                    </p>
                    {order.itemsSummary.length > 0 && (
                      <p className="text-xs text-slate-500 truncate">
                        المنتجات ({order.itemsCount}): {order.itemsSummary.join(' · ')}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">{formatDateTimeAr(order.createdAt)}</p>
                  </div>

                  <div className="flex items-center justify-between lg:flex-col lg:items-end gap-3 shrink-0">
                    <div className="text-left">
                      <div className="font-display text-base font-extrabold text-[#0f2f4f] tabular-nums">
                        {order.itemsCount} {lang === 'ar' ? 'منتجات' : 'items'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {order.paymentMethod === 'card' ? 'بطاقة بنكية' : 'دفع عند الاستلام'}
                      </div>
                    </div>

                    {order.stageIndex < 3 && (
                      <button
                        type="button"
                        disabled={advancingOrderId === order.id}
                        onClick={() => void handleAdvanceOrderStage(order)}
                        className="rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 min-h-[38px] disabled:opacity-60"
                      >
                        {advancingOrderId === order.id
                          ? 'جاري التحديث...'
                          : `ترقية إلى: ${ORDER_STAGES[order.stageIndex + 1]}`}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: COMPANY PROMOTIONS */}
      {ownerTab === 'promotions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form: Add Company Promotional Offer */}
          <form
            onSubmit={handleCreatePromotion}
            className="lg:col-span-6 rounded-3xl border border-sky-200/70 bg-white p-6 md:p-8 space-y-5 shadow-[0_8px_28px_-12px_rgba(8,145,178,0.12)]"
          >
            <div className="flex items-center gap-2 border-b border-sky-100 pb-4">
              <Megaphone className="w-5 h-5 text-[#0891b2]" />
              <h2 className="font-display text-lg font-extrabold text-[#0f2f4f]">
                إضافة إعلان أو عرض ترويجي لشركة
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                  الشركة المعلنة
                </label>
                <select
                  value={selectedBrandId}
                  onChange={(e) => setSelectedBrandId(e.target.value)}
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  {BRANDS_DIRECTORY.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                  <option value="custom">شركة أخرى (اسم مخصص)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                  كود الخصم الترويجي
                </label>
                <input
                  type="text"
                  required
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="مثال: GALAXY25"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm font-mono uppercase min-h-[44px]"
                />
              </div>
            </div>

            {selectedBrandId === 'custom' && (
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                  اسم الشركة المخصص
                </label>
                <input
                  type="text"
                  required
                  value={customCompanyName}
                  onChange={(e) => setCustomCompanyName(e.target.value)}
                  placeholder="مثال: شركة النيل للأغذية الصحية"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
            )}

            <div className="space-y-2 rounded-2xl border border-sky-200/80 bg-gradient-to-l from-[#ecfeff] to-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#0f2f4f]">
                  نسبة الخصم (%) — اختياري
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 10, 15, 25, 30].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setDiscountPercent(pct);
                        setSeasonLabel(
                          pct > 0
                            ? `عرض ترويجي حصري · خصم ${pct}%`
                            : 'إعلان شركة معتمد · منتجات مختارة'
                        );
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-all ${
                        discountPercent === pct
                          ? 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white'
                          : 'border border-sky-200 bg-white text-[#0f2f4f] hover:border-[#0891b2]'
                      }`}
                    >
                      {pct === 0 ? 'بدون خصم' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                    setDiscountPercent(val);
                  }}
                  className="w-24 rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm font-mono font-bold tabular-nums min-h-[42px]"
                />
                <p className="text-xs font-semibold leading-relaxed text-slate-700">
                  {discountPercent >= 25 ? (
                    <span className="text-[#10b981] font-bold">
                      سيتم إرسال إشعار دفع (Push Notification) فوري للمستخدمين عند النشر.
                    </span>
                  ) : (
                    <span>يمكنك نشر إعلان شركة مباشر أو تحديد نسبة خصم اختيارية.</span>
                  )}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                وسم الإعلان / الفئة
              </label>
              <input
                type="text"
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                placeholder="مثال: تشكيلة المراعي ولبنيتا الطازجة"
                className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                العنوان الرئيسي للبنر
              </label>
              <input
                type="text"
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="مثال: منتجات شركة المراعي الخالية من اللاكتوز متوفرة الآن"
                className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                وصف الإعلان وتفاصيله
              </label>
              <textarea
                required
                rows={3}
                value={subtext}
                onChange={(e) => setSubtext(e.target.value)}
                placeholder="اكتب تفاصيل منتجات الشركة وميزة التوصيل السريع من الفروع..."
                className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                نص الإعلان الصوتي (اختياري)
              </label>
              <input
                type="text"
                value={voiceScript}
                onChange={(e) => setVoiceScript(e.target.value)}
                placeholder="مثال: إعلان شركة المراعي في هيلث ماتش..."
                className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                  نص زر الإجراء
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="تسوق العرض الآن"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] mb-1.5">
                  وجهة الزر عند الضغط
                </label>
                <select
                  value={targetTab}
                  onChange={(e) => setTargetTab(e.target.value as AppTab)}
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="home">تصفية منتجات الشركة بالرئيسية</option>
                  <option value="branches">خريطة الفروع الـ 24</option>
                  <option value="scanner">الماسح الضوئي للمكونات</option>
                  <option value="wellness">ركن الصحة والوصفات</option>
                </select>
              </div>
            </div>

            {/* Real Video Ad Upload / Direct URL (Priority 1) */}
            <div className="rounded-2xl border border-sky-200/80 bg-[#f0fdfa] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f2f4f]">
                    <Film className="w-4 h-4 text-[#0891b2]" />
                    <span>فيديو الإعلان الحقيقي (الأولوية الأولى في العرض)</span>
                  </label>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    يُعرض الفيديو مباشرة للمستخدمين بدلاً من الصورة الجاهزة عند إضافته أو رفعه.
                  </p>
                </div>

                <input
                  ref={promoVideoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                  onChange={(e) => void handleUploadPromoVideo(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPromoVideo}
                  onClick={() => promoVideoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:brightness-105 min-h-[38px] disabled:opacity-60"
                >
                  {uploadingPromoVideo ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>
                    {uploadingPromoVideo
                      ? `جاري الرفع ${promoVideoProgress ?? 0}%`
                      : 'رفع فيديو (MP4 / WebM)'}
                  </span>
                </button>
              </div>

              {uploadingPromoVideo && promoVideoProgress !== null && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#0f2f4f]">
                    <span>جاري رفع الفيديو إلى Supabase Storage...</span>
                    <span dir="ltr" className="font-mono tabular-nums">{promoVideoProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#0891b2] to-[#10b981] transition-all duration-150"
                      style={{ width: `${promoVideoProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  dir="ltr"
                  value={promoVideoUrl}
                  onChange={(e) => setPromoVideoUrl(e.target.value)}
                  placeholder="https://...mp4 (رابط فيديو مباشر أو مرفوع)"
                  className="w-full rounded-xl border border-sky-200 bg-white pl-9 pr-9 py-2.5 text-xs font-mono text-[#0f2f4f] focus:border-[#0891b2] focus:outline-none min-h-[42px]"
                />
                {promoVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setPromoVideoUrl('')}
                    aria-label="إزالة رابط الفيديو"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {promoVideoUrl.trim() && (
                <div className="overflow-hidden rounded-xl border border-sky-200/80 bg-black aspect-video">
                  <video
                    src={promoVideoUrl.trim()}
                    poster={
                      imageMode === 'custom'
                        ? customImageUrl.trim() || undefined
                        : imageMode === 'preset'
                          ? selectedPresetImage
                          : undefined
                    }
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            {/* Optional Poster / Fallback Image Selection */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#0f2f4f]">
                  صورة الغلاف / البديل الاحتياطي (اختياري عند وجود فيديو)
                </label>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setImageMode('none')}
                    className={`font-semibold ${
                      imageMode === 'none' ? 'text-[#0891b2] underline' : 'text-slate-500'
                    }`}
                  >
                    بدون صورة غلاف
                  </button>
                  <span className="text-sky-200">|</span>
                  <button
                    type="button"
                    onClick={() => setImageMode('preset')}
                    className={`font-semibold ${
                      imageMode === 'preset' ? 'text-[#0891b2] underline' : 'text-slate-500'
                    }`}
                  >
                    صور المعرض المعتمدة
                  </button>
                  <span className="text-sky-200">|</span>
                  <button
                    type="button"
                    onClick={() => setImageMode('custom')}
                    className={`font-semibold ${
                      imageMode === 'custom' ? 'text-[#0891b2] underline' : 'text-slate-500'
                    }`}
                  >
                    رابط صورة HTTPS
                  </button>
                </div>
              </div>

              {imageMode === 'none' ? (
                <p className="rounded-xl border border-dashed border-sky-200 bg-[#f8fcff] px-3 py-2 text-[11px] text-slate-600">
                  {promoVideoUrl.trim()
                    ? 'سيظهر الفيديو الحقيقي فقط دون استبداله بأي صورة جاهزة.'
                    : 'اختياري: يمكنك إضافة صورة غلاف احتياطية أو الاكتفاء برفع فيديو للإعلان.'}
                </p>
              ) : imageMode === 'preset' ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {CURATED_ASSET_IMAGES.map((img) => {
                    const selected = selectedPresetImage === img.url;
                    return (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          setSelectedPresetImage(img.url);
                        }}
                        className={`rounded-xl overflow-hidden border text-right transition-all ${
                          selected
                            ? 'border-[#0891b2] ring-2 ring-[#0891b2]/25'
                            : 'border-sky-200/70 hover:border-[#0d9488]'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.label}
                          className="w-full h-16 object-cover"
                        />
                        <span className="block p-1.5 text-[10px] font-medium text-[#0f2f4f] truncate">
                          {img.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="url"
                  dir="ltr"
                  value={customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                  placeholder="https://example.com/poster.jpg"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm font-mono min-h-[44px]"
                />
              )}
            </div>

            {/* Safe Allergies Tags */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0f2f4f]">
                آمن لملفات الحساسية التالية
              </label>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = safeAllergies.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleAllergy(cat.id)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold min-h-[36px] ${
                        active
                          ? 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white'
                          : 'border border-sky-200 bg-white text-[#0f2f4f]'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preview before Publish */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowPromoPreview((v) => !v)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0f2f4f]/25 bg-[#ecfeff] py-2.5 text-xs font-extrabold text-[#0f2f4f] hover:border-[#0f2f4f] transition-colors min-h-[42px]"
              >
                <Eye className="w-4 h-4" />
                <span>{showPromoPreview ? 'إخفاء المعاينة' : 'معاينة العرض قبل النشر'}</span>
              </button>

              {showPromoPreview && (
                <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-gradient-to-l from-[#f4fcff] to-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#0891b2]">
                      {customCompanyName.trim() ||
                        BRANDS_DIRECTORY.find((b) => b.id === selectedBrandId)?.name ||
                        'الشركة المعلنة'}
                    </span>
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                      معاينة قبل النشر
                    </span>
                  </div>
                  {promoVideoUrl.trim() ? (
                    <video
                      src={promoVideoUrl.trim()}
                      poster={
                        imageMode === 'custom'
                          ? customImageUrl.trim() || undefined
                          : imageMode === 'preset'
                            ? selectedPresetImage
                            : undefined
                      }
                      playsInline
                      controls
                      preload="metadata"
                      className="w-full h-40 rounded-xl object-cover bg-black"
                    />
                  ) : imageMode !== 'none' ? (
                    <img
                      src={imageMode === 'custom' ? customImageUrl.trim() : selectedPresetImage}
                      alt="معاينة الإعلان"
                      className="w-full h-36 rounded-xl object-cover bg-neutral-100"
                    />
                  ) : null}
                  <h4 className="font-display text-base font-extrabold text-[#0f2f4f]">
                    {headline.trim() || 'عنوان العرض الترويجي يظهر هنا'}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {subtext.trim() || 'وصف مختصر للعرض والمزايا الصحية سيظهر هنا للمستخدمين.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#0f2f4f]">
                    <span>{seasonLabel}</span>
                    {promoCode.trim() && <span>· كود: {promoCode.trim()}</span>}
                    {discountPercent > 0 && (
                      <span className="font-bold text-[#0891b2]">· خصم {discountPercent}%</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] py-3.5 text-sm font-bold text-white shadow-sm hover:from-[#0e7490] hover:to-[#0891b2] transition-all min-h-[48px] disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'جاري النشر...' : 'نشر العرض في الصفحة الرئيسية'}</span>
            </button>
          </form>

          {/* Active & Stored Promotions List */}
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-neutral-900">
              العروض والإعلانات المحفوظة ({promotions.length})
            </h2>

            <div className="space-y-3">
              {promotions.map((promo) => {
                const isActive = promo.active !== false;
                const promoDiscount = promo.discountPercent || 0;
                return (
                  <article
                    key={promo.id}
                    className={`rounded-2xl border p-4 bg-white flex flex-col sm:flex-row gap-4 justify-between ${
                      isActive ? 'border-neutral-200' : 'border-neutral-200 bg-neutral-50 opacity-75'
                    }`}
                  >
                    <div className="flex gap-3.5 min-w-0 flex-1">
                      {promo.videoUrl ? (
                        <video
                          src={promo.videoUrl}
                          poster={promo.image || undefined}
                          playsInline
                          controls
                          preload="metadata"
                          className="w-28 h-20 rounded-xl object-cover shrink-0 bg-black"
                        />
                      ) : (
                        <img
                          src={promo.image || '/src/assets/images/banner_safe_pantry_1795973251599.jpg'}
                          alt={promo.alt}
                          className="w-20 h-20 rounded-xl object-cover shrink-0 bg-neutral-100"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#0e7490]">{promo.sponsorLabel}</span>
                          {promo.videoUrl && (
                            <>
                              <span className="text-neutral-300">·</span>
                              <span className="inline-flex items-center gap-1 font-bold text-[#0f2f4f]">
                                <Film className="w-3.5 h-3.5 text-[#0891b2]" />
                                <span>إعلان فيديو</span>
                              </span>
                            </>
                          )}
                          <span className="text-neutral-300">·</span>
                          <span className={isActive ? 'text-emerald-700 font-semibold' : 'text-neutral-500'}>
                            {isActive ? 'نشط في الرئيسية' : 'متوقف مؤقتاً'}
                          </span>
                          {promoDiscount >= 25 && (
                            <>
                              <span className="text-neutral-300">·</span>
                              <span className="font-bold text-[#0891b2]">خصم {promoDiscount}%</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-sm font-bold text-neutral-900 line-clamp-2">
                          {promo.headline}
                        </h3>
                        <p className="text-xs text-neutral-600 font-mono">
                          كود: {promo.promoCode} · {promo.seasonLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                      {isActive && promoDiscount >= 25 && (
                        <button
                          type="button"
                          disabled={notifyingId === promo.id}
                          onClick={() => handleSendPushForPromotion(promo)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-3 py-2 text-xs font-bold text-white shadow-xs hover:from-[#0e7490] hover:to-[#0891b2] min-h-[38px] disabled:opacity-60"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>{notifyingId === promo.id ? 'جاري الإرسال...' : 'إرسال إشعار'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleActive(promo)}
                        aria-label={isActive ? 'إيقاف العرض مؤقتاً' : 'تفعيل العرض'}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:border-[#0e7490] min-h-[38px]"
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isActive ? 'إخفاء' : 'تفعيل'}</span>
                      </button>

                      {confirmDeletePromoId === promo.id ? (
                        <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1.5 min-h-[38px]">
                          <span className="text-[11px] font-bold text-red-800">تأكيد الحذف؟</span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeletePromoId(null);
                              void handleDeletePromotion(promo.id);
                            }}
                            className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-red-700"
                          >
                            نعم
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePromoId(null)}
                            className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePromoId(promo.id)}
                          aria-label={`حذف عرض ${promo.headline}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 min-h-[38px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PRODUCT ERROR REPORTS */}
      {ownerTab === 'reports' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f]">
              بلاغات أخطاء المنتجات والمكونات ({reports.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              البلاغات المرسلة من العملاء عبر زر &quot;بلّغ عن غلط&quot; لمراجعة مكونات المنتجات وتحديثها فوراً.
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-sky-200 bg-white p-10 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0f2f4f]">
                لا توجد بلاغات مسجلة حتى الآن
              </p>
              <p className="text-xs text-slate-500">
                أي بلاغ يرسله المستخدم من الماسح أو بطاقة المنتج سيظهر هنا مع إمكانية تصديره في الشيت.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-2xl border border-amber-200/80 bg-white p-5 space-y-2 hm-shadow-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5">
                        {report.id}
                      </span>
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0f2f4f]">
                        {report.itemName}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTimeAr(report.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-[#0891b2]">سبب البلاغ: {report.reason}</p>
                  {report.details && (
                    <p className="text-xs text-slate-700 leading-relaxed">{report.details}</p>
                  )}
                  {report.barcode && (
                    <p className="text-[11px] font-mono text-slate-500">
                      الباركود: {report.barcode}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3B: VIDEO ADVERTISEMENTS */}
      {ownerTab === 'videos' && (
        <AdminVideoAdsSection
          adminToken={adminToken}
          onVideoAdsChanged={() => {
            onVideoAdsUpdated?.();
          }}
          onAuthExpired={() => onSetAdminToken(null)}
        />
      )}

      {/* TAB 4B: RAMADAN SEASONAL OFFERS */}
      {ownerTab === 'ramadan' && (
        <AdminSeasonalOffersSection
          seasonType="ramadan"
          adminToken={adminToken}
          sectionEnabled={ramadanSectionEnabled}
          onToggleSectionEnabled={(nextEnabled) =>
            handleToggleSeasonVisibility('ramadan', nextEnabled)
          }
          onOffersChanged={() => {
            onSeasonalOffersUpdated?.();
          }}
          onAuthExpired={() => onSetAdminToken(null)}
        />
      )}

      {/* TAB 4C: NEW YEAR & CHRISTMAS SEASONAL OFFERS */}
      {ownerTab === 'new_year' && (
        <AdminSeasonalOffersSection
          seasonType="new_year"
          adminToken={adminToken}
          sectionEnabled={newYearSectionEnabled}
          onToggleSectionEnabled={(nextEnabled) =>
            handleToggleSeasonVisibility('new_year', nextEnabled)
          }
          onOffersChanged={() => {
            onSeasonalOffersUpdated?.();
          }}
          onAuthExpired={() => onSetAdminToken(null)}
        />
      )}

      {/* TAB 5: EXECUTIVE GOVERNANCE & ORGANIZATIONAL STRUCTURE */}
      {ownerTab === 'governance' && (
        <section className="space-y-4">
          <ProjectGovernanceSection />
        </section>
      )}
    </div>
  );
}
