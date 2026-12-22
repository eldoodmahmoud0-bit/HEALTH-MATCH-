import { useEffect, useState } from 'react';

interface LogoProps {
  className?: string;
  srcOverride?: string;
  altOverride?: string;
}

export const HEALTH_MATCH_DEFAULT_LOGO_URL =
  '/assets/aistudio/Gemini_Generated_Image_7rsi6t7rsi6t7rsi_fd7caffa.jpg';

export const HEALTH_MATCH_LOGO_URL = HEALTH_MATCH_DEFAULT_LOGO_URL;

export const DEFAULT_BRAND_NAME = 'HEALTH MATCH';
export const DEFAULT_SLOGAN_AR = 'صحتك أمانتنا — مطابقة ذكية للحساسية والعروض';
export const DEFAULT_SLOGAN_EN =
  'Your health is our priority — smart allergy matching & safe offers';

type LogoListener = (url: string) => void;
const BRAND_LOGO_CACHE_KEY = 'health_match_brand_logo_url_v1';

let activeLogoUrl = (() => {
  try {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(BRAND_LOGO_CACHE_KEY);
      if (saved && saved.trim()) return saved.trim();
    }
  } catch {
    // Ignore storage errors
  }
  return HEALTH_MATCH_DEFAULT_LOGO_URL;
})();

const listeners = new Set<LogoListener>();

export function setActiveBrandLogoUrl(url?: string | null): void {
  const next = typeof url === 'string' && url.trim() ? url.trim() : HEALTH_MATCH_DEFAULT_LOGO_URL;
  activeLogoUrl = next;
  try {
    if (typeof window !== 'undefined') {
      if (next === HEALTH_MATCH_DEFAULT_LOGO_URL) {
        localStorage.removeItem(BRAND_LOGO_CACHE_KEY);
      } else {
        localStorage.setItem(BRAND_LOGO_CACHE_KEY, next);
      }
    }
  } catch {
    // Ignore storage errors
  }
  listeners.forEach((fn) => fn(next));
}

export function getActiveBrandLogoUrl(): string {
  return activeLogoUrl;
}

export function HealthMatchLogo({
  className = 'w-10 h-10',
  srcOverride,
  altOverride,
}: LogoProps) {
  const [globalUrl, setGlobalUrl] = useState<string>(activeLogoUrl);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const listener: LogoListener = (url) => {
      setLoadFailed(false);
      setGlobalUrl(url);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const targetUrl =
    srcOverride && srcOverride.trim() ? srcOverride.trim() : globalUrl;

  useEffect(() => {
    setLoadFailed(false);
  }, [targetUrl]);

  const effectiveUrl = loadFailed ? HEALTH_MATCH_DEFAULT_LOGO_URL : targetUrl;
  const isDefaultLogo = effectiveUrl === HEALTH_MATCH_DEFAULT_LOGO_URL;

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full overflow-hidden bg-white border border-sky-200/80 dark:border-slate-600/80 shadow-xs shrink-0 ${className}`}
    >
      <img
        src={effectiveUrl}
        alt={altOverride || 'HEALTH MATCH Logo'}
        onError={() => setLoadFailed(true)}
        className={
          isDefaultLogo
            ? 'h-full w-full object-cover object-[50%_46%] scale-[1.78]'
            : 'h-full w-full object-contain p-0.5'
        }
      />
    </span>
  );
}
