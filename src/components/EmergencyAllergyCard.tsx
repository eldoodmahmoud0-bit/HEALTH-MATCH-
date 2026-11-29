import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Check,
  Copy,
  Phone,
  Printer,
  ScanLine,
} from 'lucide-react';
import { ALLERGY_CATEGORIES } from '../data/catalog';
import type { AllergyKey, FamilyProfile } from '../types/healthMatch';
import {
  computeEmergencyBarcode,
  encodeEan13Modules,
} from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';

interface EmergencyAllergyCardProps {
  profile: FamilyProfile;
  onScanEmergencyCode?: (barcode: string) => void;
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

export function EmergencyAllergyCard({
  profile,
  onScanEmergencyCode,
}: EmergencyAllergyCardProps) {
  const [copied, setCopied] = useState(false);

  const { ean13, medicalId } = useMemo(
    () => computeEmergencyBarcode(profile),
    [profile]
  );

  const modules = useMemo(() => encodeEan13Modules(ean13), [ean13]);

  const handleCopyBarcode = async () => {
    playHapticFeedback('success');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(ean13);
      }
    } catch {
      // Ignore clipboard permission errors
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="emergency-card"
      className="rounded-2xl border-2 border-red-600 bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-red-100 pb-4">
        <div className="flex items-start gap-3">
          <AlertOctagon className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold text-red-900">
              بطاقة الطوارئ الطبية للحساسية
            </h2>
            <p className="text-xs text-red-700">
              Emergency Medical Allergy Card · تُعرض للمسعفين والمستشفيات والمطاعم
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E04F00] bg-[#FFF7F2] px-3.5 py-2 text-xs font-semibold text-[#E04F00] hover:bg-[#E04F00] hover:text-white transition-colors min-h-[40px]"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>قراءة في الماسح</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              window.print();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 min-h-[40px]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة البطاقة</span>
          </button>
        </div>
      </div>

      {/* Member Info & Protocol */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <p className="text-xs text-neutral-500">المريض / العضو</p>
          <p className="font-display text-base font-bold text-neutral-900">
            {profile.name} · {profile.age} سنة · {profile.gender}
          </p>
          <p className="text-xs font-mono text-neutral-500" dir="ltr">
            ID: {medicalId}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-neutral-500">بروتوكول الطوارئ</p>
          <p className="text-xs text-neutral-700 leading-relaxed">
            يتطلب تجنباً تاماً لمسببات الحساسية المذكورة. حتى الآثار الضئيلة أو استخدام نفس أدوات الطهي قد يسبب رد فعل تحسسي.
          </p>
        </div>
      </div>

      {/* Confirmed Allergens */}
      <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-2">
        <p className="text-xs font-bold text-red-800">
          مسببات الحساسية المؤكدة (بالعربية والإنجليزية)
        </p>
        {profile.allergies.length > 0 ? (
          <ul className="space-y-1.5 text-sm font-semibold text-red-950">
            {profile.allergies.map((key) => (
              <li key={key} className="flex items-center justify-between gap-4">
                <span>{ALLERGY_CATEGORIES.find((c) => c.id === key)?.label}</span>
                <span dir="ltr" className="text-xs font-medium text-red-900">
                  {ENGLISH_ALLERGY_LABELS[key]}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-red-800">
            لا توجد مسببات حساسية مسجلة في هذا الملف حالياً.
          </p>
        )}
      </div>

      {/* Scannable Medical Emergency Barcode */}
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-right">
          <p className="text-xs font-bold text-neutral-900">
            الباركود الطبي السريع للطوارئ (EAN-13)
          </p>
          <p className="text-xs text-neutral-600 leading-relaxed max-w-xs">
            امسح هذا الباركود عند الطوارئ أو في الصيدلية والمطاعم لعرض ملف الحساسية فوراً.
          </p>
          <button
            type="button"
            onClick={handleCopyBarcode}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#E04F00] hover:underline pt-1"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span className="text-emerald-700">تم نسخ رقم الباركود</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ رقم الباركود ({ean13})</span>
              </>
            )}
          </button>
        </div>

        {/* High-contrast white sticker for real barcode scanners */}
        <div
          dir="ltr"
          className="rounded-xl border border-neutral-300 bg-white px-4 py-3 flex flex-col items-center shrink-0"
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
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-neutral-700">
          <a href="tel:123" className="font-semibold text-red-700 hover:underline">
            الإسعاف المصري: 123
          </a>
          <a
            href="tel:15260"
            className="inline-flex items-center gap-1 font-semibold text-[#E04F00] hover:underline"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>الخط الساخن HEALTH MATCH: 15260</span>
          </a>
        </div>
      </div>
    </div>
  );
}
