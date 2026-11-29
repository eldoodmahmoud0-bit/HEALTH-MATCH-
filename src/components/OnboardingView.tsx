import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { ALLERGY_CATEGORIES } from '../data/catalog';
import type { AllergyKey, FamilyProfile, GenderOption } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { HealthMatchLogo } from './Logo';

interface OnboardingViewProps {
  initialProfile: FamilyProfile;
  onComplete: (profile: FamilyProfile) => void;
  onSkip?: () => void;
}

const GENDERS: GenderOption[] = ['أنثى', 'ذكر', 'أفضل عدم التحديد'];

export function OnboardingView({ initialProfile, onComplete, onSkip }: OnboardingViewProps) {
  const [name, setName] = useState(initialProfile.name === 'مريم عادل' ? '' : initialProfile.name);
  const [age, setAge] = useState(initialProfile.age || '');
  const [gender, setGender] = useState<GenderOption>(initialProfile.gender || 'أنثى');
  const [selectedAllergies, setSelectedAllergies] = useState<AllergyKey[]>(
    initialProfile.allergies.length > 0 ? initialProfile.allergies : ['lactose', 'gluten']
  );

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setSelectedAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playHapticFeedback('success');
    onComplete({
      ...initialProfile,
      name: name.trim() || 'عضو جديد',
      age: age.trim() || '28',
      gender,
      allergies: selectedAllergies,
    });
  };

  return (
    <div className="min-h-screen text-[#17252A] flex flex-col">
      {/* Clean Top Bar */}
      <header className="border-b border-orange-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HealthMatchLogo className="w-10 h-10" />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0F4C5C]">
              HEALTH MATCH
            </span>
          </div>
          {onSkip && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onSkip();
              }}
              className="text-xs sm:text-sm font-bold text-[#0F4C5C] hover:text-[#FF5E1A] min-h-[40px] px-2"
            >
              تخطي والبدء كضيف
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Editorial Intro Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 space-y-6"
          >
            <div className="space-y-3">
              <p className="text-xs font-extrabold text-[#FF5E1A]">
                الخطوة الأولى · ملفك الطبي والشخصي
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-[#0F4C5C] leading-tight text-balance">
                سجّل بياناتك وحدد نوع الحساسية لحماية فورية.
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                بناءً على اختياراتك، سيقوم HEALTH MATCH تلقائياً بفحص كل منتج، تفعيل تنبيهات الخطر البرتقالية والحمراء في الماسح الضوئي، وترشيح وصفات وعروض آمنة لك ولعائلتك.
              </p>
            </div>

            <div className="rounded-3xl overflow-hidden border border-orange-200/80 bg-white hm-shadow-card">
              <img
                src="/src/assets/images/banner_safe_pantry_1795973251599.jpg"
                alt="منتجات غذائية خالية من مسببات الحساسية"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover"
              />
              <div className="p-4 space-y-1.5 bg-gradient-to-l from-[#FFEDD6] via-[#FFF9F0] to-[#DCFCE7]">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>فروعنا في الإسكندرية والساحل الشمالي · الخط الساخن 15260</span>
                </div>
                <p className="text-xs text-slate-700">
                  فلمنج · طوسون · العجمي · أبو يوسف · الإبراهيمية · ستانلي · أمواج
                </p>
              </div>
            </div>
          </motion.div>

          {/* Registration & Allergy Selection Form */}
          <motion.form
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl border border-orange-200/80 bg-white p-6 md:p-8 hm-shadow-card space-y-7"
          >
            <div className="space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#0F4C5C]">
                1. بيانات العميل الأساسية
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-3 md:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: سارة محمود"
                    className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    العمر
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={110}
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="28"
                    className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm text-slate-900 tabular-nums focus:border-[#FF5E1A] focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    النوع
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderOption)}
                    className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-[#FF5E1A] focus:outline-none min-h-[46px]"
                  >
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-orange-100 pt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0F4C5C]">
                    2. اختر أنواع الحساسية لديك
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    يمكنك اختيار أكثر من حساسية وتعديلها أو إضافة أفراد العائلة لاحقاً.
                  </p>
                </div>
                <span className="text-xs font-extrabold text-[#FF5E1A] tabular-nums">
                  المختار: {selectedAllergies.length} من 7
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = selectedAllergies.includes(cat.id);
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
                      className={`text-right rounded-2xl border p-4 transition-all duration-200 flex items-start justify-between gap-3 min-h-[76px] active:scale-[0.98] ${
                        active
                          ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/25 hm-shadow-card'
                          : 'border-orange-100 bg-white hover:border-orange-300 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="font-display text-sm font-extrabold text-[#0F4C5C]">
                          {cat.label}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {cat.description}
                        </p>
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
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <Sparkles className="w-4 h-4 text-[#FF5E1A]" />
                <span>تحصل على 160 نقطة صحة ترحيبية فور التسجيل</span>
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-7 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(255,94,26,0.5)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[48px] whitespace-nowrap"
              >
                <span>حفظ الملف والانتقال للرئيسية</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </motion.form>
        </div>
      </main>
    </div>
  );
}
