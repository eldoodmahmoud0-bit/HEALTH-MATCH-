import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_SEASONAL_OFFERS,
  SEASONAL_CATEGORY_LABELS,
} from '../data/seasonalOffers';
import type {
  AllergyKey,
  AppMaintenanceSettings,
  BackgroundMusicTrack,
  SeasonalOffer,
  SeasonalOfferType,
} from '../types/healthMatch';

let cachedClient: SupabaseClient | null = null;

const VALID_ALLERGY_SET = new Set<AllergyKey>([
  'lactose',
  'gluten',
  'nuts',
  'seafood',
  'soy',
  'eggs',
  'skin_allergies',
]);

// لا يتم إعادة تعبئة أي مقاطع افتراضية تلقائياً عند الحذف — قاعدة بيانات Supabase هي مصدر الحقيقة الوحيد
export const DEFAULT_BACKGROUND_MUSIC_TRACKS: BackgroundMusicTrack[] = [];

function sanitizeSupabaseUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return cleaned;
  } catch {
    return null;
  }
}

export function normalizeBackgroundMusicTracks(raw: unknown): BackgroundMusicTrack[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `track-${idx + 1}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 120)
          : `مقطع موسيقي ${idx + 1}`,
      url: typeof item.url === 'string' ? item.url.trim() : '',
    }))
    .filter((item) => item.url.length > 0);
}

export function normalizeSeasonalOfferRow(
  row: Record<string, unknown>,
  fallbackSeason: SeasonalOfferType = 'ramadan'
): SeasonalOffer | null {
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  if (!title) return null;

  const seasonType: SeasonalOfferType =
    row.season_type === 'new_year' || row.season_type === 'ramadan'
      ? row.season_type
      : fallbackSeason;

  const originalPrice = Math.max(1, Number(row.original_price) || 100);
  const discountedPrice = Math.max(
    1,
    Math.min(originalPrice, Number(row.discounted_price) || originalPrice)
  );
  const computedDiscount = Math.max(
    0,
    Math.min(95, Math.round(((originalPrice - discountedPrice) / originalPrice) * 100))
  );
  const discountPercent =
    typeof row.discount_percent === 'number' && Number.isFinite(row.discount_percent)
      ? Math.max(0, Math.min(95, Math.round(row.discount_percent)))
      : computedDiscount;

  const category =
    typeof row.category === 'string' && row.category.trim()
      ? row.category.trim()
      : seasonType === 'ramadan'
        ? 'dates'
        : 'chocolates_sweets';

  const allergens = Array.isArray(row.allergens)
    ? row.allergens.filter(
        (item): item is AllergyKey =>
          typeof item === 'string' && VALID_ALLERGY_SET.has(item as AllergyKey)
      )
    : [];

  const availableBranches = Array.isArray(row.available_branches)
    ? row.available_branches
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim())
    : ['جميع الفروع الـ 24'];

  const bundleItems = Array.isArray(row.bundle_items)
    ? row.bundle_items
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim())
    : undefined;

  return {
    id:
      typeof row.id === 'string' && row.id.trim()
        ? row.id.trim()
        : `offer-${Math.random().toString(36).slice(2, 10)}`,
    season_type: seasonType,
    title,
    description:
      typeof row.description === 'string' && row.description.trim()
        ? row.description.trim()
        : '',
    category,
    category_label:
      typeof row.category_label === 'string' && row.category_label.trim()
        ? row.category_label.trim()
        : SEASONAL_CATEGORY_LABELS[category] || 'عروض موسمية',
    original_price: originalPrice,
    discounted_price: discountedPrice,
    discount_percent: discountPercent,
    allergens,
    sugar_free: typeof row.sugar_free === 'boolean' ? row.sugar_free : false,
    diabetic_friendly:
      typeof row.diabetic_friendly === 'boolean' ? row.diabetic_friendly : Boolean(row.sugar_free),
    available_branches: availableBranches.length > 0 ? availableBranches : ['جميع الفروع الـ 24'],
    image_url:
      typeof row.image_url === 'string' && row.image_url.trim()
        ? row.image_url.trim()
        : seasonType === 'ramadan'
          ? '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg'
          : '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: Boolean(row.is_bundle),
    bundle_items: bundleItems,
    unit: typeof row.unit === 'string' && row.unit.trim() ? row.unit.trim() : undefined,
    active: row.active !== false,
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  };
}

export function getPublicSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const url = sanitizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
  const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const anonKey =
    typeof rawAnonKey === 'string'
      ? rawAnonKey.trim().replace(/^["']|["']$/g, '').trim()
      : '';

  if (!url || !anonKey) {
    return null;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return cachedClient;
  } catch {
    return null;
  }
}

/**
 * قراءة إعدادات التطبيق وموسيقى الخلفية وتفعيل المواسم مباشرة من جدول app_settings (id = 1) في Supabase
 * مع الرجوع لخادم التطبيق أو القيم الافتراضية الآمنة في حال عدم التوفر.
 */
export async function fetchAppSettingsFromSupabase(): Promise<Partial<AppMaintenanceSettings> | null> {
  const client = getPublicSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('app_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as Record<string, unknown>;
    return {
      id: 1,
      is_maintenance: typeof row.is_maintenance === 'boolean' ? row.is_maintenance : false,
      maintenance_message:
        typeof row.maintenance_message === 'string' ? row.maintenance_message : undefined,
      default_language:
        typeof row.default_language === 'string' ? row.default_language : undefined,
      bg_music_enabled:
        typeof row.bg_music_enabled === 'boolean' ? row.bg_music_enabled : undefined,
      bg_music_volume:
        typeof row.bg_music_volume === 'number' ? row.bg_music_volume : undefined,
      bg_music_active_id:
        typeof row.bg_music_active_id === 'string' ? row.bg_music_active_id : undefined,
      bg_music_tracks: Array.isArray(row.bg_music_tracks)
        ? normalizeBackgroundMusicTracks(row.bg_music_tracks)
        : undefined,
      ramadan_section_enabled:
        typeof row.ramadan_section_enabled === 'boolean' ? row.ramadan_section_enabled : undefined,
      new_year_section_enabled:
        typeof row.new_year_section_enabled === 'boolean' ? row.new_year_section_enabled : undefined,
      welcome_audio_url:
        typeof row.welcome_audio_url === 'string' && row.welcome_audio_url.trim()
          ? row.welcome_audio_url.trim()
          : undefined,
      logo_url:
        typeof row.logo_url === 'string' && row.logo_url.trim()
          ? row.logo_url.trim()
          : undefined,
      brand_name:
        typeof row.brand_name === 'string' && row.brand_name.trim()
          ? row.brand_name.trim()
          : undefined,
      app_slogan_ar:
        typeof row.app_slogan_ar === 'string' && row.app_slogan_ar.trim()
          ? row.app_slogan_ar.trim()
          : undefined,
      app_slogan_en:
        typeof row.app_slogan_en === 'string' && row.app_slogan_en.trim()
          ? row.app_slogan_en.trim()
          : undefined,
      storageSource: 'supabase',
      supabaseConfigured: true,
    };
  } catch {
    return null;
  }
}

export function subscribeToAppSettingsRealtime(
  onUpdate: (settings: Partial<AppMaintenanceSettings>) => void
): () => void {
  const client = getPublicSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel('health-match-app-settings-1')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          const row = (payload.new || {}) as Record<string, unknown>;
          if (
            typeof row.is_maintenance === 'boolean' ||
            typeof row.maintenance_message === 'string' ||
            typeof row.bg_music_enabled === 'boolean' ||
            typeof row.bg_music_volume === 'number' ||
            typeof row.bg_music_active_id === 'string' ||
            Array.isArray(row.bg_music_tracks) ||
            typeof row.ramadan_section_enabled === 'boolean' ||
            typeof row.new_year_section_enabled === 'boolean' ||
            typeof row.welcome_audio_url === 'string' ||
            typeof row.logo_url === 'string' ||
            typeof row.brand_name === 'string' ||
            typeof row.app_slogan_ar === 'string' ||
            typeof row.app_slogan_en === 'string'
          ) {
            onUpdate({
              id: 1,
              is_maintenance:
                typeof row.is_maintenance === 'boolean' ? row.is_maintenance : undefined,
              maintenance_message:
                typeof row.maintenance_message === 'string'
                  ? row.maintenance_message
                  : undefined,
              default_language:
                typeof row.default_language === 'string' ? row.default_language : undefined,
              bg_music_enabled:
                typeof row.bg_music_enabled === 'boolean' ? row.bg_music_enabled : undefined,
              bg_music_volume:
                typeof row.bg_music_volume === 'number' ? row.bg_music_volume : undefined,
              bg_music_active_id:
                typeof row.bg_music_active_id === 'string' ? row.bg_music_active_id : undefined,
              bg_music_tracks: Array.isArray(row.bg_music_tracks)
                ? normalizeBackgroundMusicTracks(row.bg_music_tracks)
                : undefined,
              ramadan_section_enabled:
                typeof row.ramadan_section_enabled === 'boolean'
                  ? row.ramadan_section_enabled
                  : undefined,
              new_year_section_enabled:
                typeof row.new_year_section_enabled === 'boolean'
                  ? row.new_year_section_enabled
                  : undefined,
              welcome_audio_url:
                typeof row.welcome_audio_url === 'string' && row.welcome_audio_url.trim()
                  ? row.welcome_audio_url.trim()
                  : undefined,
              logo_url:
                typeof row.logo_url === 'string' && row.logo_url.trim()
                  ? row.logo_url.trim()
                  : undefined,
              brand_name:
                typeof row.brand_name === 'string' && row.brand_name.trim()
                  ? row.brand_name.trim()
                  : undefined,
              app_slogan_ar:
                typeof row.app_slogan_ar === 'string' && row.app_slogan_ar.trim()
                  ? row.app_slogan_ar.trim()
                  : undefined,
              app_slogan_en:
                typeof row.app_slogan_en === 'string' && row.app_slogan_en.trim()
                  ? row.app_slogan_en.trim()
                  : undefined,
              storageSource: 'supabase',
              supabaseConfigured: true,
            });
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => {};
  }
}

/**
 * قراءة العروض الموسمية (رمضان + رأس السنة والكريسماس) من جدول seasonal_offers
 * مع التوافق مع ramadan_offers والبيانات الافتراضية الآمنة عند عدم الاتصال.
 */
export async function fetchSeasonalOffersFromSupabase(
  seasonType?: SeasonalOfferType
): Promise<SeasonalOffer[] | null> {
  const client = getPublicSupabaseClient();
  if (!client) return null;

  try {
    let query = client
      .from('seasonal_offers')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: false });

    if (seasonType) {
      query = query.eq('season_type', seasonType);
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data) && data.length > 0) {
      const normalized = data
        .map((row) => normalizeSeasonalOfferRow(row as Record<string, unknown>, seasonType || 'ramadan'))
        .filter((item): item is SeasonalOffer => Boolean(item));
      if (normalized.length > 0) return normalized;
    }

    if (!seasonType || seasonType === 'ramadan') {
      const { data: ramData, error: ramErr } = await client
        .from('ramadan_offers')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false });
      if (!ramErr && Array.isArray(ramData) && ramData.length > 0) {
        const normalizedRamadan = ramData
          .map((row) => normalizeSeasonalOfferRow(row as Record<string, unknown>, 'ramadan'))
          .filter((item): item is SeasonalOffer => Boolean(item));
        if (normalizedRamadan.length > 0) {
          return seasonType
            ? normalizedRamadan
            : [
                ...normalizedRamadan,
                ...DEFAULT_SEASONAL_OFFERS.filter((o) => o.season_type === 'new_year'),
              ];
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function subscribeToSeasonalOffersRealtime(onUpdate: () => void): () => void {
  const client = getPublicSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel('health-match-seasonal-offers')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'seasonal_offers' },
        () => {
          onUpdate();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ramadan_offers' },
        () => {
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => {};
  }
}

