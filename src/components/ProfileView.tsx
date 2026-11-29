import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  LayoutDashboard,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  LOYALTY_REWARDS,
  formatAllergyLabel,
} from '../data/catalog';
import type {
  AllergyKey,
  FamilyProfile,
  GenderOption,
  LoyaltyReward,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { EmergencyAllergyCard } from './EmergencyAllergyCard';

interface ProfileViewProps {
  profiles: FamilyProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onSaveProfile: (profile: FamilyProfile) => void;
  onCreateProfile: (profile: FamilyProfile) => void;
  onDeleteProfile: (id: string) => void;
  onReopenOnboarding: () => void;
  onOpenAdmin: () => void;
  onScanEmergencyCode?: (barcode: string) => void;
  healthPoints: number;
  pointsHistory: Array<{ id: string; label: string; delta: number }>;
  activeReward: LoyaltyReward | null;
  onRedeemReward: (reward: LoyaltyReward) => void;
  hapticEnabled: boolean;
  onToggleHaptic: () => void;
}

const GENDERS: GenderOption[] = ['أنثى', 'ذكر', 'أفضل عدم التحديد'];

export function ProfileView({
  profiles,
  activeProfileId,
  onSelectProfile,
  onSaveProfile,
  onCreateProfile,
  onDeleteProfile,
  onReopenOnboarding,
  onOpenAdmin,
  onScanEmergencyCode,
  healthPoints,
  pointsHistory,
  activeReward,
  onRedeemReward,
  hapticEnabled,
  onToggleHaptic,
}: ProfileViewProps) {
  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newGender, setNewGender] = useState<GenderOption>('أنثى');
  const [newRelation, setNewRelation] = useState('طفل');
  const [newAllergies, setNewAllergies] = useState<AllergyKey[]>(['nuts']);

  const toggleActiveAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    const updatedAllergies = activeProfile.allergies.includes(key)
      ? activeProfile.allergies.filter((a) => a !== key)
      : [...activeProfile.allergies, key];
    onSaveProfile({ ...activeProfile, allergies: updatedAllergies });
  };

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    playHapticFeedback('success');
    const created: FamilyProfile = {
      id: `prof-${Date.now()}`,
      name: newName.trim(),
      age: newAge.trim() || '10',
      gender: newGender,
      relation: newRelation.trim() || 'فرد من العائلة',
      allergies: newAllergies,
      emergencyNote: 'يرجى حمل قلم الإبينفرين أو مضاد الهيستامين الموصوف طبياً عند اللزوم.',
    };
    onCreateProfile(created);
    setNewName('');
    setNewAge('');
    setShowNewForm(false);
  };

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-neutral-900 tracking-tight">
            ملفات العائلة، نقاط صحتي، وبطاقة الطوارئ
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            أدر ملفات الحساسية لجميع أفراد الأسرة، استبدل نقاطك بخصومات، واحتفظ ببطاقة الطوارئ الطبية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E04F00] bg-[#FFF7F2] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#E04F00] hover:bg-[#E04F00] hover:text-white transition-colors min-h-[44px]"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>لوحة تحكم الإدارة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onReopenOnboarding();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-neutral-800 hover:border-[#E04F00] min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4 text-[#E04F00]" />
            <span>شاشة التسجيل الأولية</span>
          </button>

          <button
            type="button"
            onClick={onToggleHaptic}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-neutral-800 hover:border-[#E04F00] min-h-[44px]"
          >
            {hapticEnabled ? (
              <Volume2 className="w-4 h-4 text-[#E04F00]" />
            ) : (
              <VolumeX className="w-4 h-4 text-neutral-500" />
            )}
            <span>{hapticEnabled ? 'صوت اللمس: مفعل' : 'صوت اللمس: مكتوم'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Family Profiles Manager */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-neutral-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#E04F00]" />
              <span>ملفات أفراد العائلة</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setShowNewForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E04F00] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#C44400] min-h-[40px]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة فرد جديد</span>
            </button>
          </div>

          <div className="space-y-3">
            {profiles.map((prof) => {
              const isSelected = prof.id === activeProfile.id;
              return (
                <div
                  key={prof.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#E04F00] bg-[#FFF7F2]'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        onSelectProfile(prof.id);
                      }}
                      className="text-right flex-1"
                    >
                      <div className="font-display text-base font-bold text-neutral-900">
                        {prof.name}
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                        {prof.relation} · {prof.age} سنة · {prof.gender}
                      </p>
                      <p className="text-xs text-neutral-600 mt-1.5">
                        {prof.allergies.length > 0
                          ? prof.allergies.map(formatAllergyLabel).join(' · ')
                          : 'لا توجد حساسيات محددة'}
                      </p>
                    </button>

                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          onDeleteProfile(prof.id);
                        }}
                        aria-label={`حذف ملف ${prof.name}`}
                        className="p-2 text-neutral-400 hover:text-red-600 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {showNewForm && (
            <form
              onSubmit={handleCreateMember}
              className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 space-y-4"
            >
              <h3 className="font-display text-sm font-bold text-neutral-900">
                إضافة ملف حساسية جديد
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="الاسم (مثال: آدم)"
                  className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                />
                <input
                  type="text"
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value)}
                  placeholder="صلة القرابة (الابن، الزوجة...)"
                  className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                />
                <input
                  type="number"
                  min={1}
                  max={110}
                  required
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder="العمر"
                  className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm tabular-nums min-h-[42px]"
                />
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as GenderOption)}
                  className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const selected = newAllergies.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setNewAllergies((prev) =>
                          prev.includes(cat.id)
                            ? prev.filter((item) => item !== cat.id)
                            : [...prev, cat.id]
                        );
                      }}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold min-h-[38px] ${
                        selected
                          ? 'bg-[#E04F00] text-white'
                          : 'border border-neutral-300 bg-white text-neutral-700'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 min-h-[40px]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#E04F00] px-4 py-2 text-xs font-semibold text-white min-h-[40px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>حفظ الفرد</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Active Member Editor + Emergency Allergy Card */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-neutral-900">
              تعديل الملف النشط: {activeProfile.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">الاسم</label>
                <input
                  type="text"
                  value={activeProfile.name}
                  onChange={(e) => onSaveProfile({ ...activeProfile, name: e.target.value })}
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">العمر</label>
                <input
                  type="number"
                  value={activeProfile.age}
                  onChange={(e) => onSaveProfile({ ...activeProfile, age: e.target.value })}
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm tabular-nums min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">النوع</label>
                <select
                  value={activeProfile.gender}
                  onChange={(e) =>
                    onSaveProfile({
                      ...activeProfile,
                      gender: e.target.value as GenderOption,
                    })
                  }
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[42px]"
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
              <p className="text-xs font-semibold text-neutral-600 mb-2.5">
                اختيارات الحساسية المعتمدة للفحص
              </p>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = activeProfile.allergies.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleActiveAllergy(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors min-h-[40px] ${
                        active
                          ? 'bg-[#E04F00] text-white'
                          : 'border border-neutral-300 bg-white text-neutral-700 hover:border-[#E04F00]'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Emergency Allergy Card with Scannable Barcode */}
          <EmergencyAllergyCard
            profile={activeProfile}
            onScanEmergencyCode={onScanEmergencyCode}
          />
        </div>
      </section>

      {/* Section 2: Health Points Loyalty */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7F2] text-[#E04F00]">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-neutral-900">
                برنامج نقاط صحتي والمكافآت
              </h2>
              <p className="text-xs text-neutral-600">
                اكسب نقاطاً عند فحص المنتجات (+15)، إضافة تقييم مجتمعي (+25)، أو الطلب من الفروع.
              </p>
            </div>
          </div>

          <div className="text-right md:text-left">
            <p className="text-xs text-neutral-500">الرصيد المتاح</p>
            <p className="font-display text-3xl font-bold text-[#E04F00] tabular-nums">
              {healthPoints} نقطة
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {LOYALTY_REWARDS.map((reward) => {
            const canAfford = healthPoints >= reward.pointsCost;
            const isApplied = activeReward?.id === reward.id;
            return (
              <div
                key={reward.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                  isApplied ? 'border-[#E04F00] bg-[#FFF7F2]' : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#E04F00] tabular-nums">
                    {reward.pointsCost} نقطة · وفر {reward.discountEgp} ج.م
                  </div>
                  <h3 className="font-display text-base font-bold text-neutral-900">
                    {reward.title}
                  </h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">{reward.description}</p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford && !isApplied}
                  onClick={() => {
                    playHapticFeedback('success');
                    onRedeemReward(reward);
                  }}
                  className={`w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors min-h-[42px] ${
                    isApplied
                      ? 'bg-neutral-900 text-white'
                      : canAfford
                        ? 'bg-[#E04F00] text-white hover:bg-[#C44400]'
                        : 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                  }`}
                >
                  {isApplied
                    ? 'مفعلة على الطلب القادم'
                    : canAfford
                      ? 'استبدال للطلب الحالي'
                      : `تحتاج ${reward.pointsCost - healthPoints} نقطة إضافية`}
                </button>
              </div>
            );
          })}
        </div>

        {pointsHistory.length > 0 && (
          <div className="border-t border-neutral-100 pt-4 space-y-2">
            <p className="text-xs font-semibold text-neutral-700">سجل النقاط الأخير</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {pointsHistory.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl bg-neutral-50 px-3.5 py-2 text-xs"
                >
                  <span className="text-neutral-700 truncate pl-2">{entry.label}</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      entry.delta >= 0 ? 'text-emerald-700' : 'text-[#E04F00]'
                    }`}
                  >
                    {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
