import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Check,
  Copy,
  Edit3,
  HeartPulse,
  Phone,
  PhoneCall,
  Printer,
  Save,
  ScanLine,
  Share2,
  WifiOff,
} from 'lucide-react';
import { ALLERGY_CATEGORIES } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { translateAllergyLabel, translateGender } from '../i18n/translations';
import type { AllergyKey, FamilyProfile } from '../types/healthMatch';
import {
  computeEmergencyBarcode,
  encodeEan13Modules,
} from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';

interface EmergencyAllergyCardProps {
  profile: FamilyProfile;
  onScanEmergencyCode?: (barcode: string) => void;
  onUpdateEmergencyPhone?: (phone: string) => void;
}

const ENGLISH_ALLERGY_LABELS: Record<AllergyKey, string> = {
  lactose: 'Dairy / Lactose Allergy',
  gluten: 'Gluten / Wheat Allergy',
  nuts: 'Tree Nuts & Peanut Allergy',
  seafood: 'Fish & Shellfish Allergy',
  soy: 'Soy Allergy',
  eggs: 'Egg Allergy',
  skin_allergies: 'Skin & Fragrance Allergy',
};

const QUICK_FIRST_AID_STEPS_AR = [
  'أوقف تناول أو استخدام المنتج المشتبه به فوراً ولا تحاول تجربة كمية إضافية.',
  'عند ضيق التنفس أو تورم الشفتين، استخدم قلم الإبينفرين (EpiPen) في العضلة الخارجية للفخذ فوراً.',
  'أبقِ المصاب مستلقياً مع رفع الساقين قليلاً (إلا إذا كان هناك صعوبة تنفس فيُرفع الرأس والصدر).',
  'اتصل فوراً برقم الطوارئ المحفوظ أو بالإسعاف (123) واعرض هذه البطاقة للفريق الطبي.',
];

const QUICK_FIRST_AID_STEPS_EN = [
  'Stop eating or using the suspected product immediately; never test another bite.',
  'If breathing difficulty or lip swelling occurs, administer an EpiPen into the outer thigh at once.',
  'Keep the person lying flat with legs slightly raised (or upright if having trouble breathing).',
  'Call the saved emergency contact or Ambulance (123) right away and show this medical card.',
];

export function EmergencyAllergyCard({
  profile,
  onScanEmergencyCode,
  onUpdateEmergencyPhone,
}: EmergencyAllergyCardProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const [copied, setCopied] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [sharedStatus, setSharedStatus] = useState<string | null>(null);
  const [editingPhone, setEditingPhone] = useState(false);
  const savedPhone = (profile.emergencyPhone || profile.phone || '').trim();
  const [phoneDraft, setPhoneDraft] = useState(savedPhone);
  const [phoneSavedToast, setPhoneSavedToast] = useState(false);

  useEffect(() => {
    setPhoneDraft((profile.emergencyPhone || profile.phone || '').trim());
  }, [profile.id, profile.emergencyPhone, profile.phone]);

  const { ean13, medicalId } = useMemo(
    () => computeEmergencyBarcode(profile),
    [profile]
  );

  const modules = useMemo(() => encodeEan13Modules(ean13), [ean13]);

  const emergencySummaryText = useMemo(() => {
    const allergiesList =
      profile.allergies.length > 0
        ? profile.allergies
            .map((key) => {
              const ar = ALLERGY_CATEGORIES.find((c) => c.id === key)?.label || key;
              return `- ${ar} (${ENGLISH_ALLERGY_LABELS[key]})`;
            })
            .join('\n')
        : '- لا توجد مسببات حساسية مسجلة حالياً';

    return [
      '🚨 بطاقة طوارئ الحساسية — HEALTH MATCH',
      `الاسم: ${profile.name} (${profile.age} سنة · ${translateGender(profile.gender, language)})`,
      `الرقم الطبي: ${medicalId} · باركود EAN-13: ${ean13}`,
      `هاتف الطوارئ / الطبيب: ${savedPhone || '123 (الإسعاف المصري)'}`,
      'مسببات الحساسية والأطعمة الخطرة:',
      allergiesList,
      profile.emergencyNote ? `ملاحظة طوارئ: ${profile.emergencyNote}` : '',
      'في الحالات الحرجة: الإسعاف 123 · الخط الساخن 15260',
    ]
      .filter(Boolean)
      .join('\n');
  }, [ean13, language, medicalId, profile, savedPhone]);

  const copyTextSafe = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyBarcode = async () => {
    playHapticFeedback('success');
    await copyTextSafe(ean13);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopySummary = async () => {
    playHapticFeedback('success');
    await copyTextSafe(emergencySummaryText);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2200);
  };

  const handleShareCard = async () => {
    playHapticFeedback('tap');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `بطاقة طوارئ الحساسية — ${profile.name}`,
          text: emergencySummaryText,
        });
        setSharedStatus(isAr ? 'تمت المشاركة' : 'Shared');
        window.setTimeout(() => setSharedStatus(null), 2200);
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed or platform blocked share
      }
    }
    await copyTextSafe(emergencySummaryText);
    setSharedStatus(isAr ? 'تم نسخ الملخص للمشاركة' : 'Copied for sharing');
    window.setTimeout(() => setSharedStatus(null), 2400);
  };

  const handleSaveEmergencyPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneDraft.trim();
    if (onUpdateEmergencyPhone) {
      onUpdateEmergencyPhone(cleaned);
    }
    playHapticFeedback('success');
    setEditingPhone(false);
    setPhoneSavedToast(true);
    window.setTimeout(() => setPhoneSavedToast(false), 2200);
  };

  const primaryCallTarget = savedPhone || '123';
  const sanitizedTelHref = `tel:${primaryCallTarget.replace(/[^\d+]/g, '') || '123'}`;

  return (
    <div
      id="emergency-card"
      dir={dir}
      className="rounded-2xl border-2 border-red-600 dark:border-red-500/80 bg-white dark:bg-[#091F26] p-5 sm:p-6 space-y-5 text-[#17252A] dark:text-slate-100"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-red-100 dark:border-red-500/25 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white shrink-0 shadow-sm">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-red-900 dark:text-red-200">
                {t.header.sosBtn}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
                <WifiOff className="w-3 h-3" />
                <span>{t.common.offlineReady}</span>
              </span>
            </div>
            <p className="text-xs text-red-700 dark:text-red-300/90 mt-0.5">
              {isAr
                ? 'Emergency Medical Allergy Card · تُعرض للمسعفين والمستشفيات والمطاعم'
                : 'Emergency Medical Allergy Card · Show to paramedics, clinics, and restaurants'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onScanEmergencyCode && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onScanEmergencyCode(ean13);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF5E1A] bg-[#FFF5EA] dark:bg-[#FF5E1A]/15 px-3.5 py-2 text-xs font-bold text-[#FF5E1A] hover:bg-[#FF5E1A] hover:text-white transition-colors min-h-[40px]"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>{t.common.scanNow}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-600/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors min-h-[40px]"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{isAr ? 'تم نسخ الملخص' : 'Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{isAr ? 'نسخ ملخص الطوارئ' : 'Copy Summary'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleShareCard()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 dark:border-teal-600/60 bg-[#F0FDFA] dark:bg-[#0E2F38] px-3.5 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:bg-[#0F4C5C] hover:text-white transition-colors min-h-[40px]"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{sharedStatus || (isAr ? 'مشاركة البطاقة' : 'Share Card')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              window.print();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700/60 px-3.5 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:bg-[#FFF5EA] dark:hover:bg-[#0F2F39] min-h-[40px]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isAr ? 'طباعة البطاقة' : 'Print Card'}</span>
          </button>
        </div>
      </div>

      {/* Direct SOS Call Hero Action */}
      <div className="rounded-2xl border border-red-300 dark:border-red-500/40 bg-gradient-to-l from-red-600 via-rose-600 to-[#D9381E] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-red-100">
            {isAr ? 'اتصال فوري بجهة الطوارئ المحفوظة' : 'Instant Call to Saved Emergency Contact'}
          </p>
          <p className="font-display text-lg font-extrabold tracking-tight" dir="ltr">
            {savedPhone
              ? savedPhone
              : isAr
                ? '123 (الإسعاف — لم يُحفظ رقم شخصي بعد)'
                : '123 (Ambulance — No personal SOS phone saved)'}
          </p>
          {profile.emergencyNote && (
            <p className="text-xs text-red-50/95 leading-relaxed">
              {t.profile.emergencyHeading}: {profile.emergencyNote}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={sanitizedTelHref}
            onClick={() => playHapticFeedback('alert')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-xs sm:text-sm font-extrabold text-red-700 shadow-sm hover:bg-red-50 active:scale-[0.97] transition-all min-h-[44px]"
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span>
              {savedPhone
                ? isAr
                  ? 'اتصال مباشر برقم الطوارئ'
                  : 'Call Emergency Contact'
                : isAr
                  ? 'اتصال فوري بالإسعاف 123'
                  : 'Call Ambulance 123'}
            </span>
          </a>

          {onUpdateEmergencyPhone && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setEditingPhone((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/40 bg-white/15 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/25 min-h-[44px]"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>
                {savedPhone ? t.common.edit : isAr ? 'حفظ رقم طوارئ' : 'Save SOS Phone'}
              </span>
            </button>
          )}
        </div>
      </div>

      {editingPhone && onUpdateEmergencyPhone && (
        <form
          onSubmit={handleSaveEmergencyPhone}
          className="rounded-xl border border-orange-200 dark:border-teal-700/60 bg-[#FFF9F2] dark:bg-[#0D2B34] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <input
            type="tel"
            value={phoneDraft}
            onChange={(e) => setPhoneDraft(e.target.value)}
            placeholder={
              isAr ? 'أدخل رقم هاتف الطوارئ (مثال: 01012345678)' : 'Enter emergency phone number...'
            }
            className="flex-1 rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#071A20] px-3.5 py-2 text-sm text-[#17252A] dark:text-white min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B3B49] min-h-[42px]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t.common.save}</span>
          </button>
        </form>
      )}

      {phoneSavedToast && (
        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
          {t.profile.savedToast}
        </p>
      )}

      {/* Member Info & Protocol */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr ? 'المريض / العضو' : 'Patient / Member'}
          </p>
          <p className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-200">
            {profile.name} · {profile.age} {isAr ? 'سنة' : 'yrs'} ·{' '}
            {translateGender(profile.gender, language)}
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400" dir="ltr">
            ID: {medicalId}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr ? 'بروتوكول الطوارئ' : 'Emergency Protocol'}
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {isAr
              ? 'يتطلب تجنباً تاماً لمسببات الحساسية المذكورة. حتى الآثار الضئيلة أو استخدام نفس أدوات الطهي قد يسبب رد فعل تحسسي.'
              : 'Requires strict avoidance of the listed allergens. Even trace cross-contact via shared utensils can trigger a severe reaction.'}
          </p>
        </div>
      </div>

      {/* Confirmed Allergens */}
      <div className="rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-500/40 p-4 space-y-2">
        <p className="text-xs font-bold text-red-800 dark:text-red-300">
          {isAr ? 'مسببات الحساسية المؤكدة (بالعربية والإنجليزية)' : t.profile.allergiesHeading}
        </p>
        {profile.allergies.length > 0 ? (
          <ul className="space-y-1.5 text-sm font-semibold text-red-950 dark:text-red-100">
            {profile.allergies.map((key) => {
              const catLabel = ALLERGY_CATEGORIES.find((c) => c.id === key)?.label || key;
              return (
                <li key={key} className="flex items-center justify-between gap-4">
                  <span>{isAr ? catLabel : translateAllergyLabel(key, language, catLabel)}</span>
                  <span dir="ltr" className="text-xs font-medium text-red-900 dark:text-red-300">
                    {ENGLISH_ALLERGY_LABELS[key]}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-red-800 dark:text-red-200">
            {isAr
              ? 'لا توجد مسببات حساسية مسجلة في هذا الملف حالياً.'
              : 'No allergens registered on this profile yet.'}
          </p>
        )}
      </div>

      {/* Quick First-Aid Steps */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200">
          <HeartPulse className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          <span>
            {isAr
              ? 'خطوات الإسعاف الأولي السريعة (قبل وصول المسعف)'
              : 'Quick First-Aid Protocol (Before Paramedics Arrive)'}
          </span>
        </div>
        <ol className="space-y-1.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
          {(isAr ? QUICK_FIRST_AID_STEPS_AR : QUICK_FIRST_AID_STEPS_EN).map((step, index) => (
            <li key={index} className="flex items-start gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-red-600 text-[11px] font-bold text-white mt-0.5 tabular-nums">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Scannable Medical Emergency Barcode */}
      <div className="rounded-xl border border-orange-200/80 dark:border-teal-700/60 bg-[#FFF9F2] dark:bg-[#0D2A33] p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-start">
          <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
            {isAr ? 'الباركود الطبي السريع للطوارئ (EAN-13)' : 'Emergency Medical Barcode (EAN-13)'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-xs">
            {isAr
              ? 'امسح هذا الباركود عند الطوارئ أو في الصيدلية والمطاعم لعرض ملف الحساسية فوراً.'
              : 'Scan this barcode in emergencies, pharmacies, or clinics to display the allergy record instantly.'}
          </p>
          <button
            type="button"
            onClick={handleCopyBarcode}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#FF5E1A] hover:underline pt-1"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#059669]" />
                <span className="text-[#059669]">{t.common.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {t.common.copy} ({ean13})
                </span>
              </>
            )}
          </button>
        </div>

        {/* High-contrast white sticker for real barcode scanners */}
        <div
          dir="ltr"
          className="rounded-xl border border-orange-200 bg-white px-4 py-3 flex flex-col items-center shrink-0"
        >
          <svg
            viewBox={`0 0 ${modules.length + 14} 52`}
            className="w-48 h-14"
            role="img"
            aria-label={`Emergency Barcode ${ean13}`}
          >
            <rect x="0" y="0" width={modules.length + 14} height="52" fill="#FFFFFF" />
            {Array.from(modules).map((bit, idx) => {
              if (bit !== '1') return null;
              const isGuard =
                idx < 3 ||
                (idx >= 45 && idx < 50) ||
                idx >= modules.length - 3;
              return (
                <rect
                  key={idx}
                  x={idx + 7}
                  y="3"
                  width="1"
                  height={isGuard ? 46 : 40}
                  fill="#111111"
                />
              );
            })}
          </svg>
          <span className="font-mono text-xs font-bold tracking-[0.2em] text-neutral-900 tabular-nums mt-0.5">
            {ean13[0]} {ean13.slice(1, 7)} {ean13.slice(7)}
          </span>
        </div>
      </div>

      {/* Emergency Phones */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-700 dark:text-slate-300">
          <a href="tel:123" className="font-bold text-red-700 dark:text-red-300 hover:underline">
            {isAr ? 'الإسعاف المصري: 123' : 'Ambulance: 123'}
          </a>
          <a
            href="tel:15260"
            className="inline-flex items-center gap-1 font-bold text-[#FF5E1A] hover:underline"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{t.common.call15260}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
