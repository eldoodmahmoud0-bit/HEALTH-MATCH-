export type LanguageDirection = 'rtl' | 'ltr';

export type LanguageRegion =
  | 'middle_east_africa'
  | 'europe'
  | 'americas'
  | 'asia_pacific';

export interface WorldLanguage {
  code: string;
  nativeName: string;
  arabicName: string;
  englishName: string;
  region: LanguageRegion;
  dir: LanguageDirection;
  shortBadge: string;
  featured?: boolean;
}

export const WORLD_LANGUAGES: WorldLanguage[] = [
  // Featured & Middle East / Africa
  { code: 'ar', nativeName: 'العربية', arabicName: 'العربية', englishName: 'Arabic', region: 'middle_east_africa', dir: 'rtl', shortBadge: 'AR', featured: true },
  { code: 'en', nativeName: 'English', arabicName: 'الإنجليزية', englishName: 'English', region: 'americas', dir: 'ltr', shortBadge: 'EN', featured: true },
  { code: 'fr', nativeName: 'Français', arabicName: 'الفرنسية', englishName: 'French', region: 'europe', dir: 'ltr', shortBadge: 'FR', featured: true },
  { code: 'es', nativeName: 'Español', arabicName: 'الإسبانية', englishName: 'Spanish', region: 'europe', dir: 'ltr', shortBadge: 'ES', featured: true },
  { code: 'de', nativeName: 'Deutsch', arabicName: 'الألمانية', englishName: 'German', region: 'europe', dir: 'ltr', shortBadge: 'DE', featured: true },
  { code: 'tr', nativeName: 'Türkçe', arabicName: 'التركية', englishName: 'Turkish', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'TR', featured: true },
  { code: 'it', nativeName: 'Italiano', arabicName: 'الإيطالية', englishName: 'Italian', region: 'europe', dir: 'ltr', shortBadge: 'IT', featured: true },
  { code: 'pt', nativeName: 'Português', arabicName: 'البرتغالية', englishName: 'Portuguese', region: 'americas', dir: 'ltr', shortBadge: 'PT', featured: true },
  { code: 'ru', nativeName: 'Русский', arabicName: 'الروسية', englishName: 'Russian', region: 'europe', dir: 'ltr', shortBadge: 'RU', featured: true },
  { code: 'zh', nativeName: '中文 (简体)', arabicName: 'الصينية (المبسطة)', englishName: 'Chinese (Simplified)', region: 'asia_pacific', dir: 'ltr', shortBadge: 'ZH', featured: true },
  { code: 'ja', nativeName: '日本語', arabicName: 'اليابانية', englishName: 'Japanese', region: 'asia_pacific', dir: 'ltr', shortBadge: 'JA', featured: true },
  { code: 'ko', nativeName: '한국어', arabicName: 'الكورية', englishName: 'Korean', region: 'asia_pacific', dir: 'ltr', shortBadge: 'KO', featured: true },

  // Middle East & Africa
  { code: 'fa', nativeName: 'فارسی', arabicName: 'الفارسية', englishName: 'Persian', region: 'middle_east_africa', dir: 'rtl', shortBadge: 'FA' },
  { code: 'ur', nativeName: 'اردو', arabicName: 'الأردية', englishName: 'Urdu', region: 'asia_pacific', dir: 'rtl', shortBadge: 'UR' },
  { code: 'he', nativeName: 'עברית', arabicName: 'العبرية', englishName: 'Hebrew', region: 'middle_east_africa', dir: 'rtl', shortBadge: 'HE' },
  { code: 'ku', nativeName: 'کوردی', arabicName: 'الكردية', englishName: 'Kurdish', region: 'middle_east_africa', dir: 'rtl', shortBadge: 'KU' },
  { code: 'ps', nativeName: 'پښتو', arabicName: 'البشتوية', englishName: 'Pashto', region: 'middle_east_africa', dir: 'rtl', shortBadge: 'PS' },
  { code: 'sw', nativeName: 'Kiswahili', arabicName: 'السواحلية', englishName: 'Swahili', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'SW' },
  { code: 'am', nativeName: 'አማርኛ', arabicName: 'الأمهرية', englishName: 'Amharic', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'AM' },
  { code: 'ha', nativeName: 'Hausa', arabicName: 'الهوسا', englishName: 'Hausa', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'HA' },
  { code: 'yo', nativeName: 'Yorùbá', arabicName: 'اليوروبا', englishName: 'Yoruba', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'YO' },
  { code: 'af', nativeName: 'Afrikaans', arabicName: 'الأفريقانية', englishName: 'Afrikaans', region: 'middle_east_africa', dir: 'ltr', shortBadge: 'AF' },

  // Europe
  { code: 'nl', nativeName: 'Nederlands', arabicName: 'الهولندية', englishName: 'Dutch', region: 'europe', dir: 'ltr', shortBadge: 'NL' },
  { code: 'pl', nativeName: 'Polski', arabicName: 'البولندية', englishName: 'Polish', region: 'europe', dir: 'ltr', shortBadge: 'PL' },
  { code: 'uk', nativeName: 'Українська', arabicName: 'الأوكرانية', englishName: 'Ukrainian', region: 'europe', dir: 'ltr', shortBadge: 'UK' },
  { code: 'el', nativeName: 'Ελληνικά', arabicName: 'اليونانية', englishName: 'Greek', region: 'europe', dir: 'ltr', shortBadge: 'EL' },
  { code: 'sv', nativeName: 'Svenska', arabicName: 'السويدية', englishName: 'Swedish', region: 'europe', dir: 'ltr', shortBadge: 'SV' },
  { code: 'no', nativeName: 'Norsk', arabicName: 'النرويجية', englishName: 'Norwegian', region: 'europe', dir: 'ltr', shortBadge: 'NO' },
  { code: 'da', nativeName: 'Dansk', arabicName: 'الدنماركية', englishName: 'Danish', region: 'europe', dir: 'ltr', shortBadge: 'DA' },
  { code: 'fi', nativeName: 'Suomi', arabicName: 'الفنلندية', englishName: 'Finnish', region: 'europe', dir: 'ltr', shortBadge: 'FI' },
  { code: 'cs', nativeName: 'Čeština', arabicName: 'التشيكية', englishName: 'Czech', region: 'europe', dir: 'ltr', shortBadge: 'CS' },
  { code: 'ro', nativeName: 'Română', arabicName: 'الرومانية', englishName: 'Romanian', region: 'europe', dir: 'ltr', shortBadge: 'RO' },
  { code: 'hu', nativeName: 'Magyar', arabicName: 'المجرية', englishName: 'Hungarian', region: 'europe', dir: 'ltr', shortBadge: 'HU' },
  { code: 'bg', nativeName: 'Български', arabicName: 'البلغارية', englishName: 'Bulgarian', region: 'europe', dir: 'ltr', shortBadge: 'BG' },
  { code: 'sr', nativeName: 'Српски', arabicName: 'الصربية', englishName: 'Serbian', region: 'europe', dir: 'ltr', shortBadge: 'SR' },
  { code: 'hr', nativeName: 'Hrvatski', arabicName: 'الكرواتية', englishName: 'Croatian', region: 'europe', dir: 'ltr', shortBadge: 'HR' },
  { code: 'sk', nativeName: 'Slovenčina', arabicName: 'السلوفاكية', englishName: 'Slovak', region: 'europe', dir: 'ltr', shortBadge: 'SK' },
  { code: 'ca', nativeName: 'Català', arabicName: 'الكتالونية', englishName: 'Catalan', region: 'europe', dir: 'ltr', shortBadge: 'CA' },
  { code: 'ga', nativeName: 'Gaeilge', arabicName: 'الأيرلندية', englishName: 'Irish', region: 'europe', dir: 'ltr', shortBadge: 'GA' },

  // Asia & Pacific
  { code: 'zh-TW', nativeName: '中文 (繁體)', arabicName: 'الصينية (التقليدية)', englishName: 'Chinese (Traditional)', region: 'asia_pacific', dir: 'ltr', shortBadge: 'ZH-TW' },
  { code: 'hi', nativeName: 'हिन्दी', arabicName: 'الهندية', englishName: 'Hindi', region: 'asia_pacific', dir: 'ltr', shortBadge: 'HI' },
  { code: 'bn', nativeName: 'বাংলা', arabicName: 'البنغالية', englishName: 'Bengali', region: 'asia_pacific', dir: 'ltr', shortBadge: 'BN' },
  { code: 'id', nativeName: 'Bahasa Indonesia', arabicName: 'الإندونيسية', englishName: 'Indonesian', region: 'asia_pacific', dir: 'ltr', shortBadge: 'ID' },
  { code: 'ms', nativeName: 'Bahasa Melayu', arabicName: 'الماليزية', englishName: 'Malay', region: 'asia_pacific', dir: 'ltr', shortBadge: 'MS' },
  { code: 'th', nativeName: 'ไทย', arabicName: 'التايلاندية', englishName: 'Thai', region: 'asia_pacific', dir: 'ltr', shortBadge: 'TH' },
  { code: 'vi', nativeName: 'Tiếng Việt', arabicName: 'الفيتنامية', englishName: 'Vietnamese', region: 'asia_pacific', dir: 'ltr', shortBadge: 'VI' },
  { code: 'tl', nativeName: 'Filipino', arabicName: 'الفلبينية', englishName: 'Filipino', region: 'asia_pacific', dir: 'ltr', shortBadge: 'TL' },
  { code: 'ta', nativeName: 'தமிழ்', arabicName: 'التاميلية', englishName: 'Tamil', region: 'asia_pacific', dir: 'ltr', shortBadge: 'TA' },
  { code: 'te', nativeName: 'తెలుగు', arabicName: 'التيلوغو', englishName: 'Telugu', region: 'asia_pacific', dir: 'ltr', shortBadge: 'TE' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', arabicName: 'البنجابية', englishName: 'Punjabi', region: 'asia_pacific', dir: 'ltr', shortBadge: 'PA' },
  { code: 'mr', nativeName: 'मराठी', arabicName: 'الماراثية', englishName: 'Marathi', region: 'asia_pacific', dir: 'ltr', shortBadge: 'MR' },
  { code: 'gu', nativeName: 'ગુજરાતી', arabicName: 'الغوجاراتية', englishName: 'Gujarati', region: 'asia_pacific', dir: 'ltr', shortBadge: 'GU' },

  // Americas (regional variants & local)
  { code: 'en-GB', nativeName: 'English (UK)', arabicName: 'الإنجليزية (البريطانية)', englishName: 'English (UK)', region: 'europe', dir: 'ltr', shortBadge: 'EN-GB' },
  { code: 'es-MX', nativeName: 'Español (LatAm)', arabicName: 'الإسبانية (أمريكا اللاتينية)', englishName: 'Spanish (LatAm)', region: 'americas', dir: 'ltr', shortBadge: 'ES-LA' },
  { code: 'pt-BR', nativeName: 'Português (Brasil)', arabicName: 'البرتغالية (البرازيل)', englishName: 'Portuguese (Brazil)', region: 'americas', dir: 'ltr', shortBadge: 'PT-BR' },
];

const RTL_LANGUAGE_CODES = new Set(['ar', 'fa', 'ur', 'he', 'ku', 'ps']);

export function getLanguageMeta(code?: string | null): WorldLanguage {
  const normalized = (code || 'ar').trim();
  const exact = WORLD_LANGUAGES.find(
    (item) => item.code.toLowerCase() === normalized.toLowerCase()
  );
  if (exact) return exact;
  const base = normalized.split('-')[0].toLowerCase();
  const baseMatch = WORLD_LANGUAGES.find((item) => item.code.toLowerCase() === base);
  return baseMatch || WORLD_LANGUAGES[0];
}

export function isRtlLanguage(code?: string | null): boolean {
  const meta = getLanguageMeta(code);
  const base = meta.code.split('-')[0].toLowerCase();
  return meta.dir === 'rtl' || RTL_LANGUAGE_CODES.has(base);
}

export function isSupportedLanguageCode(code?: string | null): boolean {
  if (!code || typeof code !== 'string') return false;
  const normalized = code.trim().toLowerCase();
  return WORLD_LANGUAGES.some((item) => item.code.toLowerCase() === normalized);
}

export function getLocalizedLanguageName(meta: WorldLanguage, uiLang: string): string {
  if (uiLang === 'ar') return meta.arabicName;
  if (uiLang.startsWith('en')) return meta.englishName;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const displayNames = new Intl.DisplayNames([uiLang], { type: 'language' });
      const localized = displayNames.of(meta.code);
      if (localized && localized.toLowerCase() !== meta.code.toLowerCase()) {
        return localized;
      }
    }
  } catch {
    // Fallback gracefully on older runtimes
  }
  return meta.englishName;
}
