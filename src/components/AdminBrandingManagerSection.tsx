import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppMaintenanceSettings } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_SLOGAN_AR,
  DEFAULT_SLOGAN_EN,
  HEALTH_MATCH_DEFAULT_LOGO_URL,
  HealthMatchLogo,
  setActiveBrandLogoUrl,
} from './Logo';

interface AdminBrandingManagerSectionProps {
  adminToken: string;
  initialSettings?: Partial<AppMaintenanceSettings> | null;
  onAuthExpired: () => void;
  onSettingsSaved: (settings: AppMaintenanceSettings) => void;
}

const MAX_LOGO_BYTES = 3 * 1024 * 1024;

export function AdminBrandingManagerSection({
  adminToken,
  initialSettings,
  onAuthExpired,
  onSettingsSaved,
}: AdminBrandingManagerSectionProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [logoUrl, setLogoUrl] = useState<string>(initialSettings?.logo_url || '');
  const [brandName, setBrandName] = useState<string>(
    initialSettings?.brand_name || DEFAULT_BRAND_NAME
  );
  const [sloganAr, setSloganAr] = useState<string>(
    initialSettings?.app_slogan_ar || DEFAULT_SLOGAN_AR
  );
  const [sloganEn, setSloganEn] = useState<string>(
    initialSettings?.app_slogan_en || DEFAULT_SLOGAN_EN
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!initialSettings) return;
    setLogoUrl(initialSettings.logo_url || '');
    setBrandName(initialSettings.brand_name || DEFAULT_BRAND_NAME);
    setSloganAr(initialSettings.app_slogan_ar || DEFAULT_SLOGAN_AR);
    setSloganEn(initialSettings.app_slogan_en || DEFAULT_SLOGAN_EN);
  }, [
    initialSettings?.logo_url,
    initialSettings?.brand_name,
    initialSettings?.app_slogan_ar,
    initialSettings?.app_slogan_en,
  ]);

  const previewLogoUrl = logoUrl.trim() || HEALTH_MATCH_DEFAULT_LOGO_URL;
  const previewBrandName = brandName.trim() || DEFAULT_BRAND_NAME;
  const previewSlogan = isAr
    ? sloganAr.trim() || DEFAULT_SLOGAN_AR
    : sloganEn.trim() || DEFAULT_SLOGAN_EN;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setNotice(null);
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP فقط.'
          : 'Please select a PNG, JPG, or WEBP image.',
      });
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'حجم صورة اللوجو كبير جداً — الحد الأقصى 3 ميجابايت.'
          : 'Logo file is too large (max 3 MB).',
      });
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload-logo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const data = (await res.json()) as {
        logo_url?: string;
        storage?: string;
        error?: string;
      };

      if (!res.ok || !data.logo_url) {
        setNotice({
          type: 'err',
          text: data.error || (isAr ? 'تعذر رفع صورة اللوجو.' : 'Failed to upload logo.'),
        });
        return;
      }

      setLogoUrl(data.logo_url);
      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: isAr
          ? 'تم رفع اللوجو بنجاح — اضغط «حفظ ونشر الشعار واللوجو» لتطبيقه على كل صفحات التطبيق.'
          : 'Logo uploaded — click "Save & Publish" to apply it across the app.',
      });
    } catch {
      setNotice({
        type: 'err',
        text: isAr
          ? 'حدث خطأ أثناء رفع الصورة. تأكد من الاتصال وحاول مرة أخرى.'
          : 'Error uploading logo. Please try again.',
      });
    } finally {
      setUploading(false);
    }
  };

  const persistBranding = async (payload: {
    logo_url: string;
    brand_name: string;
    app_slogan_ar: string;
    app_slogan_en: string;
  }) => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/app-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const data = (await res.json()) as {
        settings?: AppMaintenanceSettings;
        error?: string;
      };

      if (!res.ok || !data.settings) {
        setNotice({
          type: 'err',
          text: data.error || (isAr ? 'تعذر حفظ الشعار واللوجو.' : 'Failed to save branding.'),
        });
        return;
      }

      setActiveBrandLogoUrl(data.settings.logo_url || null);
      onSettingsSaved(data.settings);
      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: isAr
          ? 'تم حفظ ونشر الشعار واللوجو بنجاح في جميع شاشات التطبيق.'
          : 'Logo and slogan saved and published across all app screens.',
      });
    } catch {
      setNotice({
        type: 'err',
        text: isAr
          ? 'تعذر الاتصال بالخادم لحفظ الشعار واللوجو.'
          : 'Network error while saving branding.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void persistBranding({
      logo_url: logoUrl.trim(),
      brand_name: brandName.trim() || DEFAULT_BRAND_NAME,
      app_slogan_ar: sloganAr.trim() || DEFAULT_SLOGAN_AR,
      app_slogan_en: sloganEn.trim() || DEFAULT_SLOGAN_EN,
    });
  };

  const handleResetDefaults = () => {
    setConfirmReset(false);
    setLogoUrl('');
    setBrandName(DEFAULT_BRAND_NAME);
    setSloganAr(DEFAULT_SLOGAN_AR);
    setSloganEn(DEFAULT_SLOGAN_EN);
    void persistBranding({
      logo_url: '',
      brand_name: '',
      app_slogan_ar: '',
      app_slogan_en: '',
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-cyan-200/90 dark:border-cyan-700/60 bg-gradient-to-l from-[#ecfeff] via-white to-[#f0fdf9] dark:from-[#0f1f3a] dark:via-[#101b33] dark:to-[#0f243a] p-5 sm:p-6 space-y-5 hm-shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0891b2] to-[#10b981] text-white shrink-0 shadow-sm">
            <ImagePlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
              {isAr ? 'إدارة الشعار واللوجو (هوية التطبيق)' : 'Logo & Slogan Manager'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {isAr
                ? 'ارفع صورة اللوجو وعدّل اسم التطبيق والشعار الترحيبي ليظهر فوراً في صفحة الترحيب والهيدر وشاشة التسجيل.'
                : 'Upload a custom logo and edit the brand name and slogan shown across Welcome, Header, and Onboarding.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-600/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                {isAr ? 'استعادة الافتراضي؟' : 'Reset?'}
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleResetDefaults}
                className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-amber-700"
              >
                {isAr ? 'نعم' : 'Yes'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0891b2] transition-colors min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'الافتراضي' : 'Default'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Preview: Header + Welcome 3D */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white/95 dark:bg-[#0b1326] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <HealthMatchLogo
              className="w-12 h-12"
              srcOverride={previewLogoUrl}
              altOverride={previewBrandName}
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#0891b2] dark:text-cyan-300">
                {isAr ? 'معاينة الهيدر' : 'Header Preview'}
              </p>
              <p className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-white truncate">
                {previewBrandName}
              </p>
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
        </div>

        <div className="rounded-2xl bg-[radial-gradient(circle_at_20%_20%,#06b6d4_0%,#0891b2_48%,#0f2f4f_100%)] p-4 text-white flex items-center gap-3.5 shadow-sm">
          <div className="h-14 w-14 rounded-2xl bg-white/95 p-1.5 grid place-items-center shrink-0 shadow-md">
            <HealthMatchLogo
              className="w-11 h-11"
              srcOverride={previewLogoUrl}
              altOverride={previewBrandName}
            />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-cyan-100/90">
              {isAr ? 'معاينة صفحة الترحيب' : 'Welcome Screen Preview'}
            </p>
            <p className="font-display text-sm font-extrabold truncate">{previewBrandName}</p>
            <p className="text-[11px] text-white/85 truncate">{previewSlogan}</p>
          </div>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 space-y-1.5">
          <label className="block text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200">
            {isAr ? 'رفع صورة اللوجو (PNG / JPG / WEBP — بحد أقصى 3 ميجابايت)' : 'Upload Logo Image (max 3 MB)'}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0891b2] hover:bg-[#0e7490] px-4 py-2.5 text-xs font-extrabold text-white transition-colors min-h-[44px] disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>
                {uploading
                  ? isAr
                    ? 'جاري رفع اللوجو...'
                    : 'Uploading...'
                  : isAr
                    ? 'اختيار صورة من الجهاز'
                    : 'Choose Image'}
              </span>
            </button>
            {logoUrl.trim() ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 min-h-[44px]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'تم اختيار لوجو مخصص' : 'Custom logo selected'}</span>
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="ms-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                >
                  {isAr ? 'إزالة' : 'Remove'}
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isAr ? 'يُستخدم اللوجو الافتراضي حالياً' : 'Using default logo'}
              </span>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-1.5">
          <label
            htmlFor="admin-brand-name"
            className="block text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200"
          >
            {isAr ? 'اسم التطبيق / العلامة التجارية' : 'Brand Name'}
          </label>
          <input
            id="admin-brand-name"
            type="text"
            maxLength={60}
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder={DEFAULT_BRAND_NAME}
            className="w-full rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] text-[#0f2f4f] dark:text-white px-3.5 py-2.5 text-sm font-bold focus:border-[#0891b2] focus:outline-none min-h-[44px]"
          />
        </div>

        <div className="lg:col-span-6 space-y-1.5">
          <label
            htmlFor="admin-slogan-ar"
            className="block text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200"
          >
            {isAr ? 'الشعار الترحيبي (عربي)' : 'Slogan (Arabic)'}
          </label>
          <input
            id="admin-slogan-ar"
            type="text"
            maxLength={180}
            value={sloganAr}
            onChange={(e) => setSloganAr(e.target.value)}
            placeholder={DEFAULT_SLOGAN_AR}
            className="w-full rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] text-[#0f2f4f] dark:text-white px-3.5 py-2.5 text-sm focus:border-[#0891b2] focus:outline-none min-h-[44px]"
          />
        </div>

        <div className="lg:col-span-6 space-y-1.5">
          <label
            htmlFor="admin-slogan-en"
            className="block text-xs font-extrabold text-[#0f2f4f] dark:text-slate-200"
          >
            {isAr ? 'الشعار الترحيبي (إنجليزي — اختياري)' : 'Slogan (English — optional)'}
          </label>
          <input
            id="admin-slogan-en"
            type="text"
            dir="ltr"
            maxLength={180}
            value={sloganEn}
            onChange={(e) => setSloganEn(e.target.value)}
            placeholder={DEFAULT_SLOGAN_EN}
            className="w-full rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0b1326] text-[#0f2f4f] dark:text-white px-3.5 py-2.5 text-sm focus:border-[#0891b2] focus:outline-none min-h-[44px]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {isAr
            ? 'يظهر اللوجو والشعار تلقائياً بعد الحفظ في صفحة الترحيب والهيدر وشاشة تسجيل الدخول.'
            : 'Updated logo and slogan appear immediately on Welcome, Header, and Login screens.'}
        </p>

        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0d9488] to-[#10b981] hover:brightness-105 px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md transition-all min-h-[46px] disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>
            {saving
              ? isAr
                ? 'جاري الحفظ والنشر...'
                : 'Saving...'
              : isAr
                ? 'حفظ ونشر الشعار واللوجو'
                : 'Save & Publish Logo & Slogan'}
          </span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}
    </form>
  );
}
