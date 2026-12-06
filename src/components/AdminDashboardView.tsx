import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Save,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  formatAllergyLabel,
} from '../data/catalog';
import type {
  AllergyKey,
  AppMaintenanceSettings,
  AppTab,
  DeliveryOrder,
  OwnerOverviewData,
  ProductErrorReport,
  RegisteredUserRecord,
  SeasonalBannerSlide,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import {
  buildOrdersTable,
  buildPromotionsTable,
  buildRegistrationsTable,
  buildReportsTable,
  exportOwnerMultiSheetExcel,
  exportSingleCsvSheet,
} from '../utils/ownerSheetExport';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onPromotionsUpdated: () => void;
  onNavigate: (tab: AppTab) => void;
  onUpdateLocalOrderStage?: (orderId: string, stageIndex: number) => void;
  onAppSettingsUpdated?: (settings: AppMaintenanceSettings) => void;
}

interface AdminStatusResponse {
  configured: boolean;
  envConfigured: boolean;
  authenticated: boolean;
}

type OwnerTab = 'registrations' | 'orders' | 'promotions' | 'reports';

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
  onNavigate,
  onUpdateLocalOrderStage,
  onAppSettingsUpdated,
}: AdminDashboardViewProps) {
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [ownerTab, setOwnerTab] = useState<OwnerTab>('registrations');
  const [overview, setOverview] = useState<OwnerOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [regSearch, setRegSearch] = useState('');
  const [advancingOrderId, setAdvancingOrderId] = useState<string | null>(null);
  const [copiedOwnerLink, setCopiedOwnerLink] = useState(false);

  // App Status & Maintenance Mode State (Supabase app_settings id = 1)
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    'جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من التحديث'
  );
  const [maintenanceSource, setMaintenanceSource] = useState<'supabase' | 'local'>('local');
  const [maintenanceSupabaseReady, setMaintenanceSupabaseReady] = useState(false);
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
  const [imageMode, setImageMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetImage, setSelectedPresetImage] = useState(CURATED_ASSET_IMAGES[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [safeAllergies, setSafeAllergies] = useState<AllergyKey[]>(['lactose', 'gluten']);
  const [saving, setSaving] = useState(false);
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchAdminStatus = useCallback(
    async (token: string | null) => {
      setStatusLoading(true);
      try {
        const res = await fetch('/api/admin/status', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = (await res.json()) as AdminStatusResponse;
        setStatus(data);
        if (token && !data.authenticated) {
          onSetAdminToken(null);
        }
      } catch {
        setStatus({ configured: false, envConfigured: false, authenticated: false });
      } finally {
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
      setIsMaintenance(Boolean(data.is_maintenance));
      if (typeof data.maintenance_message === 'string' && data.maintenance_message.trim()) {
        setMaintenanceMessage(data.maintenance_message);
      }
      setMaintenanceSource(data.storageSource === 'supabase' ? 'supabase' : 'local');
      setMaintenanceSupabaseReady(Boolean(data.supabaseConfigured));
    } catch {
      // Keep current local state on transient network errors
    } finally {
      setLoadingMaintenance(false);
    }
  }, []);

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
          text: data.error || 'تعذر تحديث حالة التطبيق ووضع الصيانة.',
        });
        return;
      }

      playHapticFeedback('success');
      setIsMaintenance(Boolean(data.settings.is_maintenance));
      setMaintenanceMessage(data.settings.maintenance_message);
      setMaintenanceSource(data.settings.storageSource === 'supabase' ? 'supabase' : 'local');
      setMaintenanceSupabaseReady(Boolean(data.settings.supabaseConfigured));
      onAppSettingsUpdated?.(data.settings);
      setMaintenanceNotice({
        type: 'ok',
        text: data.settings.is_maintenance
          ? 'تم تفعيل وضع الصيانة وإيقاف التطبيق مؤقتاً بنجاح مع تحديث رسالة التوقف فوراً.'
          : 'تم تشغيل التطبيق بنجاح وأصبح متاحاً لجميع المستخدمين الآن.',
      });
    } catch {
      setMaintenanceNotice({
        type: 'err',
        text: 'حدث خطأ أثناء الاتصال بالخادم لتحديث حالة التطبيق.',
      });
    } finally {
      setSavingMaintenance(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    playHapticFeedback('tap');
    setAuthError(null);
    setAuthSubmitting(true);
    const endpoint = status?.configured ? '/api/admin/login' : '/api/admin/claim';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'تعذر التحقق من كلمة مرور المالك.');
        return;
      }
      playHapticFeedback('success');
      onSetAdminToken(data.token);
      setPasscodeInput('');
      setStatus((prev) => ({
        configured: true,
        envConfigured: prev?.envConfigured || false,
        authenticated: true,
      }));
    } catch {
      setAuthError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setSafeAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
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

    const image =
      imageMode === 'custom' && customImageUrl.trim()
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
          image,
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
    } else {
      const { headers, rows } = buildReportsTable(reports);
      exportSingleCsvSheet(`health-match-reports-${stamp}.csv`, headers, rows);
    }
  };

  if (statusLoading) {
    return (
      <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
        جاري التحقق من صلاحية إدارة المالك...
      </div>
    );
  }

  if (!adminToken || !status?.authenticated) {
    const isClaimSetup = !status?.configured;
    return (
      <div className="mx-auto max-w-lg py-6 px-4 space-y-6">
        <div className="rounded-3xl border border-orange-200/80 bg-white p-6 md:p-8 shadow-[0_14px_36px_-14px_rgba(15,76,92,0.18)] space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F4C5C] to-[#FF5E1A] text-white shrink-0">
              {isClaimSetup ? <KeyRound className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <span className="text-[11px] font-extrabold text-[#FF5E1A] block">
                HEALTH MATCH · بوابة إدارة المالك
              </span>
              <h1 className="font-display text-xl md:text-2xl font-extrabold text-[#0F4C5C] mt-0.5">
                {isClaimSetup ? 'تفعيل كلمة مرور المالك لأول مرة' : 'دخول إدارة المالك والتحكم الشامل'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                {isClaimSetup
                  ? 'أدخل كلمة مرور المالك لتأمين لوحة التحكم ومشاهدة المسجلين وتصدير الشيتات.'
                  : 'أي شخص يمتلك كلمة مرور المالك يمكنه فتح اللوحة لمتابعة المسجلين والطلبات وتصدير شيت Excel بكل البيانات وإدارة الإعلانات.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                كلمة مرور المالك
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  required
                  minLength={6}
                  dir="ltr"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="•••••••••"
                  className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] pl-11 pr-4 py-3 text-sm font-mono text-[#17252A] focus:border-[#0F4C5C] focus:bg-white focus:outline-none min-h-[48px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-[#0F4C5C]"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-gradient-to-l from-[#0F4C5C] via-[#12687A] to-[#FF5E1A] py-3.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition-all min-h-[48px] disabled:opacity-60"
            >
              {authSubmitting
                ? 'جاري التحقق من كلمة المرور...'
                : isClaimSetup
                  ? 'تأكيد كلمة المرور وفتح إدارة المالك'
                  : 'فتح لوحة إدارة المالك'}
            </button>
          </form>

          <div className="flex items-center justify-between gap-3 border-t border-orange-100 pt-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs font-bold text-[#0F4C5C] hover:text-[#FF5E1A] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>العودة للتطبيق</span>
            </button>
            {!status?.envConfigured && (
              <span className="text-[11px] text-slate-500">
                تأكد من ضبط <span className="font-mono">ADMIN_PASSCODE</span> في Secrets عند النشر.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activePromosCount = promotions.filter((p) => p.active !== false).length;

  return (
    <div className="space-y-8 pb-16">
      {/* Owner Header & Full Export Bar */}
      <div className="rounded-3xl border border-orange-200/80 bg-gradient-to-l from-[#FFF8EE] via-white to-[#F0FDFA] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hm-shadow-card">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <LayoutDashboard className="w-4 h-4" />
            <span>لوحة إدارة المالك · متابعة المسجلين والشيتات والإعلانات</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
            مركز تحكم المالك — HEALTH MATCH
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            شاهد جميع من سجلوا بالتطبيق، راقب الطلبات والبلاغات، وأصدر شيت Excel شامل بضغطة واحدة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!overview}
            onClick={handleExportFullExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#059669] to-[#0D9488] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.45)] hover:-translate-y-0.5 transition-all min-h-[44px] disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير شيت شامل بكل حاجة (Excel)</span>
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
                text: 'تم نسخ رابط إدارة المالك المباشر — أي شخص يفتحه ويدخل كلمة المرور يتحكم فوراً.',
              });
              window.setTimeout(() => setCopiedOwnerLink(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F4C5C]/25 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F4C5C] hover:border-[#0F4C5C] min-h-[44px]"
          >
            {copiedOwnerLink ? (
              <Check className="w-4 h-4 text-[#059669]" />
            ) : (
              <Copy className="w-4 h-4 text-[#0F4C5C]" />
            )}
            <span>{copiedOwnerLink ? 'تم نسخ الرابط' : 'نسخ رابط الإدارة المباشر'}</span>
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F4C5C] hover:border-[#0F4C5C] min-h-[44px]"
          >
            <RefreshCw className={`w-4 h-4 ${loadingOverview || loadingMaintenance ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('home');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs font-bold text-white shadow-sm min-h-[44px]"
          >
            <span>الرئيسية</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onSetAdminToken(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F4C5C] hover:border-red-400 hover:text-red-700 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </div>
      </div>

      {/* App Status & Maintenance Mode Section (app_settings id = 1) */}
      <form
        onSubmit={handleSaveMaintenanceSettings}
        className={`rounded-3xl border bg-white p-5 sm:p-6 space-y-4 hm-shadow-card transition-colors ${
          isMaintenance ? 'border-red-200 bg-gradient-to-l from-red-50/40 via-white to-white' : 'border-emerald-200/80 bg-gradient-to-l from-emerald-50/40 via-white to-white'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shrink-0 ${
                isMaintenance
                  ? 'bg-gradient-to-br from-red-600 to-rose-500'
                  : 'bg-gradient-to-br from-[#059669] to-[#0D9488]'
              }`}
            >
              {isMaintenance ? <Wrench className="w-5 h-5" /> : <Power className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C]">
                  حالة التطبيق ووضع الصيانة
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
                  <span>{isMaintenance ? 'متوقف للتحديث' : 'شغال'}</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                تحكم لحظي في تشغيل أو إيقاف تطبيق HEALTH MATCH عبر جدول{' '}
                <span dir="ltr" className="font-mono font-bold text-[#0F4C5C]">
                  app_settings (id = 1)
                </span>{' '}
                {maintenanceSupabaseReady || maintenanceSource === 'supabase'
                  ? 'في Supabase.'
                  : '— متصل بالمخزن المحلي (أضف مفاتيح Supabase في Secrets للمزامنة السحابية).'}
              </p>
            </div>
          </div>

          {/* Clear Green/Red Toggle Switch */}
          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
            <span
              className={`text-xs font-extrabold whitespace-nowrap ${
                isMaintenance ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {isMaintenance ? 'متوقف للتحديث' : 'شغال'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isMaintenance}
              aria-label={isMaintenance ? 'إيقاف وضع الصيانة وتشغيل التطبيق' : 'تفعيل وضع الصيانة وإيقاف التطبيق'}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-9">
            <label
              htmlFor="admin-maintenance-message"
              className="block text-xs font-bold text-[#0F4C5C] mb-1.5"
            >
              رسالة التوقف التي تظهر للمستخدمين عند تفعيل وضع الصيانة
            </label>
            <input
              id="admin-maintenance-message"
              type="text"
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              placeholder="جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من الحديث "
              className="w-full rounded-xl border border-slate-200 bg-[#FFFCF8] px-4 py-3 text-sm text-[#17252A] focus:border-[#0F4C5C] focus:bg-white focus:outline-none min-h-[46px]"
            />
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={savingMaintenance}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm transition-all min-h-[46px] disabled:opacity-60 ${
                isMaintenance
                  ? 'bg-gradient-to-l from-red-600 to-rose-500 hover:opacity-95'
                  : 'bg-gradient-to-l from-[#059669] to-[#0D9488] hover:opacity-95'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{savingMaintenance ? 'جاري الحفظ...' : 'حفظ وتطبيق الحالة'}</span>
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

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setOwnerTab('registrations')}
          className="text-right rounded-2xl border border-teal-200/80 bg-gradient-to-l from-[#ECFDF5] to-white p-4 sm:p-5 hover:border-[#059669] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>المسجلين بالتطبيق</span>
            <Users className="w-4 h-4 text-[#059669]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0F4C5C] tabular-nums mt-1.5">
            {registrations.length}
          </p>
          <p className="text-[11px] font-semibold text-[#059669] mt-1 tabular-nums">
            إجمالي النقاط: {overview?.summary.totalPointsIssued || 0} نقطة
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('orders')}
          className="text-right rounded-2xl border border-orange-200/80 bg-gradient-to-l from-[#FFF3E3] to-white p-4 sm:p-5 hover:border-[#FF5E1A] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>طلبات الدليفري</span>
            <Truck className="w-4 h-4 text-[#FF5E1A]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#FF5E1A] tabular-nums mt-1.5">
            {orders.length}
          </p>
          <p className="text-[11px] font-semibold text-slate-600 mt-1 tabular-nums">
            المبيعات: {overview?.summary.totalRevenueEgp || 0} ج.م
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('promotions')}
          className="text-right rounded-2xl border border-orange-200/70 bg-white p-4 sm:p-5 hover:border-[#FF5E1A] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>إعلانات الشركات</span>
            <Megaphone className="w-4 h-4 text-[#0F4C5C]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#0F4C5C] tabular-nums mt-1.5">
            {activePromosCount}
            <span className="text-base text-slate-400 font-normal"> / {promotions.length}</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">
            مشتركي التنبيهات: {overview?.subscriberCount || 0}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOwnerTab('reports')}
          className="text-right rounded-2xl border border-amber-200/80 bg-gradient-to-l from-[#FFFBEB] to-white p-4 sm:p-5 hover:border-amber-500 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>بلاغات المنتجات</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display text-3xl font-extrabold text-amber-700 tabular-nums mt-1.5">
            {reports.length}
          </p>
          <p className="text-[11px] font-semibold text-amber-700 mt-1">مراجعة دقة المكونات</p>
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-200/70 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'registrations' as const, label: `المسجلين (${registrations.length})`, Icon: Users },
            { id: 'orders' as const, label: `الطلبات (${orders.length})`, Icon: ShoppingBag },
            { id: 'promotions' as const, label: `الإعلانات (${promotions.length})`, Icon: Megaphone },
            { id: 'reports' as const, label: `البلاغات (${reports.length})`, Icon: AlertTriangle },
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
                    ? 'bg-[#0F4C5C] text-white shadow-sm'
                    : 'border border-orange-200/80 bg-white text-[#0F4C5C] hover:border-[#FF5E1A]'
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
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-[#ECFDF5] px-3.5 py-2 text-xs font-extrabold text-[#059669] hover:bg-emerald-100 min-h-[40px]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تصدير هذا الجدول (CSV)</span>
        </button>
      </div>

      {/* TAB 1: REGISTERED USERS */}
      {ownerTab === 'registrations' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C]">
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
                className="w-full rounded-xl border border-orange-200 bg-white pr-10 pl-3.5 py-2.5 text-xs sm:text-sm focus:border-[#0F4C5C] focus:outline-none min-h-[42px]"
              />
            </div>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 bg-white p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0F4C5C]">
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
                  className="rounded-2xl border border-orange-200/80 bg-white p-5 space-y-3 hm-shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F4C5C]">
                        {reg.name}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {reg.relation} · {reg.age} سنة · {reg.gender}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF5EA] border border-orange-200 px-2.5 py-1 text-xs font-extrabold text-[#FF5E1A] tabular-nums">
                        <Award className="w-3.5 h-3.5" />
                        <span>{reg.points} نقطة</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRegistration(reg.id)}
                        aria-label={`حذف سجل ${reg.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 bg-[#FFFCF7] rounded-xl p-3 border border-orange-100">
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#FF5E1A] shrink-0" />
                      <span dir="ltr" className="font-mono font-bold">
                        {reg.phone || 'غير مسجل'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
                      <span className="truncate">
                        {reg.governorate || 'الإسكندرية'} — {reg.preferredBranch || 'غير محدد'}
                      </span>
                    </div>
                    {reg.loyaltyId && (
                      <div className="text-[11px] font-mono text-slate-600">
                        الولاء: <span className="font-bold text-[#0F4C5C]">{reg.loyaltyId}</span>
                      </div>
                    )}
                    {reg.medicalId && (
                      <div className="text-[11px] font-mono text-slate-600">
                        الطوارئ: <span className="font-bold text-[#0F4C5C]">{reg.medicalId}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {reg.allergies.length > 0 ? (
                      reg.allergies.map((key) => (
                        <span
                          key={key}
                          className="rounded-lg bg-[#ECFDF5] border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#059669]"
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

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-orange-50">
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
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C]">
              طلبات الدليفري والاستلام ({orders.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              متابعة الطلبات المؤكدة من جميع الفروع وتحديث مرحلة تجهيز الطلب وتوصيله.
            </p>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 bg-white p-10 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0F4C5C]">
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
                  className="rounded-2xl border border-orange-200/80 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hm-shadow-card"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-extrabold text-[#0F4C5C]">#{order.id}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-bold text-[#FF5E1A]">{order.branchName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="rounded-lg bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#059669]">
                        {ORDER_STAGES[order.stageIndex] || ORDER_STAGES[0]}
                      </span>
                    </div>
                    <p className="font-display text-base font-extrabold text-[#17252A]">
                      {order.customerName} ·{' '}
                      <span dir="ltr" className="font-mono text-sm text-[#0F4C5C]">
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
                      <div className="font-display text-xl font-extrabold text-[#0F4C5C] tabular-nums">
                        {order.totalEgp} ج.م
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
                        className="rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 min-h-[38px] disabled:opacity-60"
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
            className="lg:col-span-6 rounded-3xl border border-orange-200/70 bg-white p-6 md:p-8 space-y-5 shadow-[0_8px_28px_-12px_rgba(255,94,26,0.12)]"
          >
            <div className="flex items-center gap-2 border-b border-orange-100 pb-4">
              <Megaphone className="w-5 h-5 text-[#FF5E1A]" />
              <h2 className="font-display text-lg font-extrabold text-[#0F4C5C]">
                إضافة إعلان أو عرض ترويجي لشركة
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  الشركة المعلنة
                </label>
                <select
                  value={selectedBrandId}
                  onChange={(e) => setSelectedBrandId(e.target.value)}
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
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
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  كود الخصم الترويجي
                </label>
                <input
                  type="text"
                  required
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="مثال: GALAXY25"
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-mono uppercase min-h-[44px]"
                />
              </div>
            </div>

            {selectedBrandId === 'custom' && (
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  اسم الشركة المخصص
                </label>
                <input
                  type="text"
                  required
                  value={customCompanyName}
                  onChange={(e) => setCustomCompanyName(e.target.value)}
                  placeholder="مثال: شركة النيل للأغذية الصحية"
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>
            )}

            <div className="space-y-2 rounded-2xl border border-orange-200/80 bg-gradient-to-l from-[#FFF5EA] to-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#0F4C5C]">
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
                          ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                          : 'border border-orange-200 bg-white text-[#0F4C5C] hover:border-[#FF5E1A]'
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
                  className="w-24 rounded-xl border border-orange-200 bg-white px-3 py-2 text-sm font-mono font-bold tabular-nums min-h-[42px]"
                />
                <p className="text-xs font-semibold leading-relaxed text-slate-700">
                  {discountPercent >= 25 ? (
                    <span className="text-[#059669] font-bold">
                      سيتم إرسال إشعار دفع (Push Notification) فوري للمستخدمين عند النشر.
                    </span>
                  ) : (
                    <span>يمكنك نشر إعلان شركة مباشر أو تحديد نسبة خصم اختيارية.</span>
                  )}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                وسم الإعلان / الفئة
              </label>
              <input
                type="text"
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                placeholder="مثال: تشكيلة المراعي ولبنيتا الطازجة"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                العنوان الرئيسي للبنر
              </label>
              <input
                type="text"
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="مثال: منتجات شركة المراعي الخالية من اللاكتوز متوفرة الآن"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                وصف الإعلان وتفاصيله
              </label>
              <textarea
                required
                rows={3}
                value={subtext}
                onChange={(e) => setSubtext(e.target.value)}
                placeholder="اكتب تفاصيل منتجات الشركة وميزة التوصيل السريع من الفروع..."
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                نص الإعلان الصوتي (اختياري)
              </label>
              <input
                type="text"
                value={voiceScript}
                onChange={(e) => setVoiceScript(e.target.value)}
                placeholder="مثال: إعلان شركة المراعي في هيلث ماتش..."
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  نص زر الإجراء
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="تسوق العرض الآن"
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  وجهة الزر عند الضغط
                </label>
                <select
                  value={targetTab}
                  onChange={(e) => setTargetTab(e.target.value as AppTab)}
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="home">تصفية منتجات الشركة بالرئيسية</option>
                  <option value="branches">خريطة الفروع الـ 24</option>
                  <option value="scanner">الماسح الضوئي للمكونات</option>
                  <option value="wellness">ركن الصحة والوصفات</option>
                </select>
              </div>
            </div>

            {/* Image Selection */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#0F4C5C]">صورة البنر الإعلاني</label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setImageMode('preset')}
                    className={`font-semibold ${
                      imageMode === 'preset' ? 'text-[#FF5E1A] underline' : 'text-slate-500'
                    }`}
                  >
                    صور المعرض المعتمدة
                  </button>
                  <span className="text-orange-200">|</span>
                  <button
                    type="button"
                    onClick={() => setImageMode('custom')}
                    className={`font-semibold ${
                      imageMode === 'custom' ? 'text-[#FF5E1A] underline' : 'text-slate-500'
                    }`}
                  >
                    رابط صورة HTTPS
                  </button>
                </div>
              </div>

              {imageMode === 'preset' ? (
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
                            ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/25'
                            : 'border-orange-200/70 hover:border-[#FF8A00]'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.label}
                          className="w-full h-16 object-cover"
                        />
                        <span className="block p-1.5 text-[10px] font-medium text-[#0F4C5C] truncate">
                          {img.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="url"
                  value={customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                  placeholder="https://example.com/banner.jpg"
                  className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-mono min-h-[44px]"
                />
              )}
            </div>

            {/* Safe Allergies Tags */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0F4C5C]">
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
                          ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                          : 'border border-orange-200 bg-white text-[#0F4C5C]'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3.5 text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[48px] disabled:opacity-60"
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
                      <img
                        src={promo.image}
                        alt={promo.alt}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-neutral-100"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#E04F00]">{promo.sponsorLabel}</span>
                          <span className="text-neutral-300">·</span>
                          <span className={isActive ? 'text-emerald-700 font-semibold' : 'text-neutral-500'}>
                            {isActive ? 'نشط في الرئيسية' : 'متوقف مؤقتاً'}
                          </span>
                          {promoDiscount >= 25 && (
                            <>
                              <span className="text-neutral-300">·</span>
                              <span className="font-bold text-[#FF5E1A]">خصم {promoDiscount}%</span>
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
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-2 text-xs font-bold text-white shadow-xs hover:from-[#E64D0D] hover:to-[#F57C00] min-h-[38px] disabled:opacity-60"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>{notifyingId === promo.id ? 'جاري الإرسال...' : 'إرسال إشعار'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleActive(promo)}
                        aria-label={isActive ? 'إيقاف العرض مؤقتاً' : 'تفعيل العرض'}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:border-[#E04F00] min-h-[38px]"
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isActive ? 'إخفاء' : 'تفعيل'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePromotion(promo.id)}
                        aria-label={`حذف عرض ${promo.headline}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 min-h-[38px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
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
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C]">
              بلاغات أخطاء المنتجات والمكونات ({reports.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              البلاغات المرسلة من العملاء عبر زر &quot;بلّغ عن غلط&quot; لمراجعة مكونات المنتجات وتحديثها فوراً.
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 bg-white p-10 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0F4C5C]">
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
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0F4C5C]">
                        {report.itemName}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTimeAr(report.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-[#FF5E1A]">سبب البلاغ: {report.reason}</p>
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
    </div>
  );
}
