import { useState } from 'react';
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
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col">
      {/* Clean Top Bar */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <HealthMatchLogo className="w-10 h-10" />
            <span className="font-display text-lg font-bold tracking-tight text-neutral-900">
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
              className="text-xs sm:text-sm font-semibold text-neutral-500 hover:text-[#E04F00] min-h-[40px] px-2"
            >
              تخطي والبدء كضيف
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Editorial Intro Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#E04F00]">
                الخطوة الأولى · ملفك الطبي والشخصي
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-neutral-900 leading-tight text-balance">
                سجّل بياناتك وحدد نوع الحساسية لحماية فورية.
              </h1>
              <p className="text-sm text-neutral-600 leading-relaxed">
                بناءً على اختياراتك، سيقوم HEALTH MATCH تلقائياً بفحص كل منتج، تفعيل تنبيهات الخطر البرتقالية والحمراء في الماسح الضوئي، وترشيح وصفات وعروض آمنة لك ولعائلتك.
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-50">
              <img
                src="/src/assets/images/banner_safe_pantry_1795973251599.jpg"
                alt="منتجات غذائية خالية من مسببات الحساسية"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover"
              />
              <div className="p-4 space-y-1.5 bg-[#FFF7F2]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#E04F00]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>فروعنا في الإسكندرية والساحل الشمالي · الخط الساخن 15260</span>
                </div>
                <p className="text-xs text-neutral-600">
                  فلمنج · طوسون · العجمي · أبو يوسف · الإبراهيمية · ستانلي · أمواج
                </p>
              </div>
            </div>
          </div>

          {/* Registration & Allergy Selection Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl border border-neutral-200 bg-white p-6 md:p-8 shadow-xs space-y-7"
          >
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-neutral-900">
                1. بيانات العميل الأساسية
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-3 md:col-span-1">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: سارة محمود"
                    className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 focus:border-[#E04F00] focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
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
                    className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 tabular-nums focus:border-[#E04F00] focus:outline-none min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    النوع
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderOption)}
                    className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 focus:border-[#E04F00] focus:outline-none min-h-[46px]"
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

            <div className="border-t border-neutral-200 pt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-neutral-900">
                    2. اختر أنواع الحساسية لديك
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    يمكنك اختيار أكثر من حساسية وتعديلها أو إضافة أفراد العائلة لاحقاً.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#E04F00] tabular-nums">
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
                      className={`text-right rounded-2xl border p-4 transition-all flex items-start justify-between gap-3 min-h-[76px] ${
                        active
                          ? 'border-[#E04F00] bg-[#FFF7F2] ring-2 ring-[#E04F00]/20'
                          : 'border-neutral-200 bg-white hover:border-neutral-300'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="font-display text-sm font-bold text-neutral-900">
                          {cat.label}
                        </div>
                        <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                          {cat.description}
                        </p>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          active
                            ? 'bg-[#E04F00] text-white'
                            : 'border border-neutral-300 bg-white text-transparent'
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
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <Sparkles className="w-4 h-4 text-[#E04F00]" />
                <span>تحصل على 160 نقطة صحة ترحيبية فور التسجيل</span>
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#E04F00] px-7 py-3.5 text-sm font-bold text-white hover:bg-[#C44400] transition-colors min-h-[48px] whitespace-nowrap"
              >
                <span>حفظ الملف والانتقال للرئيسية</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
