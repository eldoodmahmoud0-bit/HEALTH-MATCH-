import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  LayoutDashboard,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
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
import { useI18n } from '../i18n/I18nContext';
import {
  translateAllergyLabel,
  translateGender,
  translateLoyaltyReward,
  translateRelation,
} from '../i18n/translations';
import type {
  AllergyKey,
  FamilyProfile,
  GenderOption,
  LoyaltyReward,
  Product,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { EmergencyAllergyCard } from './EmergencyAllergyCard';
import { LoyaltyPointsCard } from './LoyaltyPointsCard';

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
  onScanLoyaltyCode?: (barcode: string) => void;
  onPointsEarned?: (points: number, reason: string) => void;
  onAddToCart?: (product: Product) => void;
  healthPoints: number;
  pointsHistory: Array<{ id: string; label: string; delta: number }>;
  activeReward: LoyaltyReward | null;
  onRedeemReward: (reward: LoyaltyReward) => void;
  hapticEnabled: boolean;
  onToggleHaptic: () => void;
  pushEnabled?: boolean;
  pushPermission?: NotificationPermission | 'unsupported';
  unreadNotifications?: number;
  onTogglePush?: () => void;
  onOpenNotifications?: () => void;
  onClearAllData?: () => void;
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
  onScanLoyaltyCode,
  onPointsEarned,
  onAddToCart,
  healthPoints,
  pointsHistory,
  activeReward,
  onRedeemReward,
  hapticEnabled,
  onToggleHaptic,
  pushEnabled = false,
  pushPermission = 'default',
  unreadNotifications = 0,
  onTogglePush,
  onOpenNotifications,
  onClearAllData,
}: ProfileViewProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const [showNewForm, setShowNewForm] = useState(false);
  const [confirmClearData, setConfirmClearData] = useState(false);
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
    <div dir={dir} className="space-y-10 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-sky-200/70 dark:border-slate-700/60 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] dark:text-slate-100 tracking-tight">
            {t.profile.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {t.profile.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#0891b2] bg-[#ecfeff] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0891b2] hover:bg-[#0891b2] hover:text-white transition-colors min-h-[44px]"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>{t.header.ownerBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onReopenOnboarding();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-[#ecfeff] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0f2f4f] hover:border-[#0891b2] min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4 text-[#0891b2]" />
            <span>{t.settings.reopenOnboardingBtn}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHaptic}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0f2f4f] hover:border-[#0891b2] min-h-[44px]"
          >
            {hapticEnabled ? (
              <Volume2 className="w-4 h-4 text-[#10b981]" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>{hapticEnabled ? t.settings.hapticsOn : t.settings.hapticsOff}</span>
          </button>

          {onTogglePush && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onTogglePush();
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors min-h-[44px] ${
                pushEnabled
                  ? 'border-emerald-300 bg-[#ECFDF5] text-[#10b981]'
                  : 'border-sky-200 bg-white text-[#0f2f4f] hover:border-[#0891b2]'
              }`}
            >
              {pushEnabled ? (
                <BellRing className="w-4 h-4 text-[#10b981]" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-400" />
              )}
              <span>
                {pushEnabled
                  ? t.settings.disablePush
                  : pushPermission === 'denied'
                    ? isAr
                      ? 'إشعارات المتصفح محظورة'
                      : 'Notifications Blocked'
                    : t.settings.enablePush}
              </span>
            </button>
          )}

          {onOpenNotifications && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onOpenNotifications();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0f2f4f] hover:border-[#0891b2] min-h-[44px]"
            >
              <Bell className="w-4 h-4 text-[#0891b2]" />
              <span>
                {t.header.notificationsBtn}
                {unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Section 1: Family Profiles Manager */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0891b2]" />
              <span>{isAr ? 'ملفات أفراد العائلة' : 'Family Profiles'}</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setShowNewForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-sky-500/20 hover:from-[#0e7490] hover:to-[#0891b2] min-h-[40px]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t.profile.addMemberBtn}</span>
            </button>
          </div>

          <div className="space-y-3">
            {profiles.map((prof) => {
              const isSelected = prof.id === activeProfile.id;
              return (
                <div
                  key={prof.id}
                  className={`rounded-2xl border p-4 transition-all duration-200 ${
                    isSelected
                      ? 'border-[#0891b2] bg-gradient-to-l from-[#bae6fd] via-[#f0fdfa] to-[#d1fae5] dark:from-[#0F3946] dark:via-[#142340] dark:to-[#123247] hm-shadow-card-hover'
                      : 'border-sky-200/70 dark:border-slate-700/60 bg-white dark:bg-[#101b33] hm-shadow-card hover:border-[#0d9488] hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        onSelectProfile(prof.id);
                      }}
                      className="text-start flex-1"
                    >
                      <div className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-slate-100">
                        {prof.name}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {translateRelation(prof.relation, language)} · {prof.age}{' '}
                        {isAr ? 'سنة' : 'yrs'} · {translateGender(prof.gender, language)}
                      </p>
                      <p className="text-xs font-medium text-[#0891b2] mt-1.5">
                        {prof.allergies.length > 0
                          ? prof.allergies
                              .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                              .join(' · ')
                          : isAr
                            ? 'لا توجد حساسيات محددة'
                            : 'No allergies selected'}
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
                        className="p-2 text-slate-400 hover:text-red-600 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <AnimatePresence>
            {showNewForm && (
              <motion.form
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleCreateMember}
                className="rounded-3xl border border-sky-200 bg-gradient-to-br from-[#cffafe] via-[#f0fdfa] to-[#ECFDF5] p-5 space-y-4 hm-shadow-card"
              >
              <h3 className="font-display text-sm font-extrabold text-[#0f2f4f]">
                {t.profile.addMemberBtn}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.onboarding.namePlaceholder}
                  className="rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                />
                <input
                  type="text"
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value)}
                  placeholder={t.onboarding.relationLabel}
                  className="rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                />
                <input
                  type="number"
                  min={1}
                  max={110}
                  required
                  value={newAge}
                  onChange={(e) => setNewAge(e.target.value)}
                  placeholder={t.onboarding.ageLabel}
                  className="rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm tabular-nums min-h-[42px]"
                />
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as GenderOption)}
                  className="rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {translateGender(g, language)}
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
                      className={`rounded-xl px-3 py-2 text-xs font-bold min-h-[38px] transition-all ${
                        selected
                          ? 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white shadow-sm'
                          : 'border border-sky-200 bg-white text-[#0f2f4f]'
                      }`}
                    >
                      {translateAllergyLabel(cat.id, language, cat.shortLabel)}
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-semibold text-[#0f2f4f] min-h-[40px]"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-sm min-h-[40px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.common.save}</span>
                </button>
              </div>
            </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Active Member Editor + Emergency Allergy Card */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl border border-sky-200/80 dark:border-slate-700/60 bg-white dark:bg-[#101b33] p-6 space-y-5 hm-shadow-card">
            <h2 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
              {t.common.edit}: {activeProfile.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-300 mb-1">
                  {t.onboarding.nameLabel}
                </label>
                <input
                  type="text"
                  value={activeProfile.name}
                  onChange={(e) => onSaveProfile({ ...activeProfile, name: e.target.value })}
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white px-3.5 py-2.5 text-sm min-h-[42px] focus:border-[#0891b2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-300 mb-1">
                  {t.onboarding.ageLabel}
                </label>
                <input
                  type="number"
                  value={activeProfile.age}
                  onChange={(e) => onSaveProfile({ ...activeProfile, age: e.target.value })}
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white px-3.5 py-2.5 text-sm tabular-nums min-h-[42px] focus:border-[#0891b2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-300 mb-1">
                  {t.onboarding.genderLabel}
                </label>
                <select
                  value={activeProfile.gender}
                  onChange={(e) =>
                    onSaveProfile({
                      ...activeProfile,
                      gender: e.target.value as GenderOption,
                    })
                  }
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white px-3.5 py-2.5 text-sm min-h-[42px] focus:border-[#0891b2] focus:outline-none"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {translateGender(g, language)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-300 mb-1">
                  SOS {t.delivery.phoneLabel}
                </label>
                <input
                  type="tel"
                  value={activeProfile.emergencyPhone || ''}
                  onChange={(e) =>
                    onSaveProfile({ ...activeProfile, emergencyPhone: e.target.value })
                  }
                  placeholder="010xxxxxxxx"
                  className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white px-3.5 py-2.5 text-sm font-mono tabular-nums min-h-[42px] focus:border-[#0891b2] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#0f2f4f] dark:text-slate-300 mb-2.5">
                {t.profile.allergiesHeading}
              </p>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_CATEGORIES.map((cat) => {
                  const active = activeProfile.allergies.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleActiveAllergy(cat.id)}
                      style={active ? undefined : { backgroundColor: cat.accentTint }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all min-h-[40px] ${
                        active
                          ? 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white shadow-sm'
                          : 'border border-sky-200/80 text-[#0f2f4f] hover:border-[#0891b2]'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{translateAllergyLabel(cat.id, language, cat.shortLabel)}</span>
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
            onUpdateEmergencyPhone={(phone) =>
              onSaveProfile({ ...activeProfile, emergencyPhone: phone })
            }
          />
        </div>
      </section>

      {/* Section 2: Health Points Loyalty */}
      <section className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-[#bae6fd] via-[#f8fcff] to-[#DCFCE7] p-6 md:p-8 space-y-6 hm-shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-sky-200/60 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] text-white shadow-[0_10px_22px_-8px_rgba(8,145,178,0.5)] hm-float-slow">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0f2f4f]">
                {t.loyalty.title}
              </h2>
              <p className="text-xs text-slate-600">{t.loyalty.subtitle}</p>
            </div>
          </div>

          <div className="text-start md:text-end">
            <p className="text-xs font-semibold text-slate-500">{t.loyalty.currentPoints}</p>
            <p className="font-display text-3xl font-extrabold text-[#0891b2] tabular-nums">
              {healthPoints} {t.common.points}
            </p>
          </div>
        </div>

        <LoyaltyPointsCard
          profile={activeProfile}
          healthPoints={healthPoints}
          onScanLoyaltyCode={onScanLoyaltyCode}
          onPointsEarned={onPointsEarned}
          onAddToCart={onAddToCart}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {LOYALTY_REWARDS.map((reward) => {
            const canAfford = healthPoints >= reward.pointsCost;
            const isApplied = activeReward?.id === reward.id;
            const localizedReward = translateLoyaltyReward(reward, language);
            return (
              <div
                key={reward.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-all duration-200 hover:-translate-y-1 ${
                  isApplied
                    ? 'border-[#0891b2] bg-gradient-to-b from-[#cffafe] to-white hm-shadow-card-hover'
                    : 'border-sky-200/70 bg-white hm-shadow-card'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#0891b2] tabular-nums">
                    {reward.pointsCost} {t.common.points} ·{' '}
                    {isAr ? 'مكافأة حصرية' : 'Exclusive Reward'}
                  </div>
                  <h3 className="font-display text-base font-extrabold text-[#0f2f4f]">
                    {localizedReward.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {localizedReward.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford && !isApplied}
                  onClick={() => {
                    playHapticFeedback('success');
                    onRedeemReward(reward);
                  }}
                  className={`w-full rounded-xl px-4 py-2.5 text-xs font-bold transition-all min-h-[42px] active:scale-[0.97] ${
                    isApplied
                      ? 'bg-gradient-to-l from-[#0f2f4f] to-[#0891b2] text-white'
                      : canAfford
                        ? 'bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] text-white shadow-[0_8px_18px_-6px_rgba(8,145,178,0.42)] hover:from-[#0e7490] hover:to-[#0891b2]'
                        : 'bg-sky-50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isApplied
                    ? t.loyalty.redeemedBtn
                    : canAfford
                      ? t.loyalty.redeemBtn
                      : isAr
                        ? `تحتاج ${reward.pointsCost - healthPoints} نقطة إضافية`
                        : `Need ${reward.pointsCost - healthPoints} more ${t.common.points}`}
                </button>
              </div>
            );
          })}
        </div>

        {pointsHistory.length > 0 && (
          <div className="border-t border-sky-200/60 pt-4 space-y-2">
            <p className="text-xs font-bold text-[#0f2f4f]">{t.loyalty.historyTitle}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {pointsHistory.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl bg-white/90 border border-sky-100 px-3.5 py-2 text-xs"
                >
                  <span className="text-slate-700 truncate pe-2">{entry.label}</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      entry.delta >= 0 ? 'text-[#10b981]' : 'text-[#0891b2]'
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

      {/* Section 3: Local-Only Privacy & Clear My Data */}
      <section
        aria-label={t.settings.updatesPrivacyLabel}
        className="rounded-3xl border border-sky-200/80 bg-gradient-to-l from-[#f0fdfa] via-white to-[#FFF7EC] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hm-shadow-card"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#10b981]">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{t.settings.updatesPrivacyLabel}</span>
          </div>
          <h2 className="font-display text-lg font-extrabold text-[#0f2f4f]">
            {t.settings.updatesPrivacyHeading}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isAr
              ? 'ملفات العائلة، الحساسيات، الطلبات، ورصيد النقاط محفوظة محلياً على جهازك فقط. يمكنك مسح كل بياناتك بضغطة واحدة في أي وقت.'
              : 'Family profiles, allergies, orders, and loyalty points remain on your device for offline safety. You may clear all local data anytime.'}
          </p>
        </div>

        {onClearAllData && (
          <div className="shrink-0">
            {!confirmClearData ? (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('alert');
                  setConfirmClearData(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-800 hover:bg-rose-600 hover:text-white transition-colors min-h-[44px] whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t.settings.clearDataBtn}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-900 pe-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{t.settings.confirmClearQuestion}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('alert');
                    setConfirmClearData(false);
                    onClearAllData();
                  }}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700 min-h-[38px]"
                >
                  {t.settings.confirmClearYes}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setConfirmClearData(false);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 min-h-[38px]"
                >
                  {t.common.cancel}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
