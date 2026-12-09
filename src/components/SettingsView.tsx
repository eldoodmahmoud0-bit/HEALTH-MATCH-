import { useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  HeartPulse,
  LayoutDashboard,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { FamilyProfile } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { CertifiedMedicalReportSection } from './CertifiedMedicalReportSection';
import { GazaSupportBanner } from './GazaSupportBanner';
import { LanguageSelectorCard } from './LanguageSelectorCard';
import { ProjectGovernanceSection } from './ProjectGovernanceSection';

interface SettingsViewProps {
  activeProfile: FamilyProfile;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  hapticEnabled: boolean;
  onToggleHaptic: () => void;
  pushEnabled: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  unreadNotifications: number;
  onTogglePush: () => void;
  onOpenNotifications: () => void;
  onCheckUpdates: () => Promise<boolean>;
  onOpenAdmin: () => void;
  onOpenSOS: () => void;
  onReopenOnboarding: () => void;
  onClearAllData: () => void;
}

export function SettingsView({
  activeProfile,
  theme,
  onToggleTheme,
  hapticEnabled,
  onToggleHaptic,
  pushEnabled,
  pushPermission,
  unreadNotifications,
  onTogglePush,
  onOpenNotifications,
  onCheckUpdates,
  onOpenAdmin,
  onOpenSOS,
  onReopenOnboarding,
  onClearAllData,
}: SettingsViewProps) {
  const { t } = useI18n();
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckNote, setUpdateCheckNote] = useState<string | null>(null);

  const handleCheckUpdateClick = async () => {
    playHapticFeedback('tap');
    setCheckingUpdate(true);
    setUpdateCheckNote(null);
    try {
      const found = await onCheckUpdates();
      if (!found) {
        setUpdateCheckNote(
          `${t.settings.latestVersionNotePrefix} (2027.3.0) ${t.settings.latestVersionNoteSuffix}`
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Settings Header */}
      <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-gradient-to-l from-[#FFF5EA] via-white to-[#F0FDFA] dark:from-[#0B2933] dark:via-[#081F26] dark:to-[#092825] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hm-shadow-card">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <Settings className="w-4 h-4" />
            <span>
              {t.settings.kickerPrefix} · {activeProfile.name}
            </span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-50 tracking-tight">
            {t.settings.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-teal-200/85 max-w-2xl">
            {t.settings.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0F4C5C] to-[#13697A] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:-translate-y-0.5 transition-all min-h-[44px]"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>{t.settings.ownerManageBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('alert');
              onOpenSOS();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-red-700 dark:text-red-200 hover:bg-red-600 hover:text-white transition-colors min-h-[44px]"
          >
            <HeartPulse className="w-4 h-4" />
            <span>{t.settings.sosBtn}</span>
          </button>
        </div>
      </section>

      {/* Solidarity Notice: Egypt & Palestine Support + Official Donation Channels */}
      <GazaSupportBanner />

      {/* World Languages & Bilingual Switcher (i18n) */}
      <LanguageSelectorCard />

      {/* Interactive App Preferences Grid */}
      <section
        aria-label={t.settings.title}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        {/* Theme Toggle */}
        <div className="rounded-2xl border border-orange-200/75 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 flex flex-col justify-between gap-4 hm-shadow-card">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#FF5E1A]">
                {t.settings.visualThemeLabel}
              </span>
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-amber-400" />
              ) : (
                <Sun className="w-4 h-4 text-[#FF5E1A]" />
              )}
            </div>
            <h2 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {theme === 'dark' ? t.settings.darkModeActive : t.settings.lightModeActive}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">{t.settings.themeDesc}</p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] transition-colors min-h-[42px]"
          >
            {theme === 'dark' ? t.settings.switchToLight : t.settings.switchToDark}
          </button>
        </div>

        {/* Haptics / Soft Click */}
        <div className="rounded-2xl border border-orange-200/75 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 flex flex-col justify-between gap-4 hm-shadow-card">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#FF5E1A]">
                {t.settings.hapticsLabel}
              </span>
              {hapticEnabled ? (
                <Volume2 className="w-4 h-4 text-[#059669]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <h2 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {hapticEnabled ? t.settings.hapticsOn : t.settings.hapticsOff}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">{t.settings.hapticsDesc}</p>
          </div>
          <button
            type="button"
            onClick={onToggleHaptic}
            className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] transition-colors min-h-[42px]"
          >
            {hapticEnabled ? t.settings.muteHaptics : t.settings.enableHaptics}
          </button>
        </div>

        {/* Notifications & Updates */}
        <div className="rounded-2xl border border-orange-200/75 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 flex flex-col justify-between gap-4 hm-shadow-card">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#FF5E1A]">
                {t.settings.alertsLabel}
              </span>
              {pushEnabled ? (
                <BellRing className="w-4 h-4 text-[#059669]" />
              ) : (
                <BellOff className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <h2 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {t.settings.alertsHeading}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">
              {pushPermission === 'denied'
                ? t.settings.alertsDeniedDesc
                : t.settings.alertsDefaultDesc}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onTogglePush();
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors min-h-[42px] ${
                pushEnabled
                  ? 'border-emerald-300 bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300'
                  : 'border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100'
              }`}
            >
              {pushEnabled ? t.settings.disablePush : t.settings.enablePush}
            </button>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onOpenNotifications();
              }}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2B35] px-3 py-2 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 min-h-[42px]"
            >
              <Bell className="w-3.5 h-3.5 text-[#FF5E1A]" />
              <span>
                {t.settings.historyBtn}
                {unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Update Check, Onboarding & Local Data Privacy Controls */}
      <section className="rounded-3xl border border-teal-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-6 space-y-4 hm-shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#059669] dark:text-emerald-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t.settings.updatesPrivacyLabel}</span>
            </div>
            <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {t.settings.updatesPrivacyHeading}
            </h2>
            {updateCheckNote && (
              <p className="text-xs font-bold text-[#137868] dark:text-emerald-300 pt-1">
                {updateCheckNote}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={() => void handleCheckUpdateClick()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2B35] px-4 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868] min-h-[42px] disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span>{t.settings.checkUpdatesBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onReopenOnboarding();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[42px]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#FF5E1A]" />
              <span>{t.settings.reopenOnboardingBtn}</span>
            </button>

            {!confirmClearData ? (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('alert');
                  setConfirmClearData(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-extrabold text-rose-800 dark:text-rose-200 hover:bg-rose-600 hover:text-white transition-colors min-h-[42px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.settings.clearDataBtn}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 p-2.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-900 dark:text-rose-100">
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
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  {t.settings.confirmClearYes}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setConfirmClearData(false);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-teal-700 bg-white dark:bg-[#0D2B35] px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-teal-100"
                >
                  {t.settings.cancel}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Certified Medical Report (Alpha Hospital - Dr. Ahmed Araby) */}
      <CertifiedMedicalReportSection />

      {/* Full Executive Document & Management Flow Organizational Chart */}
      <ProjectGovernanceSection />
    </div>
  );
}
