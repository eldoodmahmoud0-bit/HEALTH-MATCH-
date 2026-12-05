import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Egg,
  Fish,
  Leaf,
  Lock,
  MapPin,
  Milk,
  Nut,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
  User,
  Wheat,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANCH_SEEDS,
  formatAllergyLabel,
} from '../data/catalog';
import type { AllergyKey, FamilyProfile, GenderOption } from '../types/healthMatch';
import { computeEmergencyBarcode, encodeEan13Modules } from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';
import { computeLoyaltyBarcode } from '../utils/loyaltyBarcode';
import { HealthMatchLogo } from './Logo';
import { PWAInstallButton } from './PWAInstallButton';

interface OnboardingViewProps {
  initialProfile: FamilyProfile;
  onComplete: (profile: FamilyProfile) => void;
  onSkip?: () => void;
  onOpenAdmin?: () => void;
}

const GENDERS: GenderOption[] = ['أنثى', 'ذكر', 'أفضل عدم التحديد'];
const RELATIONS = ['العضو الرئيسي', 'الابن / الابنة', 'الزوج / الزوجة', 'أحد الوالدين'];
const GOVERNORATES = ['الإسكندرية', 'الساحل الشمالي', 'القاهرة الكبرى', 'محافظة أخرى'];

function getAllergyIcon(key: AllergyKey) {
  switch (key) {
    case 'lactose':
      return Milk;
    case 'gluten':
      return Wheat;
    case 'nuts':
      return Nut;
    case 'seafood':
      return Fish;
    case 'soy':
      return Leaf;
    case 'eggs':
      return Egg;
    case 'skin_allergies':
    default:
      return ShieldPlus;
  }
}

export function OnboardingView({ initialProfile, onComplete, onSkip, onOpenAdmin }: OnboardingViewProps) {
  const [name, setName] = useState(initialProfile.name === 'مريم عادل' ? '' : initialProfile.name);
  const [age, setAge] = useState(initialProfile.age || '');
  const [gender, setGender] = useState<GenderOption>(initialProfile.gender || 'أنثى');
  const [relation, setRelation] = useState(initialProfile.relation || 'العضو الرئيسي');
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [governorate, setGovernorate] = useState(initialProfile.governorate || 'الإسكندرية');
  const [preferredBranch, setPreferredBranch] = useState(
    initialProfile.preferredBranch || BRANCH_SEEDS[0].name
  );
  const [emergencyNote, setEmergencyNote] = useState(initialProfile.emergencyNote || '');
  const isFreshRegistration = initialProfile.name === 'مريم عادل';
  const [selectedAllergies, setSelectedAllergies] = useState<AllergyKey[]>(
    isFreshRegistration ? [] : initialProfile.allergies
  );
  const [allergyError, setAllergyError] = useState(false);

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setAllergyError(false);
    setSelectedAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const previewProfile: FamilyProfile = useMemo(
    () => ({
      ...initialProfile,
      name: name.trim() || 'عضو HEALTH MATCH',
      age: age.trim() || '28',
      gender,
      relation,
      phone: phone.trim() || undefined,
      governorate,
      preferredBranch,
      allergies: selectedAllergies,
      emergencyNote: emergencyNote.trim() || undefined,
    }),
    [initialProfile, name, age, gender, relation, phone, governorate, preferredBranch, selectedAllergies, emergencyNote]
  );

  const loyaltyPass = useMemo(() => computeLoyaltyBarcode(previewProfile), [previewProfile]);
  const emergencyPass = useMemo(() => computeEmergencyBarcode(previewProfile), [previewProfile]);
  const barcodeModules = useMemo(() => encodeEan13Modules(loyaltyPass.ean13), [loyaltyPass.ean13]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAllergies.length === 0) {
      playHapticFeedback('alert');
      setAllergyError(true);
      document
        .getElementById('onboarding-allergy-picker')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    playHapticFeedback('success');
    onComplete({
      ...previewProfile,
      name: name.trim() || 'عضو جديد',
      age: age.trim() || '28',
    });
  };

  return (
    <div className="min-h-screen text-[#17252A] flex flex-col bg-gradient-to-b from-[#FFF8EE] via-[#FFFCF7] to-[#F3FCF9]">
      {/* Refined Top Bar */}
      <header className="sticky top-0 z-30 border-b border-orange-200/70 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <HealthMatchLogo className="w-9 h-9 sm:w-10 sm:h-10 shrink-0" />
            <div className="min-w-0">
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0F4C5C] block leading-none truncate">
                HEALTH MATCH
              </span>
              <span className="hidden sm:block text-[11px] font-semibold text-slate-500">
                منظومة التسوق الآمن والفحص الطبي للحساسية
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <PWAInstallButton compact />
            <a
              href="tel:15260"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#FF5E1A] hover:underline"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>15260</span>
            </a>
            {onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#0F4C5C]/30 bg-[#F0FDFA] px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-extrabold text-[#0F4C5C] hover:border-[#0F4C5C] hover:bg-[#CCFBF1] transition-colors min-h-[38px] whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
                <span>إدارة المالك</span>
              </button>
            )}
            {onSkip && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onSkip();
                }}
                className="rounded-xl border border-orange-200/80 bg-white px-2.5 sm:px-4 py-2 text-[11px] sm:text-sm font-bold text-[#0F4C5C] hover:border-[#FF5E1A] hover:text-[#FF5E1A] transition-colors min-h-[38px] whitespace-nowrap"
              >
                تخطي كضيف
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 md:py-10">
        {/* Hero Intro Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/60 pb-6"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-extrabold text-[#FF5E1A] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>إنشاء الملف الصحي وبطاقة العضوية والنقاط</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0F4C5C] leading-tight text-balance">
              سجّل حسابك الاحترافي لحماية دقيقة ومكافآت فورية
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              تظهر بطاقتك الرقمية وباركود النقاط والطوارئ مباشرة بمجرد استكمال البيانات، مع فحص فوري لأي منتج داخل أو خارج التطبيق.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#0F4C5C] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF5E1A]" />
              1. البيانات الشخصية
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0F4C5C]" />
              2. الفرع والتوصيل
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#059669]" />
              3. ملف الحساسية الطبي
            </span>
          </div>
        </motion.div>

        {onOpenAdmin && (
          <div className="mb-6 rounded-2xl border border-[#0F4C5C]/20 bg-gradient-to-l from-[#F0FDFA] via-white to-[#FFF7ED] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#0F4C5C]">
              <Lock className="w-4 h-4 text-[#0F4C5C] shrink-0" />
              <span className="font-bold">
                دخول المالك أو الإدارة: لا يلزم تسجيل حساب عميل — افتح لوحة التحكم مباشرة بكلمة المرور فقط.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onOpenAdmin();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0B3945] transition-colors min-h-[40px] shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>فتح إدارة المالك بكلمة المرور</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Registration Form Column */}
          <motion.form
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl border border-orange-200/80 bg-white p-6 md:p-8 hm-shadow-card space-y-8"
          >
            {/* Step 1: Identity & Contact */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] flex items-center gap-2">
                  <User className="w-5 h-5 text-[#FF5E1A]" />
                  <span>1. البيانات الشخصية والتواصل</span>
                </h2>
                <span className="text-xs font-semibold text-slate-400">مطلوب للتشخيص</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الاسم الكامل *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: سارة محمود الشناوي"
                    className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الموبايل (اختياري لمتابعة 15260)
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010 1234 5678"
                    className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 font-mono text-left focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      العمر *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={110}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="28"
                      className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 tabular-nums focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      النوع
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as GenderOption)}
                      className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-3 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                    >
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الصفة داخل العائلة
                  </label>
                  <select
                    value={relation}
                    onChange={(e) => setRelation(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                  >
                    {RELATIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Step 2: Governorate & Branch */}
            <section className="border-t border-orange-100 pt-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#FF5E1A]" />
                  <span>2. المحافظة والفرع المفضل للتوصيل</span>
                </h2>
                <span className="text-xs font-semibold text-[#059669]">توصيل خلال 30 دقيقة</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    المحافظة / المنطقة
                  </label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                  >
                    {GOVERNORATES.map((gov) => (
                      <option key={gov} value={gov}>
                        {gov}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الفرع الأقرب لطلباتك
                  </label>
                  <select
                    value={preferredBranch}
                    onChange={(e) => setPreferredBranch(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[46px]"
                  >
                    {BRANCH_SEEDS.map((branch) => (
                      <option key={branch.id} value={branch.name}>
                        {branch.name} — {branch.region} ({branch.deliveryEta})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Step 3: Medical Allergy Matrix */}
            <section
              id="onboarding-allergy-picker"
              className="border-t border-orange-100 pt-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-[#FF5E1A]" />
                    <span>3. اختاري نوع الحساسية *</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختاري حساسيتك في هذه الصفحة لتظهر لك منتجاتها المخصصة بالصور في الصفحة التالية بعد التسجيل مباشرة.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="text-[#FF5E1A] tabular-nums">
                    المختار: {selectedAllergies.length} من 7
                  </span>
                  {selectedAllergies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setSelectedAllergies([]);
                      }}
                      className="text-[#0F4C5C] hover:text-[#FF5E1A] underline"
                    >
                      مسح الاختيار
                    </button>
                  )}
                </div>
              </div>

              {allergyError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-700">
                  اختاري نوع حساسية واحد على الأقل من المربعات بالأسفل لتظهر لك المنتجات المناسبة بالصور فور الدخول.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = selectedAllergies.includes(cat.id);
                  const Icon = getAllergyIcon(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleAllergy(cat.id)}
                      style={{
                        backgroundImage: active
                          ? `linear-gradient(135deg, ${cat.accentTint} 0%, #FFFFFF 100%)`
                          : undefined,
                      }}
                      className={`text-right rounded-2xl border p-4 transition-all duration-200 flex items-start justify-between gap-3 min-h-[84px] active:scale-[0.98] ${
                        active
                          ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/25 hm-shadow-card'
                          : 'border-orange-100 bg-white hover:border-orange-300 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                            active
                              ? 'bg-[#FF5E1A] text-white'
                              : 'bg-orange-50 text-[#0F4C5C]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="font-display text-sm font-extrabold text-[#0F4C5C]">
                            {cat.label}
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                            تجنب: {cat.avoidKeywords.slice(0, 4).join('، ')}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          active
                            ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                            : 'border border-orange-200 bg-white text-transparent'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظة طبية أو تعليمات طوارئ (اختياري — تظهر في كرت الطوارئ)
                </label>
                <input
                  type="text"
                  value={emergencyNote}
                  onChange={(e) => setEmergencyNote(e.target.value)}
                  placeholder="مثال: حساسية شديدة من الفول السوداني — يحمل قلم إبينفرين طوارئ"
                  className="w-full rounded-xl border border-orange-200 bg-[#FFFCF8] px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:bg-white focus:outline-none min-h-[44px]"
                />
              </div>

              {selectedAllergies.length > 0 && (
                <div className="rounded-2xl border border-emerald-200/80 bg-[#F4FCFA] px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#0F4C5C]">
                  <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>
                    تم اختيار: {selectedAllergies.map(formatAllergyLabel).join(' · ')} — ستفتح لك منتجاتها بالصور في الصفحة التالية فور تسجيل الدخول.
                  </span>
                </div>
              )}
            </section>

            {/* Privacy Notice & Submit Bar */}
            <div className="border-t border-orange-100 pt-5 space-y-4">
              <div className="rounded-2xl border border-teal-200/80 bg-[#F4FCFA] px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#0F4C5C]">
                <Lock className="w-4 h-4 text-[#059669] shrink-0" />
                <span>بياناتك على موبايلك بس، ولا نشاركها مع أي جهة — وتقدر تمسحها في أي وقت من حسابي.</span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F4C5C]">
                  <Sparkles className="w-4 h-4 text-[#FF5E1A] shrink-0" />
                  <span>يبدأ رصيدك بـ 0 نقطة — واكسب النقاط عند مسح المنتجات أو الشراء أو طلب الدليفري</span>
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-7 py-3.5 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(255,94,26,0.52)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[48px] whitespace-nowrap"
                >
                  <span>
                    {selectedAllergies.length > 0
                      ? 'دخول وعرض منتجات حساسيتي بالصور'
                      : 'إنشاء الملف وتفعيل بطاقتك'}
                  </span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.form>

          {/* Live Digital Membership & Loyalty Card Preview Column */}
          <motion.aside
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 lg:sticky lg:top-24 space-y-5"
          >
            {/* Live Preview Membership Card */}
            <div className="rounded-3xl overflow-hidden border border-orange-200/80 bg-gradient-to-br from-[#093D4A] via-[#0F4C5C] to-[#FF6A1A] text-white p-6 space-y-5 hm-shadow-hero">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>معاينة حية لبطاقة عضويتك الرقمية</span>
                  </p>
                  <h3 className="font-display text-xl font-extrabold mt-1">
                    {previewProfile.name}
                  </h3>
                  <p className="text-xs text-teal-100 mt-0.5">
                    {previewProfile.relation} · {previewProfile.age} سنة · {preferredBranch}
                  </p>
                </div>
                <div className="text-left shrink-0">
                  <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums leading-none">
                    0
                  </div>
                  <div className="text-[10px] text-teal-100 mt-1">نقطة عند التسجيل</div>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-teal-100">ملف الحماية النشط</span>
                  <span className="font-mono text-amber-200 text-[11px]">
                    {emergencyPass.medicalId}
                  </span>
                </div>
                <p className="font-bold text-white leading-relaxed">
                  {selectedAllergies.length > 0
                    ? selectedAllergies.map(formatAllergyLabel).join(' · ')
                    : 'فحص عام لجميع مسببات الحساسية'}
                </p>
              </div>

              {/* Scannable Loyalty Barcode Preview */}
              <div className="rounded-2xl bg-white p-4 text-center space-y-1.5 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                  <span>باركود نقاط صحتي القابل للمسح</span>
                  <span className="font-mono text-[#0F4C5C]">{loyaltyPass.loyaltyId}</span>
                </div>
                <svg
                  viewBox={`0 0 ${barcodeModules.length} 40`}
                  className="w-full max-w-[230px] h-14 mx-auto"
                  preserveAspectRatio="none"
                  aria-label="معاينة باركود بطاقة العضوية"
                >
                  <rect x={0} y={0} width={barcodeModules.length} height={40} fill="#FFFFFF" />
                  {barcodeModules.split('').map((bit, idx) =>
                    bit === '1' ? (
                      <rect key={idx} x={idx} y={2} width={1} height={36} fill="#17252A" />
                    ) : null
                  )}
                </svg>
                <p
                  dir="ltr"
                  className="font-mono text-xs font-extrabold tracking-[0.2em] text-[#0F4C5C] tabular-nums"
                >
                  {loyaltyPass.ean13}
                </p>
              </div>
            </div>

            {/* Clean Brand Showcase Assurance Card (No People) */}
            <div className="rounded-3xl overflow-hidden border border-orange-200/80 bg-white hm-shadow-card">
              <img
                src="/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg"
                alt="منتجات المراعي ولبنيتا الغذائية المعتمدة"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover"
              />
              <div className="p-4 space-y-2 bg-gradient-to-l from-[#FFEDD6] via-[#FFF9F0] to-[#DCFCE7]">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>شركات حقيقية وفحص فوري لأي باركود خارجي</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  تغطية شاملة لمنتجات جلاكسي، المراعي، لبنيتا، مكرونة حواء، شاي ليبتون، وجهينة مع دعم فحص أي منتج خارج التطبيق.
                </p>
              </div>
            </div>
          </motion.aside>
        </div>
      </main>
    </div>
  );
}
