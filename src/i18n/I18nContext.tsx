import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getLanguageMeta,
  isSupportedLanguageCode,
  type LanguageDirection,
  type WorldLanguage,
} from './languages';
import {
  getTranslationForLanguage,
  type TranslationDictionary,
} from './translations';

export const LANG_STORAGE_KEY = 'health_match_lang_v1';
export const LANG_MANUAL_FLAG_KEY = 'health_match_lang_manual_v1';

interface I18nContextValue {
  lang: string;
  language: string;
  languageMeta: WorldLanguage;
  dir: LanguageDirection;
  isRtl: boolean;
  t: TranslationDictionary;
  appDefaultLanguage: string;
  hasManualLanguage: boolean;
  setLanguage: (code: string, options?: { manual?: boolean }) => void;
  syncAppDefaultLanguage: (code?: string | null) => void;
  resetToAppDefault: () => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLanguage(): { lang: string; manual: boolean } {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    const manual = window.localStorage.getItem(LANG_MANUAL_FLAG_KEY) === '1';
    if (saved && isSupportedLanguageCode(saved)) {
      return { lang: getLanguageMeta(saved).code, manual };
    }
  } catch {
    // Ignore storage read failures
  }
  return { lang: 'ar', manual: false };
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readInitialLanguage(), []);
  const [lang, setLangState] = useState<string>(initial.lang);
  const [hasManualLanguage, setHasManualLanguage] = useState<boolean>(initial.manual);
  const [appDefaultLanguage, setAppDefaultLanguage] = useState<string>('ar');

  const languageMeta = useMemo(() => getLanguageMeta(lang), [lang]);
  const dir: LanguageDirection = languageMeta.dir;
  const isRtl = dir === 'rtl';
  const t = useMemo(() => getTranslationForLanguage(languageMeta.code), [languageMeta.code]);

  useEffect(() => {
    try {
      document.documentElement.lang = languageMeta.code;
      document.documentElement.dir = dir;
      document.title = t.meta.appTitle;
    } catch {
      // Ignore DOM sync errors
    }
  }, [dir, languageMeta.code, t.meta.appTitle]);

  const setLanguage = useCallback(
    (code: string, options?: { manual?: boolean }) => {
      const meta = getLanguageMeta(code);
      const isManual = options?.manual ?? true;
      setLangState(meta.code);
      setHasManualLanguage(isManual);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, meta.code);
        if (isManual) {
          window.localStorage.setItem(LANG_MANUAL_FLAG_KEY, '1');
        } else {
          window.localStorage.removeItem(LANG_MANUAL_FLAG_KEY);
        }
      } catch {
        // Ignore storage write errors
      }
    },
    []
  );

  const syncAppDefaultLanguage = useCallback(
    (code?: string | null) => {
      if (!code || !isSupportedLanguageCode(code)) return;
      const meta = getLanguageMeta(code);
      setAppDefaultLanguage(meta.code);
      if (!hasManualLanguage) {
        setLangState(meta.code);
        try {
          window.localStorage.setItem(LANG_STORAGE_KEY, meta.code);
        } catch {
          // Ignore storage error
        }
      }
    },
    [hasManualLanguage]
  );

  const resetToAppDefault = useCallback(() => {
    const meta = getLanguageMeta(appDefaultLanguage);
    setHasManualLanguage(false);
    setLangState(meta.code);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, meta.code);
      window.localStorage.removeItem(LANG_MANUAL_FLAG_KEY);
    } catch {
      // Ignore storage write errors
    }
  }, [appDefaultLanguage]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang: languageMeta.code,
      language: languageMeta.code,
      languageMeta,
      dir,
      isRtl,
      t,
      appDefaultLanguage,
      hasManualLanguage,
      setLanguage,
      syncAppDefaultLanguage,
      resetToAppDefault,
    }),
    [
      appDefaultLanguage,
      dir,
      hasManualLanguage,
      isRtl,
      languageMeta,
      resetToAppDefault,
      setLanguage,
      syncAppDefaultLanguage,
      t,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
