import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Egg,
  Fish,
  Globe,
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
  Users,
  Wheat,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANCH_SEEDS,
  formatAllergyLabel,
} from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { getLocalizedLanguageName, WORLD_LANGUAGES } from '../i18n/languages';
import {
  translateAllergyLabel,
  translateGender,
  translateRelation,
} from '../i18n/translations';
import type { AllergyKey, FamilyProfile, GenderOption } from '../types/healthMatch';
import { computeEmergencyBarcode, encodeEan13Modules } from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';
import { computeLoyaltyBarcode } from '../utils/loyaltyBarcode';
import { HealthMatchLogo } from './Logo';
import { PWAInstallButton } from './PWAInstallButton';

interface OnboardingViewProps {
  initialProfile: FamilyProfile;
  onComplete: (profile: FamilyProfile) => void;
  onOpenAdmin?: () => void;
  onBackToWelcome?: () => void;
  brandName?: string;
  brandSlogan?: string;
  logoUrl?: string;
}

const GENDERS: GenderOption[] = ['أنثى', 'ذكر', 'أفضل عدم التحديد'];
const RELATIONS = ['العضو الرئيسي', 'الابن / الابنة', 'الزوج / الزوجة', 'أحد الوالدين'];
const GOVERNORATES = [
  'الإسكندرية',
  'الساحل الشمالي ومرسى مطروح',
  'البحيرة والدلتا',
  'دمياط',
  'القاهرة الكبرى',
  'محافظة أخرى',
];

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

export function OnboardingView({
  initialProfile,
  onComplete,
  onOpenAdmin,
  onBackToWelcome,
  brandName,
  brandSlogan,
  logoUrl,
}: OnboardingViewProps) {
  const { lang, dir, t, setLanguage } = useI18n();
  const isAr = lang === 'ar';

  const isFreshRegistration = initialProfile.name === 'مريم عادل';
  const [name, setName] = useState(
    isFreshRegistration ? '' : initialProfile.name
  );
  const [age, setAge] = useState(
    isFreshRegistration ? '' : initialProfile.age || ''
  );
  const [gender, setGender] = useState<GenderOption>(initialProfile.gender || 'أنثى');
  const [relation, setRelation] = useState(
    isFreshRegistration ? 'العضو الرئيسي' : initialProfile.relation || 'العضو الرئيسي'
  );
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [governorate, setGovernorate] = useState(
    initialProfile.governorate || 'الإسكندرية'
  );
  const [preferredBranch, setPreferredBranch] = useState(
    initialProfile.preferredBranch || BRANCH_SEEDS[0].name
  );
  const [emergencyNote, setEmergencyNote] = useState(
    isFreshRegistration ? '' : initialProfile.emergencyNote || ''
  );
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

  const selectedBranchMeta = useMemo(
    () => BRANCH_SEEDS.find((b) => b.name === preferredBranch) || BRANCH_SEEDS[0],
    [preferredBranch]
  );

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
    [
      initialProfile,
      name,
      age,
      gender,
      relation,
      phone,
      governorate,
      preferredBranch,
      selectedAllergies,
      emergencyNote,
    ]
  );

  const loyaltyPass = useMemo(
    () => computeLoyaltyBarcode(previewProfile),
    [previewProfile]
  );
  const emergencyPass = useMemo(
    () => computeEmergencyBarcode(previewProfile),
    [previewProfile]
  );
  const barcodeModules = useMemo(
    () => encodeEan13Modules(loyaltyPass.ean13),
    [loyaltyPass.ean13]
  );

  const step1Complete = name.trim().length >= 2 && Number(age) >= 1;
  const step2Complete = Boolean(governorate && preferredBranch);
  const step3Complete = selectedAllergies.length > 0;
  const completionPct =
    (step1Complete ? 34 : name.trim() || age.trim() ? 18 : 0) +
    (step2Complete ? 33 : 0) +
    (step3Complete ? 33 : 0);

  const scrollToSection = (sectionId: string) => {
    playHapticFeedback('tap');
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
    <div
      dir={dir}
      className="min-h-screen text-[#0f172a] flex flex-col bg-[#f8fafc] relative overflow-x-clip"
    >
      {/* Subtle Architectural Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(6,182,212,0.18),transparent_70%),radial-gradient(ellipse_55%_45%_at_15%_15%,rgba(16,185,129,0.14),transparent_70%),radial-gradient(ellipse_40%_35%_at_85%_10%,rgba(251,191,36,0.14),transparent_70%)]"
      />

      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-sky-200/80 bg-white/92 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <HealthMatchLogo
              className="w-10 h-10 shrink-0"
              srcOverride={logoUrl}
              altOverride={brandName || 'HEALTH MATCH'}
            />
            <div className="min-w-0">
              <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f2f4f] block leading-none truncate">
                {brandName || 'HEALTH MATCH'}
              </span>
              <span className="hidden sm:block text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                {brandSlogan || t.meta.appSubtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {onBackToWelcome && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onBackToWelcome();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-[#ecfeff] px-2.5 py-1.5 text-[11px] sm:text-xs font-extrabold text-[#0f2f4f] hover:border-[#0891b2] transition-colors min-h-[38px] whitespace-nowrap"
              >
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'الترحيب' : 'Welcome'}</span>
              </button>
            )}
            <label className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-[#f0fdfb] px-2 py-1.5 text-xs font-bold text-[#0b2440]">
              <Globe className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
              <select
                aria-label={t.header.languageQuickBtn}
                value={lang}
                onChange={(e) => {
                  playHapticFeedback('tap');
                  setLanguage(e.target.value, { manual: true });
                }}
                className="bg-transparent text-[11px] sm:text-xs font-extrabold text-[#0b2440] focus:outline-none max-w-[110px] sm:max-w-[160px]"
              >
                {WORLD_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName} ({item.shortBadge})
                  </option>
                ))}
              </select>
            </label>
            <PWAInstallButton compact />
            <a
              href="tel:15260"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-mono font-bold text-[#0f2f4f] hover:text-[#0891b2] transition-colors whitespace-nowrap min-h-[40px]"
            >
              <Phone className="w-3.5 h-3.5 text-[#0891b2]" />
              <span>15260</span>
            </a>
            {onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-extrabold text-[#0b2440] hover:border-[#0f2f4f] hover:bg-[#EDF7F6] transition-colors min-h-[40px] whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
                <span>{t.header.ownerBtn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8 md:py-10 space-y-6 sm:space-y-8">
        {/* Flagship Clinical-Luxury Hero Header */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-bl from-[#0f1a33] via-[#163557] to-[#0f766e] text-white p-6 sm:p-8 shadow-[0_24px_60px_-22px_rgba(7,43,53,0.45)] border border-white/10"
        >
          {/* Metallic Gold & Teal Architectural Rim Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.22),transparent_70%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-10 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(8,145,178,0.18),transparent_70%)]"
          />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 sm:gap-5 max-w-2xl">
              <div className="hidden sm:flex h-16 w-16 rounded-2xl bg-white/10 border border-[#D4AF37]/40 p-1.5 backdrop-blur-sm shrink-0 shadow-lg items-center justify-center">
                <img
                  src="/icon-192x192.png"
                  alt="شعار درع HEALTH MATCH"
                  className="h-full w-full rounded-xl object-cover"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold tracking-wide text-[#FCD34D] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{t.onboarding.badge}</span>
                </p>
                <h1 className="font-display text-2xl sm:text-3xl md:text-[2.15rem] font-extrabold text-white leading-tight text-balance">
                  {t.onboarding.title}
                </h1>
                <p className="text-xs sm:text-sm text-slate-100/90 leading-relaxed max-w-xl">
                  {t.onboarding.subtitle}
                </p>
              </div>
            </div>

            {/* Interactive Live Completion Progress Tracker */}
            <div className="w-full lg:w-[360px] shrink-0 rounded-2xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-sky-50">
                  {isAr ? 'جاهزية الملف الصحي' : 'Profile Readiness'}
                </span>
                <span className="font-mono text-[#FCD34D] tabular-nums">{completionPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${completionPct}%` }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-l from-[#0891b2] via-[#0d9488] to-[#FCD34D]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-0.5">
                {[
                  { id: 'step-identity', num: '01', label: 'الهوية', done: step1Complete },
                  { id: 'step-branch', num: '02', label: 'الفرع', done: step2Complete },
                  { id: 'onboarding-allergy-picker', num: '03', label: 'الحساسية', done: step3Complete },
                ].map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => scrollToSection(step.id)}
                    className={`rounded-xl px-2.5 py-2 text-right transition-all border min-h-[44px] flex flex-col justify-between ${
                      step.done
                        ? 'bg-emerald-400/15 border-emerald-300/40 text-white'
                        : 'bg-white/5 border-white/10 text-slate-100/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full text-[10px] font-mono">
                      <span>{step.num}</span>
                      {step.done && <Check className="w-3 h-3 text-emerald-300" />}
                    </div>
                    <span className="text-[11px] font-bold truncate w-full mt-0.5">
                      {step.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* Main Split 12-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
          {/* Registration Form Column */}
          <motion.form
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-8 shadow-[0_20px_50px_-24px_rgba(15,47,79,0.16)] space-y-8"
          >
            {/* Section 01: Identity & Contact */}
            <section id="step-identity" className="scroll-mt-24 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b2440] text-white font-mono text-xs font-bold shrink-0">
                    01
                  </span>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0b2440] leading-snug">
                      البيانات الشخصية والتواصل
                    </h2>
                    <p className="text-xs text-slate-500">
                      تُستخدم لتوليد اسمك على بطاقة العضوية والتوصيل السريع
                    </p>
                  </div>
                </div>
                {step1Complete && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#10b981] shrink-0">
                    <Check className="w-4 h-4" />
                    <span>مكتمل</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    الاسم الكامل *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: سارة محمود الشناوي"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    رقم الموبايل (اختياري لمتابعة 15260)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-phone"
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="010 1234 5678"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 font-mono text-left placeholder:text-slate-400 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-age"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    العمر *
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-age"
                      type="number"
                      min={1}
                      max={110}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="28"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-relation"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    الصفة داخل العائلة
                  </label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="reg-relation"
                      value={relation}
                      onChange={(e) => setRelation(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                    >
                      {RELATIONS.map((rel) => (
                        <option key={rel} value={rel}>
                          {translateRelation(rel, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Gender Segmented Selector */}
                <div className="sm:col-span-2">
                  <span className="block text-xs font-bold text-slate-700 mb-1.5">
                    {t.onboarding.genderLabel}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={t.onboarding.genderLabel}
                    className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100/80 p-1.5 border border-slate-200/70"
                  >
                    {GENDERS.map((g) => {
                      const active = gender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            playHapticFeedback('tap');
                            setGender(g);
                          }}
                          className={`rounded-xl px-2 sm:px-3 py-2.5 text-xs font-bold transition-all min-h-[44px] whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#0b2440] shadow-sm ring-1 ring-slate-200/80'
                              : 'text-slate-600 hover:text-[#0b2440]'
                          }`}
                        >
                          {translateGender(g, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 02: Governorate & Branch */}
            <section id="step-branch" className="scroll-mt-24 pt-2 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b2440] text-white font-mono text-xs font-bold shrink-0">
                    02
                  </span>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0b2440] leading-snug">
                      المحافظة والفرع المفضل للتوصيل
                    </h2>
                    <p className="text-xs text-slate-500">
                      نربطك بأقرب فرع متوفر به منتجات حساسيتك
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#10b981] whitespace-nowrap shrink-0">
                  {selectedBranchMeta.deliveryEta}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-governorate"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    المحافظة / المنطقة
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="reg-governorate"
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                    >
                      {GOVERNORATES.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-branch"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    الفرع الأقرب لطلباتك
                  </label>
                  <select
                    id="reg-branch"
                    value={preferredBranch}
                    onChange={(e) => setPreferredBranch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-900 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                  >
                    {BRANCH_SEEDS.map((branch) => (
                      <option key={branch.id} value={branch.name}>
                        {branch.name} — {branch.region} ({branch.deliveryEta})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800/10 bg-[#ecfbf7] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0f2f4f]">
                <span className="font-bold">
                  فرعك المختار: {selectedBranchMeta.name} · {selectedBranchMeta.region}
                </span>
                <span className="font-semibold text-[#0891b2]">
                  التوصيل المقدر: {selectedBranchMeta.deliveryEta}
                </span>
              </div>
            </section>

            {/* Section 03: Medical Allergy Matrix */}
            <section id="onboarding-allergy-picker" className="scroll-mt-24 pt-2 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0891b2] text-white font-mono text-xs font-bold shrink-0">
                    03
                  </span>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0b2440] leading-snug">
                      اختاري نوع الحساسية *
                    </h2>
                    <p className="text-xs text-slate-500">
                      تظهر لك المنتجات المطابقة بالصور فور الدخول مع تنبيه تلقائي عند أي مكون خطر
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold shrink-0">
                  <span className="font-mono text-[#0b2440] tabular-nums">
                    المختار: <span className="text-[#0891b2]">{selectedAllergies.length}</span> / 7
                  </span>
                  {selectedAllergies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setSelectedAllergies([]);
                      }}
                      className="text-slate-500 hover:text-[#0891b2] underline underline-offset-4 transition-colors min-h-[36px]"
                    >
                      مسح الكل
                    </button>
                  )}
                </div>
              </div>

              <AnimatePresence>
                {allergyError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-center gap-2.5 text-xs font-extrabold text-rose-700"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      اختاري نوع حساسية واحد على الأقل من البطاقات بالأسفل لتفعيل الحماية وعرض المنتجات المناسبة.
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = selectedAllergies.includes(cat.id);
                  const Icon = getAllergyIcon(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleAllergy(cat.id)}
                      aria-pressed={active}
                      style={{
                        backgroundImage: active
                          ? `linear-gradient(135deg, ${cat.accentTint} 0%, #FFFFFF 90%)`
                          : undefined,
                      }}
                      className={`group text-right rounded-2xl border p-4 transition-all duration-150 flex items-start justify-between gap-3 min-h-[88px] active:scale-[0.98] ${
                        active
                          ? 'border-[#0891b2] ring-2 ring-[#0891b2]/20 shadow-[0_12px_26px_-12px_rgba(8,145,178,0.35)]'
                          : 'border-slate-200 bg-white hover:border-[#0891b2]/45 hover:-translate-y-0.5 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl shrink-0 transition-colors ${
                            active
                              ? 'bg-gradient-to-br from-[#0891b2] to-[#0d9488] text-white shadow-sm'
                              : 'bg-slate-100 text-[#0f2f4f] group-hover:bg-[#EBF6F4]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="font-display text-sm font-extrabold text-[#0b2440]">
                            {translateAllergyLabel(cat.id, lang, cat.label)}
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                            {isAr ? 'تجنب: ' : 'Avoid: '}
                            {cat.avoidKeywords.slice(0, 4).join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                          active
                            ? 'bg-[#0891b2] text-white scale-100'
                            : 'border border-slate-300 bg-white text-transparent scale-95'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="reg-emergency-note"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  ملاحظة طبية أو تعليمات طوارئ (اختياري — تظهر في كرت الطوارئ)
                </label>
                <div className="relative">
                  <ShieldAlert className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-emergency-note"
                    type="text"
                    value={emergencyNote}
                    onChange={(e) => setEmergencyNote(e.target.value)}
                    placeholder="مثال: حساسية شديدة من الفول السوداني — يحمل قلم إبينفرين طوارئ"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pr-10 pl-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891b2] focus:bg-white focus:ring-4 focus:ring-[#0891b2]/10 focus:outline-none transition-all min-h-[48px]"
                  />
                </div>
              </div>

              {selectedAllergies.length > 0 && (
                <div className="rounded-2xl border border-emerald-200 bg-[#EFFBF6] px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#0b2440]">
                  <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0" />
                  <span>
                    ملف الحماية المختار: {selectedAllergies.map(formatAllergyLabel).join(' · ')}
                  </span>
                </div>
              )}
            </section>

            {/* Privacy Assurance & Primary CTA Bar */}
            <div className="border-t border-slate-100 pt-6 space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#0f2f4f]">
                <Lock className="w-4 h-4 text-[#0891b2] shrink-0" />
                <span>
                  بياناتك محفوظة ومشفّرة محلياً على جهازك فقط ولا نشاركها مع أي جهة — وتعمل معك حتى بدون إنترنت.
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <Sparkles className="w-4 h-4 text-[#0891b2] shrink-0" />
                  <span>
                    يبدأ رصيدك بـ 0 نقطة — اكسب النقاط عند المسح والشراء والدليفري
                  </span>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-l from-[#0891b2] via-[#06b6d4] to-[#FF8F00] px-7 py-3.5 text-sm font-extrabold text-white shadow-[0_14px_30px_-10px_rgba(8,145,178,0.55)] hover:shadow-[0_18px_36px_-10px_rgba(8,145,178,0.65)] hover:-translate-y-0.5 active:scale-[0.98] transition-all min-h-[52px] whitespace-nowrap shrink-0"
                >
                  <span>
                    {selectedAllergies.length > 0
                      ? t.onboarding.submitBtn
                      : `${t.onboarding.submitBtn} · ${getLocalizedLanguageName(
                          WORLD_LANGUAGES.find((w) => w.code === lang) || WORLD_LANGUAGES[0],
                          lang
                        )}`}
                  </span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.form>

          {/* Sticky Live Membership Pass & Trust Showcase Column */}
          <motion.aside
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 lg:sticky lg:top-24 space-y-5"
          >
            {/* Metallic Biometric Shield Membership Card */}
            <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#062229] via-[#163557] to-[#0f766e] text-white p-6 space-y-5 shadow-[0_26px_60px_-20px_rgba(7,43,53,0.55)]">
              {/* Subtle Metallic Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(252,211,77,0.14),transparent_70%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.16),transparent_70%)]"
              />

              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-xl bg-white/10 border border-[#D4AF37]/45 p-1 shrink-0 shadow-inner">
                    <img
                      src="/icon-192x192.png"
                      alt="شعار البطاقة"
                      className="h-full w-full rounded-lg object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#FCD34D] tracking-wide">
                      معاينة حية لبطاقة العضوية والأمان
                    </p>
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-white mt-0.5 truncate">
                      {previewProfile.name}
                    </h3>
                    <p className="text-xs text-slate-100/85 mt-0.5 truncate">
                      {previewProfile.relation} · {previewProfile.age} سنة · {preferredBranch}
                    </p>
                  </div>
                </div>

                <div className="text-left shrink-0 pl-1">
                  <div className="font-display text-2xl font-extrabold text-[#FCD34D] tabular-nums leading-none">
                    0
                  </div>
                  <div className="text-[10px] text-slate-100/80 mt-1">نقطة</div>
                </div>
              </div>

              <div className="relative rounded-2xl bg-white/[0.08] border border-white/15 backdrop-blur-sm p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-100/85">معرّف الطوارئ الطبي</span>
                  <span className="font-mono text-[#FCD34D] text-[11px] tracking-wider">
                    {emergencyPass.medicalId}
                  </span>
                </div>
                <p className="font-bold text-white leading-relaxed">
                  {selectedAllergies.length > 0
                    ? selectedAllergies.map(formatAllergyLabel).join(' · ')
                    : 'فحص عام لجميع مسببات الحساسية'}
                </p>
                {emergencyNote.trim() && (
                  <p className="text-[11px] text-amber-200/95 border-t border-white/10 pt-2 leading-relaxed">
                    ملاحظة طوارئ: {emergencyNote.trim()}
                  </p>
                )}
              </div>

              {/* Crisp Scannable EAN-13 Loyalty Barcode Dock */}
              <div className="relative rounded-2xl bg-white p-4 text-center space-y-1.5 shadow-inner">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                  <span>باركود نقاط صحتي القابل للمسح</span>
                  <span className="font-mono text-[#0b2440]">{loyaltyPass.loyaltyId}</span>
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
                      <rect key={idx} x={idx} y={2} width={1} height={36} fill="#0b2440" />
                    ) : null
                  )}
                </svg>
                <p
                  dir="ltr"
                  className="font-mono text-xs font-extrabold tracking-[0.2em] text-[#0b2440] tabular-nums"
                >
                  {loyaltyPass.ean13}
                </p>
              </div>
            </div>

            {/* Clean Brand & Barcode Coverage Card */}
            <div className="rounded-3xl overflow-hidden border border-slate-200/90 bg-white shadow-[0_14px_34px_-18px_rgba(15,47,79,0.16)]">
              <img
                src="/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg"
                alt="منتجات المراعي ولبنيتا الغذائية المعتمدة"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover"
              />
              <div className="p-4 sm:p-5 space-y-2 bg-gradient-to-l from-[#e6f9f8] via-white to-[#ecfbf7]">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0b2440]">
                  <ShieldCheck className="w-4 h-4 text-[#0891b2] shrink-0" />
                  <span>شركات حقيقية وفحص فوري لأي باركود خارجي</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  تغطية شاملة لمنتجات جلاكسي، المراعي، لبنيتا، مكرونة حواء، شاي ليبتون، وجهينة مع دعم فحص أي منتج خارج التطبيق.
                </p>
              </div>
            </div>

            {/* Subtle Owner Portal Access Strip */}
            {onOpenAdmin && (
              <div className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2.5 text-xs text-[#0b2440] min-w-0">
                  <Lock className="w-4 h-4 text-[#0891b2] shrink-0" />
                  <span className="font-bold truncate">
                    إدارة المالك: دخول مباشر بكلمة المرور
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    onOpenAdmin();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b2440] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#0f2f4f] transition-colors min-h-[40px] whitespace-nowrap shrink-0"
                >
                  <span>فتح اللوحة</span>
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      </main>

      <footer className="relative z-10 border-t border-emerald-200/80 bg-gradient-to-l from-[#ECFDF5] via-white to-[#ecfeff] px-4 py-3.5">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-center gap-2.5 text-center">
          <img
            src="/assets/aistudio/Gemini_Generated_Image_2b78k22b78k22b78_45e9fc4d.jpeg"
            alt={isAr ? 'فلسطين قضيتنا — مصر وفلسطين يد واحدة' : 'Palestine is Our Cause'}
            className="h-8 w-14 rounded-lg border border-slate-200 object-cover object-center shrink-0 shadow-2xs"
          />
          <p className="text-xs sm:text-sm font-extrabold text-[#0f2f4f]">
            {isAr
              ? 'هذا التطبيق يدعم القضية الفلسطينية وأهل غزة'
              : 'This application supports the Palestinian cause and the people of Gaza'}
          </p>
        </div>
      </footer>
    </div>
  );
}
