import { useMemo, useState } from 'react';
import { Check, Globe, Languages, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  getLocalizedLanguageName,
  WORLD_LANGUAGES,
  type LanguageRegion,
  type WorldLanguage,
} from '../i18n/languages';
import { hasNativeTranslationPack } from '../i18n/translations';
import { playHapticFeedback } from '../utils/haptics';

interface LanguageSelectorCardProps {
  onLanguageChanged?: (meta: WorldLanguage) => void;
  compact?: boolean;
}

export function LanguageSelectorCard({
  onLanguageChanged,
  compact = false,
}: LanguageSelectorCardProps) {
  const {
    lang,
    languageMeta,
    t,
    setLanguage,
    appDefaultLanguage,
    hasManualLanguage,
    resetToAppDefault,
  } = useI18n();

  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | LanguageRegion>('all');
  const [showAllLanguages, setShowAllLanguages] = useState(!compact);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORLD_LANGUAGES.filter((item) => {
      if (regionFilter !== 'all' && item.region !== regionFilter) {
        return false;
      }
      if (!q) {
        return showAllLanguages ? true : Boolean(item.featured || item.code === lang);
      }
      const localized = getLocalizedLanguageName(item, lang).toLowerCase();
      return (
        item.nativeName.toLowerCase().includes(q) ||
        item.arabicName.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        localized.includes(q)
      );
    });
  }, [lang, query, regionFilter, showAllLanguages]);

  const handleSelectLanguage = (item: WorldLanguage) => {
    playHapticFeedback('tap');
    setLanguage(item.code, { manual: true });
    onLanguageChanged?.(item);
  };

  const regionTabs: Array<{ id: 'all' | LanguageRegion; label: string }> = [
    { id: 'all', label: t.language.regionAll },
    { id: 'middle_east_africa', label: t.language.regionMiddleEastAfrica },
    { id: 'europe', label: t.language.regionEurope },
    { id: 'americas', label: t.language.regionAmericas },
    { id: 'asia_pacific', label: t.language.regionAsiaPacific },
  ];

  const defaultMeta = WORLD_LANGUAGES.find((l) => l.code === appDefaultLanguage) || WORLD_LANGUAGES[0];

  return (
    <section
      aria-label={t.language.sectionTitle}
      className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-6 space-y-5 hm-shadow-card"
    >
      {/* Header & Quick Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-orange-100 dark:border-teal-800/60 pb-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <Globe className="w-4 h-4 shrink-0" />
            <span>{t.language.sectionBadge}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
            {t.language.sectionTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-teal-200/85 max-w-2xl leading-relaxed">
            {t.language.sectionDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectLanguage(WORLD_LANGUAGES[0])}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all min-h-[42px] border ${
              lang === 'ar'
                ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                : 'border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{t.language.quickArabic}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectLanguage(WORLD_LANGUAGES[1])}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all min-h-[42px] border ${
              lang === 'en'
                ? 'border-[#0F4C5C] bg-[#0F4C5C] text-white shadow-sm'
                : 'border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.language.quickEnglish}</span>
          </button>

          {hasManualLanguage && lang !== appDefaultLanguage && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                resetToAppDefault();
                onLanguageChanged?.(defaultMeta);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-teal-700 bg-slate-50 dark:bg-[#0D2B35] px-3 py-2 text-xs font-bold text-slate-700 dark:text-teal-200 hover:border-[#FF5E1A] min-h-[42px]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#FF5E1A]" />
              <span>{t.language.resetToDefault}</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Language Status Strip */}
      <div className="rounded-2xl border border-teal-200/75 dark:border-teal-800 bg-[#F4FCFA] dark:bg-[#0B2832] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F4C5C] to-[#137868] text-white font-mono text-xs font-extrabold shrink-0">
            {languageMeta.shortBadge}
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-teal-300">
              {t.language.currentLanguageLabel}
            </div>
            <div className="font-display text-sm sm:text-base font-extrabold text-[#0F4C5C] dark:text-teal-50 flex flex-wrap items-center gap-2">
              <span>{languageMeta.nativeName}</span>
              <span className="text-xs font-semibold text-slate-500 dark:text-teal-300">
                ({getLocalizedLanguageName(languageMeta, lang)})
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
          <span className="rounded-lg border border-teal-200 dark:border-teal-700 bg-white dark:bg-[#081F26] px-2.5 py-1 text-[#0F4C5C] dark:text-teal-100">
            {languageMeta.dir === 'rtl' ? t.language.directionRtl : t.language.directionLtr}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-orange-200 dark:border-amber-700/60 bg-[#FFF8F0] dark:bg-amber-950/30 px-2.5 py-1 text-[#FF5E1A]">
            <Sparkles className="w-3 h-3" />
            <span>
              {WORLD_LANGUAGES.length} {t.language.worldCountLabel}
            </span>
          </span>
        </div>
      </div>

      {/* Search & Region Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-teal-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.language.searchPlaceholder}
            aria-label={t.language.searchPlaceholder}
            className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFFAF3] dark:bg-[#0B2832] ps-10 pe-4 py-2.5 text-xs sm:text-sm font-medium text-[#0F4C5C] dark:text-teal-50 placeholder:text-slate-400 focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {regionTabs.map((tab) => {
            const active = regionFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setRegionFilter(tab.id);
                  if (tab.id !== 'all') setShowAllLanguages(true);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-colors min-h-[34px] border ${
                  active
                    ? 'border-[#FF5E1A] bg-[#FF5E1A] text-white'
                    : 'border-slate-200 dark:border-teal-800 bg-slate-50 dark:bg-[#0D2B35] text-slate-700 dark:text-teal-200 hover:border-orange-300'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* World Languages Grid */}
      {filteredLanguages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-orange-200 dark:border-teal-800 p-6 text-center text-xs sm:text-sm font-bold text-slate-500 dark:text-teal-300">
          {t.language.noLanguagesFound}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[360px] overflow-y-auto pe-1">
          {filteredLanguages.map((item) => {
            const isSelected = item.code.toLowerCase() === lang.toLowerCase();
            const isNative = hasNativeTranslationPack(item.code);
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelectLanguage(item)}
                className={`group rounded-2xl border p-3 text-start transition-all flex items-center justify-between gap-2.5 min-h-[62px] ${
                  isSelected
                    ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FFF3E5] to-[#FFF9F2] dark:from-amber-950/40 dark:to-[#0D2B35] ring-2 ring-[#FF5E1A]/25'
                    : 'border-slate-200/90 dark:border-teal-800/70 bg-white dark:bg-[#0B2832] hover:border-orange-300 dark:hover:border-teal-600'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl font-mono text-[11px] font-extrabold shrink-0 ${
                      isSelected
                        ? 'bg-[#FF5E1A] text-white'
                        : 'bg-slate-100 dark:bg-[#081F26] text-[#0F4C5C] dark:text-teal-200'
                    }`}
                  >
                    {item.shortBadge}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50 truncate">
                      {item.nativeName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-teal-300/85 truncate flex items-center gap-1.5">
                      <span>{getLocalizedLanguageName(item, lang)}</span>
                      <span>·</span>
                      <span className="font-mono uppercase">{item.dir}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {isSelected ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#059669] text-white">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : isNative ? (
                    <span className="text-[10px] font-extrabold text-[#059669] dark:text-emerald-300">
                      ★
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {compact && !query && regionFilter === 'all' && !showAllLanguages && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAllLanguages(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]"
          >
            <Globe className="w-3.5 h-3.5 text-[#FF5E1A]" />
            <span>
              {t.common.viewAll} ({WORLD_LANGUAGES.length})
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
