import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type webpushTypes from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof webpushTypes;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveListenPort(): number {
  const portFlagIndex = process.argv.findIndex(
    (arg) => arg === '--port' || arg.startsWith('--port=')
  );
  if (portFlagIndex !== -1) {
    const arg = process.argv[portFlagIndex];
    const raw = arg.includes('=') ? arg.split('=')[1] : process.argv[portFlagIndex + 1];
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (Number.isFinite(envPort) && envPort > 0 && (!nginxPort || envPort !== nginxPort)) {
    return envPort;
  }
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
  if (Number.isFinite(defaultAppPort) && defaultAppPort > 0) {
    return defaultAppPort;
  }
  return 3000;
}

const app = express();
const isDev = process.argv.includes('--dev');
const PORT = resolveListenPort();

app.use(express.json({ limit: '15mb' }));

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown): { status: number; error: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      error: 'مفتاح الذكاء الاصطناعي غير صالح أو غير مفعّل في الإعدادات.',
    };
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      error: 'تم الوصول للحد المؤقت لطلبات الذكاء الاصطناعي. يرجى المحاولة بعد لحظات.',
    };
  }
  if (message.includes('503') || message.includes('UNAVAILABLE')) {
    return {
      status: 503,
      error: 'خدمة الذكاء الاصطناعي مزدحمة مؤقتاً. يرجى المحاولة مرة أخرى.',
    };
  }
  return {
    status: 500,
    error: 'تعذر إتمام التحليل حالياً. يرجى المحاولة مرة أخرى.',
  };
}

app.get('/api/config', (_req, res) => {
  const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  res.json({ mapsApiKey });
});

// ---- Admin Auth, Company Promotions, Push Notifications & Ad Voiceover Store ----
const DATA_DIR = path.resolve(__dirname, '.data');
const PROMOTIONS_FILE = path.resolve(DATA_DIR, 'promotions.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const VAPID_FILE = path.resolve(DATA_DIR, 'vapid.json');
const PUSH_SUBS_FILE = path.resolve(DATA_DIR, 'push-subscriptions.json');
const NOTIFICATIONS_FILE = path.resolve(DATA_DIR, 'notifications.json');
const REGISTRATIONS_FILE = path.resolve(DATA_DIR, 'registrations.json');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const SCAN_HISTORY_FILE = path.resolve(DATA_DIR, 'scan-history.json');
const ACTIVITY_LOGS_FILE = path.resolve(DATA_DIR, 'activity-logs.json');
const APP_SETTINGS_FILE = path.resolve(DATA_DIR, 'app-settings.json');
const SEASONAL_OFFERS_FILE = path.resolve(DATA_DIR, 'seasonal-offers.json');
const VIDEO_ADS_FILE = path.resolve(DATA_DIR, 'video-ads.json');
const BG_MUSIC_DIR = path.resolve(DATA_DIR, 'bg-music');
const AD_VIDEOS_DIR = path.resolve(DATA_DIR, 'ad-videos');
const BRAND_LOGO_DIR = path.resolve(DATA_DIR, 'brand-logos');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DEFAULT_MAINTENANCE_MESSAGE =
  'جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من التحديث';

interface StoredMusicTrack {
  id: string;
  title: string;
  url: string;
}

// لا يتم إعادة تعبئة أي مقاطع افتراضية تلقائياً عند الحذف — قاعدة بيانات Supabase هي مصدر الحقيقة الوحيد
const DEFAULT_BG_MUSIC_TRACKS: StoredMusicTrack[] = [];

interface StoredAppSettings {
  id: number;
  is_maintenance: boolean;
  maintenance_message: string;
  default_language: string;
  bg_music_enabled: boolean;
  bg_music_volume: number;
  bg_music_active_id: string;
  bg_music_tracks: StoredMusicTrack[];
  ramadan_section_enabled: boolean;
  new_year_section_enabled: boolean;
  logo_url?: string;
  brand_name?: string;
  app_slogan_ar?: string;
  app_slogan_en?: string;
  updatedAt?: string;
}

function isSafeBrandLogoUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/api/media/logo/')) {
    return trimmed.includes('..') ? undefined : trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed.slice(0, 500);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function sanitizeBrandingText(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().slice(0, maxLen);
  return cleaned || undefined;
}

function sanitizeServerSupabaseUrl(raw: unknown): string | null {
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

let cachedServerSupabase: SupabaseClient | null | undefined;
function getServerSupabaseClient(): SupabaseClient | null {
  if (cachedServerSupabase !== undefined) return cachedServerSupabase;
  const url = sanitizeServerSupabaseUrl(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  );
  const rawKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';
  const key = rawKey.trim().replace(/^["']|["']$/g, '').trim();

  if (!url || !key) {
    cachedServerSupabase = null;
    return null;
  }

  try {
    cachedServerSupabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return cachedServerSupabase;
  } catch {
    cachedServerSupabase = null;
    return null;
  }
}

function normalizeDefaultLanguage(raw: unknown, fallback = 'ar'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 16);
  return /^[a-zA-Z]{2,3}(-[a-zA-Z]{2,4})?$/.test(cleaned) ? cleaned : fallback;
}

function normalizeMusicVolume(raw: unknown, fallback = 55): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function isSafeMusicTrackUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/audio/') || trimmed.startsWith('/api/media/music/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeMusicTracks(raw: unknown): StoredMusicTrack[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
          : `music_${idx + 1}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 120)
          : `مقطع موسيقي ${idx + 1}`,
      url: typeof item.url === 'string' ? item.url.trim().slice(0, 500) : '',
    }))
    .filter((item) => isSafeMusicTrackUrl(item.url))
    .slice(0, 30);
}

function readLocalAppSettings(): StoredAppSettings {
  ensureDataDir();
  assertInsideDataDir(APP_SETTINGS_FILE);
  if (!fs.existsSync(APP_SETTINGS_FILE)) {
    return {
      id: 1,
      is_maintenance: false,
      maintenance_message: DEFAULT_MAINTENANCE_MESSAGE,
      default_language: 'ar',
      bg_music_enabled: true,
      bg_music_volume: 55,
      bg_music_active_id: '',
      bg_music_tracks: [],
      ramadan_section_enabled: false,
      new_year_section_enabled: true,
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(APP_SETTINGS_FILE, 'utf-8')) as Partial<StoredAppSettings>;
    const tracks = Array.isArray(parsed.bg_music_tracks)
      ? normalizeMusicTracks(parsed.bg_music_tracks)
      : [];
    const activeId =
      tracks.length === 0
        ? ''
        : typeof parsed.bg_music_active_id === 'string' &&
            tracks.some((t) => t.id === parsed.bg_music_active_id)
          ? parsed.bg_music_active_id
          : tracks[0].id;
    return {
      id: 1,
      is_maintenance: Boolean(parsed.is_maintenance),
      maintenance_message:
        typeof parsed.maintenance_message === 'string' && parsed.maintenance_message.trim()
          ? parsed.maintenance_message.trim()
          : DEFAULT_MAINTENANCE_MESSAGE,
      default_language: normalizeDefaultLanguage(parsed.default_language, 'ar'),
      bg_music_enabled:
        typeof parsed.bg_music_enabled === 'boolean' ? parsed.bg_music_enabled : true,
      bg_music_volume: normalizeMusicVolume(parsed.bg_music_volume, 55),
      bg_music_active_id: activeId,
      bg_music_tracks: tracks,
      ramadan_section_enabled:
        typeof parsed.ramadan_section_enabled === 'boolean' ? parsed.ramadan_section_enabled : false,
      new_year_section_enabled:
        typeof parsed.new_year_section_enabled === 'boolean' ? parsed.new_year_section_enabled : true,
      logo_url: isSafeBrandLogoUrl(parsed.logo_url),
      brand_name: sanitizeBrandingText(parsed.brand_name, 60),
      app_slogan_ar: sanitizeBrandingText(parsed.app_slogan_ar, 180),
      app_slogan_en: sanitizeBrandingText(parsed.app_slogan_en, 180),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return {
      id: 1,
      is_maintenance: false,
      maintenance_message: DEFAULT_MAINTENANCE_MESSAGE,
      default_language: 'ar',
      bg_music_enabled: true,
      bg_music_volume: 55,
      bg_music_active_id: '',
      bg_music_tracks: [],
      ramadan_section_enabled: false,
      new_year_section_enabled: true,
    };
  }
}

function writeLocalAppSettings(settings: StoredAppSettings) {
  ensureDataDir();
  assertInsideDataDir(APP_SETTINGS_FILE);
  fs.writeFileSync(APP_SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
}

function broadcastAppSettingsUpdate(payload: StoredAppSettings & { storageSource: 'supabase' | 'local'; supabaseConfigured: boolean }) {
  const ssePayload = `event: app_settings_updated\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
    } catch {
      sseClients.delete(client);
    }
  }
}

interface StoredActivityLog {
  id: string;
  action_type: string;
  profile_name: string;
  product_name?: string;
  alert_level?: string;
  details?: string;
  created_at: string;
}

function appendLocalActivityLog(entry: StoredActivityLog) {
  try {
    ensureDataDir();
    assertInsideDataDir(ACTIVITY_LOGS_FILE);
    let current: StoredActivityLog[] = [];
    if (fs.existsSync(ACTIVITY_LOGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ACTIVITY_LOGS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        current = parsed as StoredActivityLog[];
      }
    }
    const next = [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, 500);
    fs.writeFileSync(ACTIVITY_LOGS_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // Non-blocking local activity buffer
  }
}

async function logActivityToSupabase(params: {
  actionType: string;
  profileName?: string;
  productName?: string;
  alertLevel?: string;
  details?: string;
  createdAt?: string;
}): Promise<{ synced: boolean }> {
  const createdAt = params.createdAt || new Date().toISOString();
  const entry: StoredActivityLog = {
    id: `act-${crypto.randomUUID().slice(0, 12)}`,
    action_type: params.actionType.slice(0, 60),
    profile_name: (params.profileName || 'Guest').slice(0, 120),
    product_name: params.productName ? params.productName.slice(0, 160) : undefined,
    alert_level: params.alertLevel ? params.alertLevel.slice(0, 20) : undefined,
    details: params.details ? params.details.slice(0, 400) : undefined,
    created_at: createdAt,
  };
  appendLocalActivityLog(entry);

  const supabase = getServerSupabaseClient();
  if (!supabase) return { synced: false };

  try {
    const detailsText = [
      entry.product_name ? `المنتج: ${entry.product_name}` : '',
      entry.alert_level ? `الحالة: ${entry.alert_level}` : '',
      entry.details || '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 400);

    const { error } = await supabase.from('activity_logs').insert({
      action_type: entry.action_type,
      profile_name: entry.profile_name,
      product_name: entry.product_name || null,
      alert_level: entry.alert_level || null,
      details: detailsText || null,
    });

    if (!error) return { synced: true };

    // Fallback insert with minimal columns if custom activity_logs table only defines action_type + details
    const { error: minimalError } = await supabase.from('activity_logs').insert({
      action_type: entry.action_type,
      details: `${entry.profile_name}${detailsText ? ` — ${detailsText}` : ''}`,
    });
    return { synced: !minimalError };
  } catch {
    return { synced: false };
  }
}

async function upsertRegistrationToSupabase(record: StoredRegistration): Promise<void> {
  const supabase = getServerSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.from('registrations').upsert(
      {
        id: record.id,
        name: record.name,
        phone: record.phone || null,
        emergency_phone: record.emergencyPhone || null,
        age: record.age,
        gender: record.gender,
        relation: record.relation,
        governorate: record.governorate || null,
        preferred_branch: record.preferredBranch || null,
        allergies: record.allergies,
        emergency_note: record.emergencyNote || null,
        loyalty_id: record.loyaltyId || null,
        medical_id: record.medicalId || null,
        points: record.points,
        registered_at: record.registeredAt,
        updated_at: record.updatedAt,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-blocking: local .data/registrations.json remains authoritative fallback
  }
}

const VALID_ALLERGY_KEYS = new Set([
  'lactose',
  'gluten',
  'nuts',
  'seafood',
  'soy',
  'eggs',
  'skin_allergies',
]);

const VALID_TARGET_TABS = new Set(['home', 'scanner', 'branches', 'wellness']);

interface StoredPromotion {
  id: string;
  sponsorLabel: string;
  seasonLabel: string;
  headline: string;
  subtext: string;
  promoCode: string;
  discountPercent?: number;
  voiceScript?: string;
  ctaLabel: string;
  brandId: string;
  targetTab: 'home' | 'scanner' | 'branches' | 'wellness';
  safeForAllergies: string[];
  videoUrl?: string;
  image: string;
  alt: string;
  active: boolean;
  createdAt: string;
}

interface StoredPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

interface StoredOfferNotification {
  id: string;
  promotionId: string;
  title: string;
  body: string;
  discountPercent: number;
  promoCode: string;
  brandId: string;
  image?: string;
  createdAt: string;
}

const DEFAULT_PROMOTIONS: StoredPromotion[] = [
  {
    id: 'ad-galaxy-chocolate',
    sponsorLabel: 'شركة جلاكسي للشوكولاتة · Galaxy Chocolate',
    seasonLabel: 'شوكولاتة سموث بالحليب ودارك كاكاو 70%',
    headline: 'تشكيلة شوكولاتة جلاكسي الناعمة والداكنة متوفرة الآن مع فحص فوري لمسببات الحساسية.',
    subtext:
      'استكشف جلاكسي سموث بالحليب وريتش فيلفيت الداكنة 70% كاكاو مع تنبيهات دقيقة لمحتوى الألبان والصويا قبل الإضافة للسلة.',
    promoCode: 'GALAXYHM',
    discountPercent: 0,
    voiceScript:
      'أهلاً بكم في هيلث ماتش! تشكيلة شوكولاتة جلاكسي سموث وريتش فيلفيت الداكنة متوفرة الآن. افحص الباركود لمعرفة مدى ملاءمتها لملف حساسيتك فوراً واطلب عبر 15260.',
    ctaLabel: 'تسوق منتجات جلاكسي',
    brandId: 'galaxy',
    targetTab: 'home',
    safeForAllergies: ['gluten', 'eggs', 'seafood'],
    image: '/src/assets/images/brand_ad_galaxy_chocolate_1796060127010.jpg',
    alt: 'ألواح شوكولاتة جلاكسي بالحليب والداكنة مع حبوب الكاكاو',
    active: true,
    createdAt: '2026-11-30T10:00:00.000Z',
  },
  {
    id: 'ad-almarai-labanita',
    sponsorLabel: 'شركة المراعي ولبنيتا · Almarai & Labanita',
    seasonLabel: 'ألبان طازجة وخيارات خالية من اللاكتوز',
    headline: 'منتجات المراعي ولبنيتا الطازجة وخط الحليب الخالي من اللاكتوز في فروع الإسكندرية.',
    subtext:
      'تشكيلة متكاملة من حليب المراعي الخالي من اللاكتوز، زبادي لبنيتا الطبيعي، والألبان المبردة تصلك خلال 30 دقيقة عبر 15260.',
    promoCode: 'DAIRYSAFE',
    discountPercent: 0,
    voiceScript:
      'من شركتي المراعي ولبنيتا في هيلث ماتش: ألبان طازجة وحليب خالٍ تماماً من اللاكتوز متوفر الآن في جميع فروع الإسكندرية والساحل الشمالي.',
    ctaLabel: 'استكشف المراعي ولبنيتا',
    brandId: 'almarai',
    targetTab: 'home',
    safeForAllergies: ['lactose', 'gluten', 'nuts', 'eggs', 'seafood'],
    image: '/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg',
    alt: 'عبوات حليب وزبادي المراعي ولبنيتا الطازجة والخالية من اللاكتوز',
    active: true,
    createdAt: '2026-11-30T09:00:00.000Z',
  },
  {
    id: 'ad-hawa-pasta',
    sponsorLabel: 'شركة مكرونة حواء · Hawa Pasta',
    seasonLabel: 'مكرونة الديورم وبدائل الذرة الخالية من الجلوتين',
    headline: 'مكرونة حواء المصرية الأصيلة وخط مكرونة الذرة الخالية من الجلوتين والبيض.',
    subtext:
      'اختر بين مكرونة حواء بالقمح الفاخر أو مكرونة الذرة الذهبية المخصصة لحساسية الجلوتين والسيلياك مع صوصات وادي فود الطبيعية.',
    promoCode: 'HAWAPASTA',
    discountPercent: 0,
    voiceScript:
      'مكرونة حواء في هيلث ماتش تقدم لكم التشكيلة الكاملة من المكرونة المصرية وبدائل الذرة الخالية من الجلوتين والبيض لكل أفراد العائلة.',
    ctaLabel: 'تسوق مكرونة حواء',
    brandId: 'hawa',
    targetTab: 'home',
    safeForAllergies: ['gluten', 'lactose', 'nuts', 'eggs', 'soy', 'seafood'],
    image: '/src/assets/images/brand_ad_hawa_pasta_1796060127844.jpg',
    alt: 'عبوات مكرونة حواء بيني وفوسيلي واسباجتي مع الطماطم وزيت الزيتون',
    active: true,
    createdAt: '2026-11-30T08:00:00.000Z',
  },
  {
    id: 'ad-lipton-tea',
    sponsorLabel: 'شركة شاي ليبتون · Lipton Tea',
    seasonLabel: 'شاي ليبتون الأصفر والأخضر بالنعناع',
    headline: 'شاي ليبتون الأصفر والشاي الأخضر النقي — مشروبات دافئة ومثلجة خالية من الحساسية.',
    subtext:
      'استمتع بنكهة شاي ليبتون الأصلية والنعناع الطبيعي الخالي تماماً من اللاكتوز والجلوتين والمكسرات والصويا.',
    promoCode: 'LIPTONTEA',
    discountPercent: 0,
    voiceScript:
      'شاي ليبتون الأصفر والشاي الأخضر بالنعناع متوفر الآن في هيلث ماتش، مشروب نقي وخالٍ تماماً من مسببات الحساسية الشائعة.',
    ctaLabel: 'تسوق شاي ليبتون',
    brandId: 'lipton',
    targetTab: 'home',
    safeForAllergies: ['lactose', 'gluten', 'nuts', 'seafood', 'soy', 'eggs'],
    image: '/src/assets/images/brand_ad_lipton_tea_1796060129051.jpg',
    alt: 'علب شاي ليبتون الأصفر والأخضر مع إبريق شاي زجاجي وشاي مثلج بالنعناع',
    active: true,
    createdAt: '2026-11-30T07:00:00.000Z',
  },
  {
    id: 'ad-juhayna-domty-beyti',
    sponsorLabel: 'جهينة · دومتي · بيتي (Juhayna, Domty & Beyti)',
    seasonLabel: 'شركات الأغذية والمشروبات المصرية المعتمدة',
    headline: 'مشروبات الشوفان من جهينة وعصائر بيتي الطبيعية وأجبان دومتي في مكان واحد.',
    subtext:
      'تشكيلة يومية طازجة من كبرى الشركات المصرية مع تصنيف دقيق حسب نوع الحساسية وتوصيل سريع من 7 فروع.',
    promoCode: 'EGYPTSAFE',
    discountPercent: 0,
    voiceScript:
      'تعاون جهينة ودومتي وبيتي في هيلث ماتش يوفر لك مشروبات الشوفان والعصائر الطبيعية والأجبان بتوصيل مباشر عبر 15260.',
    ctaLabel: 'تصفح الشركات المصرية',
    brandId: 'juhayna',
    targetTab: 'home',
    safeForAllergies: ['gluten', 'nuts', 'eggs', 'seafood'],
    image: '/src/assets/images/brand_ad_juhayna_domty_beyti_1796060129523.jpg',
    alt: 'منتجات جهينة شوفان وعصائر بيتي والمراعي وأجبان على طاولة مطبخ مشرقة',
    active: true,
    createdAt: '2026-11-30T06:00:00.000Z',
  },
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function assertInsideDataDir(filePath: string) {
  if (!filePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
}

function extractDiscountPercent(input: {
  discountPercent?: unknown;
  seasonLabel?: string;
  headline?: string;
  subtext?: string;
  promoCode?: string;
}): number {
  if (typeof input.discountPercent === 'number' && Number.isFinite(input.discountPercent)) {
    return Math.max(0, Math.min(95, Math.round(input.discountPercent)));
  }
  if (typeof input.discountPercent === 'string' && input.discountPercent.trim()) {
    const num = Number(input.discountPercent.trim());
    if (Number.isFinite(num)) {
      return Math.max(0, Math.min(95, Math.round(num)));
    }
  }
  const combined = `${input.seasonLabel || ''} ${input.headline || ''} ${input.subtext || ''}`;
  const percentMatch = combined.match(/(\d{1,2})\s*[%٪]/);
  if (percentMatch) {
    return Math.min(95, Number(percentMatch[1]));
  }
  const codeMatch = (input.promoCode || '').match(/(\d{2})$/);
  if (codeMatch) {
    return Math.min(95, Number(codeMatch[1]));
  }
  return 0;
}

function getOrInitVapidKeys(): { publicKey: string; privateKey: string } {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }
  ensureDataDir();
  assertInsideDataDir(VAPID_FILE);
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8')) as {
        publicKey?: string;
        privateKey?: string;
      };
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    } catch {
      // Regenerate below
    }
  }
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2), 'utf-8');
  return keys;
}

const vapidKeys = getOrInitVapidKeys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT?.trim() || 'mailto:alerts@healthmatch.eg',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

function readPushSubscriptions(): StoredPushSubscription[] {
  ensureDataDir();
  assertInsideDataDir(PUSH_SUBS_FILE);
  if (!fs.existsSync(PUSH_SUBS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(PUSH_SUBS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? (parsed as StoredPushSubscription[]) : [];
  } catch {
    return [];
  }
}

function writePushSubscriptions(subs: StoredPushSubscription[]) {
  ensureDataDir();
  assertInsideDataDir(PUSH_SUBS_FILE);
  fs.writeFileSync(PUSH_SUBS_FILE, JSON.stringify(subs, null, 2), 'utf-8');
}

function readNotificationsStore(): StoredOfferNotification[] {
  ensureDataDir();
  assertInsideDataDir(NOTIFICATIONS_FILE);
  if (!fs.existsSync(NOTIFICATIONS_FILE)) {
    const initial: StoredOfferNotification[] = [
      {
        id: 'notif-seed-brands',
        promotionId: 'ad-almarai-labanita',
        title: 'وصول تشكيلة المراعي ولبنيتا وجلاكسي ومكرونة حواء وليبتون',
        body: 'تمت إضافة منتجات المراعي ولبنيتا الخالية من اللاكتوز، ومكرونة حواء الذرة، وشاي ليبتون، وشوكولاتة جلاكسي للفحص الفوري.',
        discountPercent: 0,
        promoCode: 'DAIRYSAFE',
        brandId: 'almarai',
        image: '/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg',
        createdAt: '2026-11-30T10:00:00.000Z',
      },
    ];
    fs.writeFileSync(NOTIFICATIONS_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(NOTIFICATIONS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? (parsed as StoredOfferNotification[]) : [];
  } catch {
    return [];
  }
}

function writeNotificationsStore(items: StoredOfferNotification[]) {
  ensureDataDir();
  assertInsideDataDir(NOTIFICATIONS_FILE);
  fs.writeFileSync(NOTIFICATIONS_FILE, JSON.stringify(items.slice(0, 40), null, 2), 'utf-8');
}

const sseClients = new Set<express.Response>();

async function dispatchOfferPushNotification(promotion: StoredPromotion): Promise<{
  notification: StoredOfferNotification;
  sseDelivered: number;
  webPushSent: number;
  webPushTotal: number;
}> {
  const discount = extractDiscountPercent(promotion);
  const notification: StoredOfferNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    promotionId: promotion.id,
    title:
      discount > 0
        ? `عرض جديد من ${promotion.sponsorLabel} بخصم ${discount}%`
        : `إعلان جديد من ${promotion.sponsorLabel}`,
    body: `${promotion.headline} · كود العرض: ${promotion.promoCode}`,
    discountPercent: discount,
    promoCode: promotion.promoCode,
    brandId: promotion.brandId,
    image: promotion.image,
    createdAt: new Date().toISOString(),
  };

  const existing = readNotificationsStore();
  writeNotificationsStore([notification, ...existing]);

  const ssePayload = `event: offer_push\ndata: ${JSON.stringify(notification)}\n\n`;
  let sseDelivered = 0;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
      sseDelivered += 1;
    } catch {
      sseClients.delete(client);
    }
  }

  const subs = readPushSubscriptions();
  let webPushSent = 0;
  if (subs.length > 0) {
    const pushBody = JSON.stringify({
      ...notification,
      url: '/',
    });
    const staleEndpoints = new Set<string>();
    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              expirationTime: sub.expirationTime ?? null,
              keys: sub.keys,
            },
            pushBody
          );
          webPushSent += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleEndpoints.add(sub.endpoint);
          }
        }
      })
    );
    if (staleEndpoints.size > 0) {
      writePushSubscriptions(subs.filter((s) => !staleEndpoints.has(s.endpoint)));
    }
  }

  return {
    notification,
    sseDelivered,
    webPushSent,
    webPushTotal: subs.length,
  };
}

function readPromotionsStore(): StoredPromotion[] {
  ensureDataDir();
  assertInsideDataDir(PROMOTIONS_FILE);
  if (!fs.existsSync(PROMOTIONS_FILE)) {
    fs.writeFileSync(PROMOTIONS_FILE, JSON.stringify(DEFAULT_PROMOTIONS, null, 2), 'utf-8');
    return DEFAULT_PROMOTIONS;
  }
  try {
    const raw = fs.readFileSync(PROMOTIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPromotion[]) : DEFAULT_PROMOTIONS;
  } catch {
    return DEFAULT_PROMOTIONS;
  }
}

function writePromotionsStore(promotions: StoredPromotion[]) {
  ensureDataDir();
  assertInsideDataDir(PROMOTIONS_FILE);
  fs.writeFileSync(PROMOTIONS_FILE, JSON.stringify(promotions, null, 2), 'utf-8');
}

function sanitizeImageUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeAdVideoUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (
    (trimmed.startsWith('/api/media/videos/') || trimmed.startsWith('/assets/videos/')) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function broadcastPromotionsUpdate() {
  const ssePayload = `event: promotions_updated\ndata: ${JSON.stringify({ updatedAt: new Date().toISOString() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
    } catch {
      sseClients.delete(client);
    }
  }
}

interface OwnerAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  tier: 'executive' | 'lead';
}

const OWNER_ACCOUNTS: OwnerAccount[] = [
  {
    id: 'mgr-mahmoud',
    name: 'محمود محمد',
    email: 'mahmoud@healthmatch.eg',
    role: 'المدير التنفيذي',
    tier: 'executive',
  },
  {
    id: 'mgr-shereen',
    name: 'شيرين عمران',
    email: 'shereen@healthmatch.eg',
    role: 'المطور الرئيسي',
    tier: 'lead',
  },
  {
    id: 'mgr-seif',
    name: 'سيف محمد',
    email: 'seif@healthmatch.eg',
    role: 'مسؤول التحديثات والترخيص',
    tier: 'lead',
  },
  {
    id: 'mgr-mohamed',
    name: 'محمد مسعد',
    email: 'mohamed@healthmatch.eg',
    role: 'مطور الأنيميشن وتجربة المستخدم',
    tier: 'lead',
  },
  {
    id: 'mgr-mona',
    name: 'منى خالد',
    email: 'mona@healthmatch.eg',
    role: 'مدير قواعد البيانات',
    tier: 'lead',
  },
];

function resolveOwnerAccount(memberId?: string, email?: string): OwnerAccount {
  const cleanId = typeof memberId === 'string' ? memberId.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return (
    OWNER_ACCOUNTS.find((a) => cleanId && a.id === cleanId) ||
    OWNER_ACCOUNTS.find((a) => cleanEmail && a.email.toLowerCase() === cleanEmail) ||
    OWNER_ACCOUNTS[0]
  );
}

function signAdminToken(rememberDevice = false, member?: OwnerAccount): string {
  const ttlMs = rememberDevice ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const exp = Date.now() + ttlMs;
  const sessionData = {
    role: 'admin',
    exp,
    ...(member
      ? {
          memberId: member.id,
          memberName: member.name,
          memberEmail: member.email,
          memberRole: member.role,
        }
      : {}),
  };
  const payload = Buffer.from(JSON.stringify(sessionData)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function extractAdminSession(
  authHeader: string | undefined
): { valid: boolean; member?: OwnerAccount } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { valid: false };
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
      memberId?: string;
      memberName?: string;
      memberEmail?: string;
      memberRole?: string;
    };
    const valid =
      decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
    if (!valid) return { valid: false };
    const member =
      decoded.memberId || decoded.memberEmail
        ? resolveOwnerAccount(decoded.memberId, decoded.memberEmail)
        : undefined;
    return { valid: true, member };
  } catch {
    return { valid: false };
  }
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  return extractAdminSession(authHeader).valid;
}

function hasClaimedAuthFile(): boolean {
  return ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(ADMIN_AUTH_FILE);
}

function verifyPasscodeAgainstServer(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!hasClaimedAuthFile()) return false;
  try {
    const stored = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8')) as {
      salt?: string;
      hash?: string;
    };
    if (!stored.salt || !stored.hash) return false;
    const derived = crypto.scryptSync(passcode, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!verifyAdminToken(req.headers.authorization)) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول كمدير أولاً لتنفيذ هذا الإجراء.' });
    return;
  }
  next();
}

app.get('/api/admin/status', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const claimed = hasClaimedAuthFile();
  const session = extractAdminSession(req.headers.authorization);
  res.json({
    configured: envConfigured || claimed,
    envConfigured,
    authenticated: session.valid,
    member: session.member || null,
    accounts: OWNER_ACCOUNTS,
  });
});

app.post('/api/admin/claim', (req, res) => {
  if (process.env.ADMIN_PASSCODE?.trim() || hasClaimedAuthFile()) {
    res.status(409).json({ error: 'تم إعداد رمز مرور الإدارة مسبقاً.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 6 || passcode.length > 100) {
    res.status(400).json({ error: 'يجب أن يتكون رمز مرور الإدارة من 6 أحرف على الأقل.' });
    return;
  }
  ensureDataDir();
  if (!ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
    res.status(500).json({ error: 'Invalid credential store path.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  try {
    fs.writeFileSync(
      ADMIN_AUTH_FILE,
      JSON.stringify({ salt, hash, claimedAt: new Date().toISOString() }, null, 2),
      { encoding: 'utf-8', flag: 'wx' }
    );
  } catch {
    res.status(409).json({ error: 'تم إعداد رمز مرور الإدارة مسبقاً.' });
    return;
  }
  const rememberDevice = Boolean(req.body?.rememberDevice);
  res.status(201).json({ token: signAdminToken(rememberDevice), rememberDevice });
});

app.post('/api/admin/login', (req, res) => {
  const raw = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const passcode = raw
    .replace(/[٠-٩]/g, (d: string) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d: string) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
  if (!passcode || !verifyPasscodeAgainstServer(passcode)) {
    res.status(401).json({ error: 'كلمة السر غير صحيحة، حاول مرة أخرى.' });
    return;
  }
  const member = resolveOwnerAccount(
    typeof req.body?.memberId === 'string' ? req.body.memberId : undefined,
    typeof req.body?.email === 'string' ? req.body.email : undefined
  );
  const rememberDevice = Boolean(req.body?.rememberDevice);
  res.json({
    token: signAdminToken(rememberDevice, member),
    rememberDevice,
    member,
  });
});

app.get('/api/push/vapid-public-key', (_req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.post('/api/push/subscribe', (req, res) => {
  const sub = (req.body?.subscription || req.body) as Partial<StoredPushSubscription> | undefined;
  const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
  const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
  const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

  let validEndpoint = false;
  try {
    const parsedUrl = new URL(endpoint);
    validEndpoint = parsedUrl.protocol === 'https:';
  } catch {
    validEndpoint = false;
  }

  if (!validEndpoint || !p256dh || !auth || endpoint.length > 2048) {
    res.status(400).json({ error: 'بيانات الاشتراك في الإشعارات غير صالحة.' });
    return;
  }

  const current = readPushSubscriptions();
  const nextItem: StoredPushSubscription = {
    endpoint,
    expirationTime: typeof sub?.expirationTime === 'number' ? sub.expirationTime : null,
    keys: { p256dh, auth },
    createdAt: new Date().toISOString(),
  };
  const filtered = current.filter((item) => item.endpoint !== endpoint);
  writePushSubscriptions([nextItem, ...filtered]);
  res.status(201).json({ ok: true, subscriberCount: filtered.length + 1 });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
  if (!endpoint) {
    res.status(400).json({ error: 'معرف الاشتراك مطلوب.' });
    return;
  }
  const current = readPushSubscriptions();
  const next = current.filter((item) => item.endpoint !== endpoint);
  writePushSubscriptions(next);
  res.json({ ok: true, subscriberCount: next.length });
});

app.get('/api/notifications', (_req, res) => {
  const notifications = readNotificationsStore();
  const subscriberCount = readPushSubscriptions().length;
  res.json({ notifications, subscriberCount });
});

app.get('/api/notifications/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(': connected\n\n');
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.get('/api/promotions', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const includeInactive = req.query.all === '1' && verifyAdminToken(req.headers.authorization);
  let basePromotions = readPromotionsStore();

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('promotions')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        basePromotions = data
          .map((row): StoredPromotion | null => {
            const r = row as Record<string, unknown>;
            const headline = typeof r.headline === 'string' ? r.headline.trim() : '';
            if (!headline) return null;
            const targetTabRaw = typeof r.target_tab === 'string' ? r.target_tab : String(r.targetTab || 'home');
            const targetTab = (VALID_TARGET_TABS.has(targetTabRaw) ? targetTabRaw : 'home') as StoredPromotion['targetTab'];
            return {
              id: String(r.id || `promo-${crypto.randomUUID().slice(0, 8)}`),
              sponsorLabel: typeof r.sponsor_label === 'string' ? r.sponsor_label : String(r.sponsorLabel || ''),
              seasonLabel: typeof r.season_label === 'string' ? r.season_label : String(r.seasonLabel || ''),
              headline,
              subtext: typeof r.subtext === 'string' ? r.subtext : '',
              promoCode: typeof r.promo_code === 'string' ? r.promo_code : String(r.promoCode || ''),
              discountPercent: typeof r.discount_percent === 'number' ? r.discount_percent : Number(r.discountPercent) || 0,
              voiceScript: typeof r.voice_script === 'string' ? r.voice_script : typeof r.voiceScript === 'string' ? r.voiceScript : undefined,
              ctaLabel: typeof r.cta_label === 'string' ? r.cta_label : String(r.ctaLabel || 'تسوق العرض الآن'),
              brandId: typeof r.brand_id === 'string' ? r.brand_id : String(r.brandId || 'all'),
              targetTab,
              safeForAllergies: Array.isArray(r.safe_for_allergies)
                ? r.safe_for_allergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
                : Array.isArray(r.safeForAllergies)
                  ? r.safeForAllergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
                  : [],
              videoUrl: sanitizeAdVideoUrl(r.video_url ?? r.videoUrl) || undefined,
              image: sanitizeImageUrl(r.image) || '',
              alt: typeof r.alt === 'string' && r.alt.trim() ? r.alt.trim() : headline,
              active: r.active !== false,
              createdAt: typeof r.created_at === 'string' ? r.created_at : String(r.createdAt || new Date().toISOString()),
            };
          })
          .filter((item): item is StoredPromotion => Boolean(item));
      }
    } catch {
      // Keep local promotions fallback cleanly
    }
  }

  const allPromotions = basePromotions.map((p) => ({
    ...p,
    discountPercent: extractDiscountPercent(p),
  }));
  const visible = includeInactive
    ? allPromotions
    : allPromotions.filter((p) => p.active !== false);
  res.json({ promotions: visible });
});

app.post('/api/promotions', requireAdmin, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const sponsorLabel = typeof body.sponsorLabel === 'string' ? body.sponsorLabel.trim().slice(0, 120) : '';
  const seasonLabel = typeof body.seasonLabel === 'string' ? body.seasonLabel.trim().slice(0, 100) : '';
  const headline = typeof body.headline === 'string' ? body.headline.trim().slice(0, 180) : '';
  const subtext = typeof body.subtext === 'string' ? body.subtext.trim().slice(0, 360) : '';
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase().slice(0, 32) : '';
  const ctaLabel = typeof body.ctaLabel === 'string' ? body.ctaLabel.trim().slice(0, 60) : 'تسوق العرض الآن';
  const brandId = typeof body.brandId === 'string' ? body.brandId.trim().slice(0, 48) : 'all';
  const targetTabRaw = typeof body.targetTab === 'string' ? body.targetTab : 'home';
  const targetTab = (VALID_TARGET_TABS.has(targetTabRaw) ? targetTabRaw : 'home') as StoredPromotion['targetTab'];
  const videoUrl = sanitizeAdVideoUrl(body.videoUrl) || undefined;
  const cleanedImage = sanitizeImageUrl(body.image) || '';
  const image = cleanedImage || (videoUrl ? '' : '/src/assets/images/banner_safe_pantry_1795973251599.jpg');
  const alt = typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim().slice(0, 140) : headline;
  const safeForAllergies = Array.isArray(body.safeForAllergies)
    ? body.safeForAllergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
    : [];
  const voiceScript = typeof body.voiceScript === 'string' ? body.voiceScript.trim().slice(0, 480) : undefined;
  const discountPercent = extractDiscountPercent({
    discountPercent: body.discountPercent,
    seasonLabel,
    headline,
    subtext,
    promoCode,
  });

  if (!sponsorLabel || !headline || !subtext || !promoCode) {
    res.status(400).json({ error: 'يرجى إدخال اسم الشركة، عنوان العرض، التفاصيل، وكود الخصم.' });
    return;
  }

  const created: StoredPromotion = {
    id: `promo-${crypto.randomUUID().slice(0, 8)}`,
    sponsorLabel,
    seasonLabel: seasonLabel || (discountPercent > 0 ? `عرض ترويجي · خصم ${discountPercent}%` : 'عرض ترويجي حصري'),
    headline,
    subtext,
    promoCode,
    discountPercent,
    ...(voiceScript ? { voiceScript } : {}),
    ctaLabel: ctaLabel || 'تسوق العرض الآن',
    brandId: brandId || 'all',
    targetTab,
    safeForAllergies,
    ...(videoUrl ? { videoUrl } : {}),
    image,
    alt,
    active: body.active !== false,
    createdAt: new Date().toISOString(),
  };

  const current = readPromotionsStore();
  const updated = [created, ...current];
  writePromotionsStore(updated);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      const supaRow = {
        id: created.id,
        sponsor_label: created.sponsorLabel,
        season_label: created.seasonLabel,
        headline: created.headline,
        subtext: created.subtext,
        promo_code: created.promoCode,
        discount_percent: created.discountPercent || 0,
        voice_script: created.voiceScript || null,
        cta_label: created.ctaLabel,
        brand_id: created.brandId,
        target_tab: created.targetTab,
        safe_for_allergies: created.safeForAllergies,
        video_url: created.videoUrl || null,
        image: created.image || null,
        alt: created.alt,
        active: created.active,
        created_at: created.createdAt,
      };
      const { error: upsertErr } = await supabase.from('promotions').upsert(supaRow, { onConflict: 'id' });
      if (upsertErr && (upsertErr.code === '42703' || upsertErr.message.includes('video_url'))) {
        const { video_url: _omitted, ...fallbackRow } = supaRow;
        await supabase.from('promotions').upsert(fallbackRow, { onConflict: 'id' });
      }
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastPromotionsUpdate();

  let pushSummary: Awaited<ReturnType<typeof dispatchOfferPushNotification>> | null = null;
  if (created.active !== false && discountPercent >= 25) {
    pushSummary = await dispatchOfferPushNotification(created);
  }

  res.status(201).json({
    promotion: created,
    pushNotificationSent: Boolean(pushSummary),
    pushStats: pushSummary
      ? {
          sseDelivered: pushSummary.sseDelivered,
          webPushSent: pushSummary.webPushSent,
          webPushTotal: pushSummary.webPushTotal,
        }
      : null,
  });
});

app.patch('/api/promotions/:id', requireAdmin, async (req, res) => {
  const id = req.params.id?.trim();
  const current = readPromotionsStore();
  const index = current.findIndex((p) => p.id === id);
  if (index === -1) {
    res.status(404).json({ error: 'العرض غير موجود.' });
    return;
  }
  const existing = current[index];
  const body = (req.body || {}) as Record<string, unknown>;
  const nextHeadline =
    typeof body.headline === 'string' && body.headline.trim()
      ? body.headline.trim().slice(0, 180)
      : existing.headline;
  const nextSeasonLabel =
    typeof body.seasonLabel === 'string' && body.seasonLabel.trim()
      ? body.seasonLabel.trim().slice(0, 100)
      : existing.seasonLabel;
  const nextPromoCode =
    typeof body.promoCode === 'string' && body.promoCode.trim()
      ? body.promoCode.trim().toUpperCase().slice(0, 32)
      : existing.promoCode;
  const nextVideoUrl =
    body.videoUrl !== undefined
      ? sanitizeAdVideoUrl(body.videoUrl) || undefined
      : existing.videoUrl;
  const nextImage =
    body.image !== undefined
      ? sanitizeImageUrl(body.image) || ''
      : existing.image;
  const nextDiscount = extractDiscountPercent({
    discountPercent: body.discountPercent !== undefined ? body.discountPercent : existing.discountPercent,
    seasonLabel: nextSeasonLabel,
    headline: nextHeadline,
    subtext: existing.subtext,
    promoCode: nextPromoCode,
  });
  const updatedItem: StoredPromotion = {
    ...existing,
    active: typeof body.active === 'boolean' ? body.active : existing.active,
    headline: nextHeadline,
    seasonLabel: nextSeasonLabel,
    promoCode: nextPromoCode,
    videoUrl: nextVideoUrl,
    image: nextImage,
    discountPercent: nextDiscount,
  };
  current[index] = updatedItem;
  writePromotionsStore(current);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase
        .from('promotions')
        .update({
          active: updatedItem.active,
          headline: updatedItem.headline,
          season_label: updatedItem.seasonLabel,
          promo_code: updatedItem.promoCode,
          video_url: updatedItem.videoUrl || null,
          image: updatedItem.image || null,
          discount_percent: updatedItem.discountPercent || 0,
        })
        .eq('id', id);
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastPromotionsUpdate();

  const wasQualified = existing.active !== false && extractDiscountPercent(existing) >= 25;
  const isNowQualified = updatedItem.active !== false && nextDiscount >= 25;
  let pushNotificationSent = false;
  if (!wasQualified && isNowQualified) {
    await dispatchOfferPushNotification(updatedItem);
    pushNotificationSent = true;
  }

  res.json({ promotion: updatedItem, pushNotificationSent });
});

app.post('/api/promotions/:id/notify', requireAdmin, async (req, res) => {
  const id = req.params.id?.trim();
  const current = readPromotionsStore();
  const found = current.find((p) => p.id === id);
  if (!found) {
    res.status(404).json({ error: 'العرض غير موجود.' });
    return;
  }
  if (found.active === false) {
    res.status(400).json({ error: 'يرجى تفعيل العرض أولاً قبل إرسال إشعار الدفع.' });
    return;
  }
  const discount = extractDiscountPercent(found);
  const result = await dispatchOfferPushNotification({ ...found, discountPercent: discount });
  res.json({
    ok: true,
    notification: result.notification,
    pushStats: {
      sseDelivered: result.sseDelivered,
      webPushSent: result.webPushSent,
      webPushTotal: result.webPushTotal,
    },
  });
});

app.delete('/api/promotions/:id', requireAdmin, async (req, res) => {
  const id = req.params.id?.trim();
  const current = readPromotionsStore();
  const next = current.filter((p) => p.id !== id);
  if (next.length === current.length) {
    res.status(404).json({ error: 'العرض غير موجود.' });
    return;
  }
  writePromotionsStore(next);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('promotions').delete().eq('id', id);
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastPromotionsUpdate();
  res.json({ ok: true });
});

interface ScanRequestBody {
  mode?: 'ocr' | 'barcode' | 'text';
  imageBase64?: string;
  mimeType?: string;
  ingredientsText?: string;
  barcode?: string;
  productHint?: {
    name?: string;
    brand?: string;
    ingredients?: string[];
  };
  profile?: {
    name?: string;
    age?: string;
    gender?: string;
    allergies?: string[];
  };
}

interface ExternalBarcodeRecord {
  source: 'Open Food Facts' | 'Open Beauty Facts';
  name: string;
  brand: string;
  ingredientsText: string;
  allergensTags: string[];
  tracesTags: string[];
  imageUrl?: string;
}

function isSafeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

let preferLiteModelUntil = 0;

function getOrderedGeminiModels(): string[] {
  return Date.now() < preferLiteModelUntil
    ? ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']
    : ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('503 AI request timeout')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function lookupExternalBarcodeProduct(rawBarcode: string): Promise<ExternalBarcodeRecord | null> {
  const cleanDigits = rawBarcode.replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(cleanDigits)) {
    return null;
  }

  const hosts: Array<{ origin: string; source: ExternalBarcodeRecord['source'] }> = [
    { origin: 'https://world.openfoodfacts.org', source: 'Open Food Facts' },
    { origin: 'https://world.openbeautyfacts.org', source: 'Open Beauty Facts' },
  ];

  const fields =
    'product_name,product_name_ar,product_name_en,generic_name,brands,ingredients_text,ingredients_text_ar,ingredients_text_en,allergens_tags,traces_tags,image_front_small_url,image_front_url';

  const attempts = hosts.map(async (host): Promise<ExternalBarcodeRecord | null> => {
    try {
      const res = await fetch(
        `${host.origin}/api/v2/product/${cleanDigits}.json?fields=${fields}`,
        {
          headers: {
            'User-Agent': 'HEALTH-MATCH-Egypt/1.0',
          },
          signal: AbortSignal.timeout(2500),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          product_name_ar?: string;
          product_name_en?: string;
          generic_name?: string;
          brands?: string;
          ingredients_text?: string;
          ingredients_text_ar?: string;
          ingredients_text_en?: string;
          allergens_tags?: string[];
          traces_tags?: string[];
          image_front_small_url?: string;
          image_front_url?: string;
        };
      };
      if (data.status === 1 && data.product) {
        const p = data.product;
        const name =
          p.product_name_ar?.trim() ||
          p.product_name?.trim() ||
          p.product_name_en?.trim() ||
          p.generic_name?.trim() ||
          '';
        const ingredientsText =
          p.ingredients_text_ar?.trim() ||
          p.ingredients_text?.trim() ||
          p.ingredients_text_en?.trim() ||
          '';
        if (!name && !ingredientsText) return null;

        return {
          source: host.source,
          name: name || `منتج باركود ${cleanDigits}`,
          brand: p.brands?.trim() || 'منتج خارجي مسجل',
          ingredientsText,
          allergensTags: Array.isArray(p.allergens_tags) ? p.allergens_tags : [],
          tracesTags: Array.isArray(p.traces_tags) ? p.traces_tags : [],
          imageUrl: isSafeHttpsUrl(p.image_front_small_url || p.image_front_url),
        };
      }
      return null;
    } catch {
      return null;
    }
  });

  const settled = await Promise.allSettled(attempts);
  for (const item of settled) {
    if (item.status === 'fulfilled' && item.value) {
      return item.value;
    }
  }
  return null;
}

function buildLocalScanFallback(params: {
  barcode?: string;
  cleanBarcode?: string;
  ingredientsText?: string;
  productHint?: ScanRequestBody['productHint'];
  externalRecord: ExternalBarcodeRecord | null;
  userAllergies: string[];
  profileName: string;
}) {
  const {
    barcode,
    cleanBarcode,
    ingredientsText,
    productHint,
    externalRecord,
    userAllergies,
    profileName,
  } = params;

  const allergenRules: Array<{
    key: string;
    label: string;
    keywords: RegExp;
  }> = [
    {
      key: 'lactose',
      label: 'اللاكتوز والألبان',
      keywords:
        /حليب|لبن|لاكتوز|مصل اللبن|شرش اللبن|كازين|زبد|زبدة|قشدة|سمن|جبن|كريمة|milk|lactose|whey|casein|butter|cream|cheese|dairy|en:milk/i,
    },
    {
      key: 'gluten',
      label: 'الجلوتين والقمح',
      keywords:
        /قمح|دقيق|جلوتين|شعير|جاودار|مالت|سميد|سيمولينا|wheat|gluten|barley|rye|malt|semolina|spelt|en:gluten/i,
    },
    {
      key: 'nuts',
      label: 'المكسرات والفول السوداني',
      keywords:
        /بندق|لوز|جوز|كاجو|فستق|سوداني|مكسرات|جوز البقان|مكاديميا|hazelnut|almond|walnut|cashew|pistachio|peanut|pecan|nut|en:nuts|en:peanuts/i,
    },
    {
      key: 'seafood',
      label: 'المأكولات البحرية',
      keywords:
        /سمك|أسماك|جمبري|قشريات|كابوريا|تونة|سلمون|أنشوجة|fish|shrimp|prawn|crab|shellfish|crustacean|anchovy|en:fish|en:crustaceans/i,
    },
    {
      key: 'soy',
      label: 'الصويا',
      keywords: /صويا|ليسيثين الصويا|توفو|إدامامي|soy|soya|soybean|lecithin|tofu|en:soybeans/i,
    },
    {
      key: 'eggs',
      label: 'البيض',
      keywords: /بيض|ألبومين|مايونيز|egg|albumen|albumin|mayonnaise|en:eggs/i,
    },
    {
      key: 'skin_allergies',
      label: 'مهيجات البشرة والعطور',
      keywords:
        /عطر|عطور|سلفات|بارابين|لانولين|كحول|fragrance|parfum|sulfate|sls|sles|paraben|lanolin/i,
    },
  ];

  const sourceTextParts: string[] = [];
  if (productHint?.ingredients?.length) {
    sourceTextParts.push(productHint.ingredients.join('، '));
  }
  if (externalRecord?.ingredientsText) {
    sourceTextParts.push(externalRecord.ingredientsText);
  }
  if (externalRecord?.allergensTags?.length) {
    sourceTextParts.push(externalRecord.allergensTags.join(', '));
  }
  if (ingredientsText) {
    sourceTextParts.push(ingredientsText);
  }
  const combinedText = sourceTextParts.join(' · ');
  const tracesSource = `${combinedText} ${externalRecord?.tracesTags?.join(', ') || ''}`;

  const activeAllergySet = new Set(
    userAllergies.length > 0 ? userAllergies : allergenRules.map((r) => r.key)
  );

  const matchedAllergens: Array<{
    allergen: string;
    ingredientSource: string;
    severity: 'red' | 'orange';
    explanation: string;
  }> = [];

  for (const rule of allergenRules) {
    if (!activeAllergySet.has(rule.key)) continue;
    const match = combinedText.match(rule.keywords);
    if (match) {
      matchedAllergens.push({
        allergen: rule.label,
        ingredientSource: match[0],
        severity: 'red',
        explanation: `تم رصد مكون "${match[0]}" المرتبط بحساسية ${rule.label} ضمن بيانات المنتج.`,
      });
    } else if (
      externalRecord?.tracesTags?.some((tag) => rule.keywords.test(tag)) ||
      (rule.keywords.test(tracesSource) && /آثار|traces|may contain/i.test(tracesSource))
    ) {
      matchedAllergens.push({
        allergen: rule.label,
        ingredientSource: 'آثار محتملة (May contain)',
        severity: 'orange',
        explanation: `تشير البيانات إلى احتمال وجود آثار تلوث متبادل من ${rule.label}.`,
      });
    }
  }

  const hasTracePhrase =
    /قد يحتوي على آثار|آثار من|may contain|traces of/i.test(tracesSource) ||
    Boolean(externalRecord?.tracesTags?.length);

  const hasRed = matchedAllergens.some((m) => m.severity === 'red');
  const unknownExternalBarcode = Boolean(cleanBarcode && !productHint && !externalRecord && !ingredientsText);

  const alertLevel: 'red' | 'orange' | 'safe' = hasRed
    ? 'red'
    : unknownExternalBarcode || matchedAllergens.length > 0 || hasTracePhrase
      ? 'orange'
      : 'safe';

  const productName =
    productHint?.name ||
    externalRecord?.name ||
    (cleanBarcode ? `منتج باركود ${cleanBarcode}` : 'قائمة المكونات المفحوصة');

  const brand =
    productHint?.brand ||
    externalRecord?.brand ||
    (barcode ? `باركود ${barcode}` : 'فحص HEALTH MATCH');

  const detectedIngredients = (
    productHint?.ingredients && productHint.ingredients.length > 0
      ? productHint.ingredients
      : combinedText
          .split(/[،,;\n]+/)
          .map((item) => item.trim())
          .filter(Boolean)
  ).slice(0, 18);

  const alertHeadline =
    alertLevel === 'red'
      ? `تحذير: يحتوي المنتج على مسبب حساسية مؤكد (${matchedAllergens
          .filter((m) => m.severity === 'red')
          .map((m) => m.allergen)
          .join('، ')})`
      : unknownExternalBarcode
        ? `باركود خارجي (${cleanBarcode}) — لم تتوفر قائمة مكوناته كاملة؛ صوّر جدول المكونات للتأكد`
        : alertLevel === 'orange'
          ? 'تنبيه احترازي: توجد آثار محتملة أو مكونات تتطلب مراجعة العبوة'
          : `آمن مبدئياً لملف ${profileName} وفقاً للمكونات المدخلة`;

  const summary =
    alertLevel === 'red'
      ? `غير مناسب لملف ${profileName} لاحتوائه على ${matchedAllergens
          .map((m) => m.allergen)
          .join(' و')}. يرجى اختيار بديل آمن من القسم المناسب.`
      : unknownExternalBarcode
        ? `لم يُعثر على سجل مكونات لهذا الباركود في قاعدة البيانات المفتوحة. التقط صورة واضحة لجدول المكونات من خلف العبوة عبر «كاميرا المكونات OCR» أو الصق نص المكونات للتحقق الفوري.`
        : alertLevel === 'orange'
          ? `يجب قراءة ظهر العبوة بدقة للتأكد من خلوها من التلوث المتبادل قبل الاستخدام.`
          : `لم يتم رصد أي من الحساسيات المحددة في ملف ${profileName}. راجع العبوة الأصلية دائماً للتأكد قبل الاستهلاك.`;

  return {
    productName,
    brand,
    alertLevel,
    alertHeadline,
    detectedIngredients,
    matchedAllergens,
    benefits: [
      'تمت مطابقة البيانات مباشرة مع ملف حساسيتك المسجل في HEALTH MATCH',
      externalRecord
        ? `مرتبط بسجل المنتج في ${externalRecord.source}`
        : 'يمكنك استخدام كاميرا OCR لقراءة ظهر العبوة في أي وقت',
      'النتيجة إرشادية — يرجى مراجعة ملصق العبوة الفعلي قبل الشراء أو الاستهلاك',
    ],
    summary,
    ...(externalRecord?.imageUrl ? { externalImageUrl: externalRecord.imageUrl } : {}),
    externalSource:
      externalRecord?.source || (cleanBarcode && !productHint ? 'فحص الباركود المباشر' : 'محرك التحليل المحلي'),
  };
}

app.post('/api/scan', async (req, res) => {
  const body = (req.body || {}) as ScanRequestBody;
  const userAllergies = Array.isArray(body.profile?.allergies) ? body.profile!.allergies : [];
  const profileName = body.profile?.name?.trim() || 'Guest';

  if (!body.imageBase64 && !body.ingredientsText && !body.barcode && !body.productHint) {
    res.status(400).json({ error: 'أدخل رقم الباركود أو نص المكونات أو التقط صورة للملصق.' });
    return;
  }

  let externalRecord: ExternalBarcodeRecord | null = null;
  const cleanBarcode = typeof body.barcode === 'string' ? body.barcode.replace(/\D/g, '') : '';
  if (cleanBarcode && !body.productHint) {
    externalRecord = await lookupExternalBarcodeProduct(cleanBarcode);
  }

  const ai = createGeminiClient();
  if (!ai) {
    if (body.imageBase64 && !body.ingredientsText && !body.productHint && !externalRecord) {
      res.status(503).json({
        error: 'تحليل الصور غير مفعّل لعدم توفر مفتاح الذكاء الاصطناعي. يمكنك إدخال نص المكونات أو رقم الباركود يدوياً.',
      });
      return;
    }
    res.json(
      buildLocalScanFallback({
        barcode: body.barcode,
        cleanBarcode,
        ingredientsText: body.ingredientsText,
        productHint: body.productHint,
        externalRecord,
        userAllergies,
        profileName,
      })
    );
    return;
  }

  const externalSection = externalRecord
    ? `بيانات المنتج من قاعدة البيانات العالمية (${externalRecord.source}):
- الاسم: ${externalRecord.name}
- الشركة المصنعة: ${externalRecord.brand}
- المكونات المسجلة: ${externalRecord.ingredientsText || 'غير مدرجة نصياً بالكامل'}
- وسوم مسببات الحساسية الرسمية: ${externalRecord.allergensTags.join(', ') || 'لا يوجد'}
- آثار محتملة (May contain): ${externalRecord.tracesTags.join(', ') || 'لا يوجد'}`
    : cleanBarcode && !body.productHint && !body.imageBase64
      ? `ملاحظة هامة: الباركود (${cleanBarcode}) لمنتج خارج التطبيق ولم يُعثر له على سجل مكونات كامل في قاعدة البيانات المفتوحة. إذا كنت تعرف المنتج التجاري الشهير المرتبط بهذا الباركود بدقة يقينية فاذكره، وإلا فوضح بوضوح أن الباركود خارجي ولم ترد مكوناته تلقائياً واضبط alertLevel على "orange" مع نصيحة المستخدم بتصوير جدول المكونات في الخلف عبر كاميرا OCR للتحقق 100%.`
      : '';

  const promptText = `أنت محلل المكونات والحساسية المعتمد في تطبيق HEALTH MATCH (نظام OCR ثنائي اللغة عربي وإنجليزي).
قم بقراءة وتحليل صورة قائمة المكونات المكتوبة على العبوة (بالعربية أو الإنجليزية) أو صورة الباركود أو رقم الباركود أو قائمة المكونات للمستخدم "${profileName}" (العمر: ${body.profile?.age || 'غير محدد'}، النوع: ${body.profile?.gender || 'غير محدد'}).
الحساسيات المختارة في ملف المستخدم: ${userAllergies.length > 0 ? userAllergies.join(', ') : 'غير محددة (وضح مسببات الحساسية الشائعة ومهيجات البشرة)'}.

تعليمات استخراج المكونات (OCR):
- استخرج جميع المكونات المكتوبة على العبوة بدقة في مصفوفة detectedIngredients سواء كانت مكتوبة بالعربية أو الإنجليزية (مع ترجمة المصطلحات الإنجليزية أو كتابتها بشكل واضح مثل "شرش اللبن (Whey)").
- في matchedAllergens، اكتب في ingredientSource اسم المكون الفعلي كما ظهر في قائمة المكونات حتى يتم تمييزه باللون الأحمر للمستخدم، واكتب في explanation سبب التحذير بوضوح.

تعريفات مسببات الحساسية:
- lactose: الحليب، مصل اللبن (Whey)، الكازين، الزبدة، القشدة، اللاكتوز، السمن، الجبن، جوامد الحليب
- gluten: القمح، الشعير، الجاودار، المالت، السيمولينا، الجلوتين، الشوفان غير المعتمد
- nuts: اللوز، الكاجو، الجوز، البندق، الفستق، الفول السوداني، زيوت وزبدة المكسرات
- seafood: الأسماك، القشريات، الجمبري، الكابوريا، الأنشوجة، زيوت السمك البحرية
- soy: الصويا، فول الصويا، ليسيثين الصويا، التوفو، الإدامامي، الميسو
- eggs: البيض، الألبومين، المايونيز، الميرينج، الليزوزيم
- skin_allergies: العطور (Fragrance/Parfum)، السلفات (SLS/SLES)، البارابين، اللانولين، الزيوت العطرية القوية

قواعد مستوى التنبيه (alertLevel):
- "red": وجود مؤكد لأحد مسببات الحساسية المختارة في ملف المستخدم.
- "orange": احتمال تلوث متبادل ("قد يحتوي على آثار من...") أو مكون غير واضح أو باركود خارجي لم تكتمل مكوناته.
- "safe": آمن وخالٍ تماماً من جميع الحساسيات المختارة للمستخدم.

${body.barcode ? `الباركود الممسوح: ${body.barcode}` : ''}
${body.productHint ? `بيانات المنتج: ${body.productHint.name || ''} من ${body.productHint.brand || ''}. المكونات: ${(body.productHint.ingredients || []).join('، ')}` : ''}
${externalSection}
${body.ingredientsText ? `نص المكونات:\n${body.ingredientsText}` : ''}

أعد النتيجة باللغة العربية الواضحة (باستثناء alertLevel و severity فيجب أن يبقيا بالإنجليزية: red أو orange أو safe).`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (body.imageBase64) {
    const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
    parts.push({
      inlineData: {
        mimeType: body.mimeType || 'image/jpeg',
        data: cleanBase64,
      },
    });
  }
  parts.push({ text: promptText });

  const modelsToTry = getOrderedGeminiModels();
  let lastErr: unknown = null;

  for (const modelName of modelsToTry) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                productName: { type: Type.STRING, description: 'اسم المنتج المكتشف بالعربية' },
                brand: { type: Type.STRING, description: 'اسم الشركة المنتجة' },
                alertLevel: {
                  type: Type.STRING,
                  description: 'Must be exactly one of: red, orange, safe.',
                },
                alertHeadline: {
                  type: Type.STRING,
                  description: 'عنوان قصير واضح لحالة الأمان والحساسية بالعربية',
                },
                detectedIngredients: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'قائمة المكونات المستخرجة بالعربية',
                },
                matchedAllergens: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      allergen: { type: Type.STRING },
                      ingredientSource: { type: Type.STRING },
                      severity: { type: Type.STRING, description: 'red or orange' },
                      explanation: { type: Type.STRING },
                    },
                  },
                },
                benefits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3 إلى 4 فوائد صحية أو غذائية بالعربية',
                },
                summary: {
                  type: Type.STRING,
                  description: 'توصية عملية واضحة للمستخدم بالعربية',
                },
              },
            },
          },
        }),
        8500
      );

      const raw = (response.text || '{}')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (externalRecord) {
        if (externalRecord.imageUrl) {
          parsed.externalImageUrl = externalRecord.imageUrl;
        }
        parsed.externalSource = externalRecord.source;
      } else if (cleanBarcode && !body.productHint) {
        parsed.externalSource = 'External Barcode Lookup';
      }
      res.json(parsed);
      void logActivityToSupabase({
        actionType: body.mode === 'ocr' ? 'ocr_scan' : 'product_scan',
        profileName,
        productName: typeof parsed.productName === 'string' ? parsed.productName : undefined,
        alertLevel: typeof parsed.alertLevel === 'string' ? parsed.alertLevel : undefined,
        details:
          typeof parsed.alertHeadline === 'string' ? parsed.alertHeadline : 'فحص منتج',
      });
      return;
    } catch (err) {
      lastErr = err;
      if (modelName === 'gemini-4-hydrogen') {
        preferLiteModelUntil = Date.now() + 60_000;
      }
    }
  }

  // Fallback gracefully so barcode / text / product scans always return a reliable Arabic result
  if (!body.imageBase64 || body.ingredientsText || body.productHint || externalRecord) {
    res.json(
      buildLocalScanFallback({
        barcode: body.barcode,
        cleanBarcode,
        ingredientsText: body.ingredientsText,
        productHint: body.productHint,
        externalRecord,
        userAllergies,
        profileName,
      })
    );
    return;
  }

  const mapped = mapGeminiError(lastErr);
  res.status(mapped.status).json({ error: mapped.error });
});

interface AssistantRequestBody {
  message?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  profile?: {
    name?: string;
    age?: string;
    gender?: string;
    allergies?: string[];
  };
}

function buildLocalAllergyAssistantReply(
  message: string,
  profile: { name?: string; allergies?: string[] }
): string {
  const q = message.toLowerCase();
  const allergies = Array.isArray(profile.allergies) ? profile.allergies : [];
  const allergyMap: Record<string, string> = {
    lactose: 'اللاكتوز والألبان',
    gluten: 'الجلوتين والقمح',
    nuts: 'المكسرات والفول السوداني',
    seafood: 'المأكولات البحرية',
    soy: 'الصويا',
    eggs: 'البيض',
    skin_allergies: 'البشرة الحساسة والعطور',
  };
  const activeLabels = allergies.map((a) => allergyMap[a] || a);
  const profileSummary =
    activeLabels.length > 0 ? activeLabels.join('، ') : 'الحماية الغذائية العامة';

  const tips: string[] = [];
  if (q.includes('لاكتوز') || q.includes('لبن') || q.includes('حليب') || allergies.includes('lactose')) {
    tips.push(
      '• لبدائل اللاكتوز والألبان: ننصح بحليب المراعي الخالي من اللاكتوز، لبنيتا خالي من اللاكتوز، مشروب جهينة الشوفان، وحليب جوز الهند من ألبرو. انتبه على الملصقات من كلمات مثل: مصل اللبن (Whey)، كازين (Casein)، مسحوق الحليب.'
    );
  }
  if (q.includes('جلوتين') || q.includes('قمح') || q.includes('مكرون') || q.includes('خبز') || allergies.includes('gluten')) {
    tips.push(
      '• لبدائل الجلوتين: تتوفر مكرونة حواء بالذرة والأرز، خبز ومخبوزات دكتور شار (Dr. Schär)، ومنتجات دوبيلا وسنابل الخالية من الجلوتين. راجع الملصقات لتجنب القمح، الشعير، الجاودار، ومستخلص الشعير (Malt).'
    );
  }
  if (q.includes('مكسرات') || q.includes('سوداني') || allergies.includes('nuts')) {
    tips.push(
      '• لبدائل المكسرات: جرّب زبدة بذور عباد الشمس من أبو عوف وطحينة الرشيدي الميزان الصافية. تحقق دائماً من عبارة «قد يحتوي على آثار مكسرات» على ظهر العبوة.'
    );
  }
  if (q.includes('صويا') || allergies.includes('soy')) {
    tips.push(
      '• لحساسية الصويا: راجع قائمة المكونات للبحث عن ليسيثين الصويا (Soy Lecithin / E322) وبروتين الصويا النباتي، واختر بدائل الشوفان أو جوز الهند النقية.'
    );
  }
  if (q.includes('بشر') || q.includes('كريم') || q.includes('شمس') || allergies.includes('skin_allergies')) {
    tips.push(
      '• للعناية بالبشرة الحساسة: اختر مستحضرات خالية من العطور والبارابين والكحول مثل لاروش بوزيه توليريان وسيرافي وواقيات الشمس المعدنية المتوفرة في قسم العناية بالبشرة.'
    );
  }
  if (tips.length === 0) {
    tips.push(
      '• نصيحة الفحص السريع: استخدم «الماسح» لتصوير أي باركود أو قائمة مكونات قبل الشراء، وتصفح فئة حساسيتك مباشرة من الصفحة الرئيسية لرؤية البدائل المتاحة.'
    );
  }

  return `أهلاً بك يا ${profile.name || 'ضيفنا العزيز'} (ملف الحساسية: ${profileSummary}):\n\n${tips.join(
    '\n'
  )}\n\n• التوصيل السريع متوفر عبر الخط الساخن 15260 من فروعنا الـ 24 في: شرق الإسكندرية (طوسون، سموحة، النصر، فلمنج، ستانلي، الإبراهيمية، سيدي جابر، سيتي سكوير)، غرب الإسكندرية والساحل (العجمي ستار، الهانوفيل، البيطاش، أبو يوسف، روزانا، ريفيرا، أمواج، مرسى مطروح، نيس)، والدلتا والقاهرة (كفر الدوار 1 و2، دمنهور الأندلس، طنطا، دمياط، الرحاب، بدر).\n• تنبيه: هذه المعلومات إرشادية؛ يرجى قراءة عبوة المنتج واستشارة الطبيب عند الحساسية الشديدة.`;
}

app.post('/api/assistant', async (req, res) => {
  const body = (req.body || {}) as AssistantRequestBody;
  const message = body.message?.trim();
  if (!message) {
    res.status(400).json({ error: 'الرسالة مطلوبة.' });
    return;
  }

  const profile = body.profile || {};
  const allergies = Array.isArray(profile.allergies) && profile.allergies.length > 0
    ? profile.allergies.join(', ')
    : 'لا توجد حساسيات محددة بعد';

  const ai = createGeminiClient();
  if (!ai) {
    res.json({ reply: buildLocalAllergyAssistantReply(message, profile), source: 'local' });
    return;
  }

  const systemInstruction = `أنت المساعد الصحي الذكي لتطبيق HEALTH MATCH في مصر.
بيانات المستخدم النشط: الاسم: ${profile.name || 'ضيف'}، العمر: ${profile.age || 'غير محدد'}، النوع: ${profile.gender || 'غير محدد'}.
الحساسيات النشطة: ${allergies}.
فروعنا الـ 24 في مصر:
- شرق الإسكندرية: طوسون، سموحة، النصر، فلمنج، ستانلي، الإبراهيمية، سيدي جابر (مِني)، سيتي سكوير.
- غرب الإسكندرية والساحل: العجمي ستار، الهانوفيل، البيطاش، أبو يوسف، روزانا، ريفيرا، أمواج، مرسى مطروح، نيس.
- الدلتا والقاهرة: كفر الدوار 1، كفر الدوار 2، دمنهور (الأندلس)، طنطا، دمياط، الرحاب، بدر.
الخط الساخن للتوصيل السريع لجميع الفروع: 15260.
أجب دائماً باللغة العربية الواضحة والمختصرة والعملية حول بدائل الطعام الآمنة، أسماء مسببات الحساسية الخفية على الملصقات، ومنتجات العناية بالبشرة الحساسة. لا تشخص حالات الطوارئ الطبية؛ وفي حال وصف أعراض صدمة تحسسية شديدة اطلب التوجه للطوارئ فوراً أو الاتصال بالإسعاف 123.`;

  // Normalize conversation history so it strictly starts with 'user' and alternates roles cleanly
  const rawHistory = (body.history || [])
    .filter((item) => item && (item.role === 'user' || item.role === 'model') && typeof item.text === 'string' && item.text.trim())
    .slice(-8);
  const firstUserIdx = rawHistory.findIndex((item) => item.role === 'user');
  const trimmedHistory = firstUserIdx >= 0 ? rawHistory.slice(firstUserIdx) : [];

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const item of trimmedHistory) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${item.text.trim()}`;
    } else {
      contents.push({ role: item.role, parts: [{ text: item.text.trim() }] });
    }
  }
  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    lastTurn.parts[0].text = `${lastTurn.parts[0].text}\n${message}`;
  } else {
    contents.push({ role: 'user', parts: [{ text: message }] });
  }

  const modelsToTry = getOrderedGeminiModels();
  for (const modelName of modelsToTry) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: modelName,
          contents,
          config: { systemInstruction },
        }),
        8500
      );
      const replyText = response.text?.trim();
      if (replyText) {
        res.json({ reply: replyText, model: modelName });
        return;
      }
    } catch {
      if (modelName === 'gemini-4-hydrogen') {
        preferLiteModelUntil = Date.now() + 60_000;
      }
    }
  }

  // Guaranteed Arabic allergy-specialist fallback when external AI models experience demand spikes
  res.json({
    reply: buildLocalAllergyAssistantReply(message, profile),
    source: 'fallback',
  });
});

interface ProductErrorReport {
  id: string;
  itemName: string;
  barcode?: string;
  reason: string;
  details: string;
  createdAt: string;
}

const REPORTS_FILE = path.resolve(DATA_DIR, 'reports.json');

function readReportsStore(): ProductErrorReport[] {
  try {
    ensureDataDir();
    assertInsideDataDir(REPORTS_FILE);
    if (!fs.existsSync(REPORTS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as ProductErrorReport[]) : [];
  } catch {
    return [];
  }
}

app.post('/api/reports', (req, res) => {
  const body = (req.body || {}) as {
    itemName?: unknown;
    barcode?: unknown;
    reason?: unknown;
    details?: unknown;
  };
  const itemName = typeof body.itemName === 'string' ? body.itemName.trim().slice(0, 140) : '';
  const barcode = typeof body.barcode === 'string' ? body.barcode.trim().slice(0, 40) : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 80) : '';
  const details = typeof body.details === 'string' ? body.details.trim().slice(0, 600) : '';

  if (!itemName || !reason) {
    res.status(400).json({ error: 'يرجى تحديد اسم المنتج وسبب البلاغ.' });
    return;
  }

  const report: ProductErrorReport = {
    id: `RPT-${Date.now().toString(36).toUpperCase()}`,
    itemName,
    barcode: barcode || undefined,
    reason,
    details,
    createdAt: new Date().toISOString(),
  };

  try {
    const existing = readReportsStore();
    existing.unshift(report);
    ensureDataDir();
    assertInsideDataDir(REPORTS_FILE);
    fs.writeFileSync(REPORTS_FILE, JSON.stringify(existing.slice(0, 200), null, 2), 'utf8');
  } catch {
    // Allow non-blocking response even if filesystem write fails
  }

  res.status(201).json({ ok: true, reportId: report.id });
});

app.get('/api/reports', requireAdmin, (_req, res) => {
  res.json({ reports: readReportsStore() });
});

// ---- Registered Users & Orders Persistence (Visible in Owner Admin Portal) ----
interface StoredRegistration {
  id: string;
  name: string;
  phone?: string;
  emergencyPhone?: string;
  age: string;
  gender: string;
  relation: string;
  governorate?: string;
  preferredBranch?: string;
  allergies: string[];
  emergencyNote?: string;
  loyaltyId?: string;
  medicalId?: string;
  points: number;
  registeredAt: string;
  updatedAt: string;
}

interface StoredOrder {
  id: string;
  createdAt: string;
  branchName: string;
  fulfillmentType: 'delivery' | 'pickup';
  customerName: string;
  customerPhone: string;
  area: string;
  address: string;
  landmark?: string;
  deliverySlot: 'instant' | 'scheduled';
  paymentMethod: 'cod' | 'card';
  notes?: string;
  itemsCount: number;
  itemsSummary: string[];
  subtotalEgp: number;
  deliveryFeeEgp: number;
  discountEgp: number;
  totalEgp: number;
  eta: string;
  stageIndex: number;
}

function readRegistrationsStore(): StoredRegistration[] {
  try {
    ensureDataDir();
    assertInsideDataDir(REGISTRATIONS_FILE);
    if (!fs.existsSync(REGISTRATIONS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(REGISTRATIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredRegistration[]) : [];
  } catch {
    return [];
  }
}

function writeRegistrationsStore(items: StoredRegistration[]) {
  ensureDataDir();
  assertInsideDataDir(REGISTRATIONS_FILE);
  fs.writeFileSync(REGISTRATIONS_FILE, JSON.stringify(items.slice(0, 500), null, 2), 'utf8');
}

function readOrdersStore(): StoredOrder[] {
  try {
    ensureDataDir();
    assertInsideDataDir(ORDERS_FILE);
    if (!fs.existsSync(ORDERS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredOrder[]) : [];
  } catch {
    return [];
  }
}

function writeOrdersStore(items: StoredOrder[]) {
  ensureDataDir();
  assertInsideDataDir(ORDERS_FILE);
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(items.slice(0, 500), null, 2), 'utf8');
}

app.post('/api/registrations', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const id = typeof body.id === 'string' && body.id.trim()
    ? body.id.trim().slice(0, 80)
    : `usr-${crypto.randomUUID().slice(0, 10)}`;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  if (!name) {
    res.status(400).json({ error: 'الاسم مطلوب للتسجيل.' });
    return;
  }

  const allergies = Array.isArray(body.allergies)
    ? body.allergies.filter((a): a is string => typeof a === 'string' && VALID_ALLERGY_KEYS.has(a))
    : [];
  const points =
    typeof body.points === 'number' && Number.isFinite(body.points)
      ? Math.max(0, Math.min(1000000, Math.round(body.points)))
      : 0;
  const nowIso = new Date().toISOString();

  const existing = readRegistrationsStore();
  const prev = existing.find((item) => item.id === id);

  const record: StoredRegistration = {
    id,
    name,
    phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 32) : undefined,
    emergencyPhone:
      typeof body.emergencyPhone === 'string' && body.emergencyPhone.trim()
        ? body.emergencyPhone.trim().slice(0, 32)
        : undefined,
    age: typeof body.age === 'string' && body.age.trim() ? body.age.trim().slice(0, 12) : '28',
    gender: typeof body.gender === 'string' && body.gender.trim() ? body.gender.trim().slice(0, 30) : 'غير محدد',
    relation: typeof body.relation === 'string' && body.relation.trim() ? body.relation.trim().slice(0, 40) : 'العضو الرئيسي',
    governorate: typeof body.governorate === 'string' && body.governorate.trim() ? body.governorate.trim().slice(0, 50) : undefined,
    preferredBranch: typeof body.preferredBranch === 'string' && body.preferredBranch.trim() ? body.preferredBranch.trim().slice(0, 60) : undefined,
    allergies,
    emergencyNote: typeof body.emergencyNote === 'string' && body.emergencyNote.trim() ? body.emergencyNote.trim().slice(0, 240) : undefined,
    loyaltyId: typeof body.loyaltyId === 'string' && body.loyaltyId.trim() ? body.loyaltyId.trim().slice(0, 40) : undefined,
    medicalId: typeof body.medicalId === 'string' && body.medicalId.trim() ? body.medicalId.trim().slice(0, 40) : undefined,
    points,
    registeredAt: prev?.registeredAt || nowIso,
    updatedAt: nowIso,
  };

  const next = [record, ...existing.filter((item) => item.id !== id)];
  writeRegistrationsStore(next);
  void upsertRegistrationToSupabase(record);
  res.status(201).json({ ok: true, registration: record });
});

app.post('/api/orders', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const id = typeof body.id === 'string' && body.id.trim()
    ? body.id.trim().slice(0, 50)
    : `HM-${Date.now().toString(36).toUpperCase()}`;
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
  const branchName = typeof body.branchName === 'string' ? body.branchName.trim().slice(0, 80) : '';
  if (!customerName || !branchName) {
    res.status(400).json({ error: 'بيانات الطلب غير مكتملة.' });
    return;
  }

  const order: StoredOrder = {
    id,
    createdAt: typeof body.createdAt === 'string' && body.createdAt.trim() ? body.createdAt.trim().slice(0, 50) : new Date().toISOString(),
    branchName,
    fulfillmentType: body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    customerName,
    customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone.trim().slice(0, 32) : '',
    area: typeof body.area === 'string' ? body.area.trim().slice(0, 80) : '',
    address: typeof body.address === 'string' ? body.address.trim().slice(0, 200) : '',
    landmark: typeof body.landmark === 'string' && body.landmark.trim() ? body.landmark.trim().slice(0, 120) : undefined,
    deliverySlot: body.deliverySlot === 'scheduled' ? 'scheduled' : 'instant',
    paymentMethod: body.paymentMethod === 'card' ? 'card' : 'cod',
    notes: typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 240) : undefined,
    itemsCount: typeof body.itemsCount === 'number' && Number.isFinite(body.itemsCount) ? Math.max(0, Math.round(body.itemsCount)) : 0,
    itemsSummary: Array.isArray(body.itemsSummary)
      ? body.itemsSummary.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 120)).slice(0, 40)
      : [],
    subtotalEgp: typeof body.subtotalEgp === 'number' && Number.isFinite(body.subtotalEgp) ? Math.max(0, body.subtotalEgp) : 0,
    deliveryFeeEgp: typeof body.deliveryFeeEgp === 'number' && Number.isFinite(body.deliveryFeeEgp) ? Math.max(0, body.deliveryFeeEgp) : 0,
    discountEgp: typeof body.discountEgp === 'number' && Number.isFinite(body.discountEgp) ? Math.max(0, body.discountEgp) : 0,
    totalEgp: typeof body.totalEgp === 'number' && Number.isFinite(body.totalEgp) ? Math.max(0, body.totalEgp) : 0,
    eta: typeof body.eta === 'string' ? body.eta.trim().slice(0, 50) : '30 دقيقة',
    stageIndex: typeof body.stageIndex === 'number' && Number.isFinite(body.stageIndex) ? Math.max(0, Math.min(3, Math.round(body.stageIndex))) : 0,
  };

  const existing = readOrdersStore();
  writeOrdersStore([order, ...existing.filter((item) => item.id !== id)]);
  res.status(201).json({ ok: true, order });
});

interface StoredScanRecord {
  id: string;
  scannedAt: string;
  mode: string;
  barcode?: string;
  profileId: string;
  profileName: string;
  allergiesSnapshot: string[];
  productName: string;
  brand: string;
  alertLevel: string;
  alertHeadline: string;
  syncedAt: string;
}

function readScanHistoryStore(): StoredScanRecord[] {
  try {
    ensureDataDir();
    assertInsideDataDir(SCAN_HISTORY_FILE);
    if (!fs.existsSync(SCAN_HISTORY_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(SCAN_HISTORY_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredScanRecord[]) : [];
  } catch {
    return [];
  }
}

function writeScanHistoryStore(items: StoredScanRecord[]) {
  ensureDataDir();
  assertInsideDataDir(SCAN_HISTORY_FILE);
  fs.writeFileSync(SCAN_HISTORY_FILE, JSON.stringify(items.slice(0, 1000), null, 2), 'utf8');
}

app.post('/api/scans/sync', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const id =
    typeof body.id === 'string' && body.id.trim()
      ? body.id.trim().slice(0, 80)
      : `scan-${crypto.randomUUID().slice(0, 10)}`;
  const resultObj =
    body.result && typeof body.result === 'object'
      ? (body.result as Record<string, unknown>)
      : {};
  const productName =
    typeof resultObj.productName === 'string' && resultObj.productName.trim()
      ? resultObj.productName.trim().slice(0, 160)
      : 'منتج مفحوص';

  const record: StoredScanRecord = {
    id,
    scannedAt:
      typeof body.scannedAt === 'string' && body.scannedAt.trim()
        ? body.scannedAt.trim().slice(0, 50)
        : new Date().toISOString(),
    mode: typeof body.mode === 'string' ? body.mode.slice(0, 20) : 'barcode',
    barcode:
      typeof body.barcode === 'string' && body.barcode.trim()
        ? body.barcode.trim().slice(0, 60)
        : undefined,
    profileId:
      typeof body.profileId === 'string' && body.profileId.trim()
        ? body.profileId.trim().slice(0, 80)
        : 'prof-primary',
    profileName:
      typeof body.profileName === 'string' && body.profileName.trim()
        ? body.profileName.trim().slice(0, 120)
        : 'عضو HEALTH MATCH',
    allergiesSnapshot: Array.isArray(body.allergiesSnapshot)
      ? body.allergiesSnapshot.filter(
          (a): a is string => typeof a === 'string' && VALID_ALLERGY_KEYS.has(a)
        )
      : [],
    productName,
    brand:
      typeof resultObj.brand === 'string' && resultObj.brand.trim()
        ? resultObj.brand.trim().slice(0, 120)
        : 'HEALTH MATCH',
    alertLevel:
      resultObj.alertLevel === 'red' || resultObj.alertLevel === 'orange'
        ? resultObj.alertLevel
        : 'safe',
    alertHeadline:
      typeof resultObj.alertHeadline === 'string'
        ? resultObj.alertHeadline.slice(0, 240)
        : '',
    syncedAt: new Date().toISOString(),
  };

  const existing = readScanHistoryStore();
  writeScanHistoryStore([record, ...existing.filter((item) => item.id !== id)]);
  void logActivityToSupabase({
    actionType: record.mode === 'ocr' ? 'ocr_scan' : 'product_scan',
    profileName: record.profileName,
    productName: record.productName,
    alertLevel: record.alertLevel,
    details: record.alertHeadline || 'مزامنة سجل فحص',
    createdAt: record.scannedAt,
  });
  res.status(201).json({ ok: true, scan: record });
});

app.post('/api/activity-logs', async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const actionType =
    typeof body.actionType === 'string' && body.actionType.trim()
      ? body.actionType.trim().slice(0, 60)
      : '';
  if (!actionType) {
    res.status(400).json({ error: 'نوع النشاط (actionType) مطلوب.' });
    return;
  }

  const outcome = await logActivityToSupabase({
    actionType,
    profileName: typeof body.profileName === 'string' ? body.profileName.trim() : undefined,
    productName: typeof body.productName === 'string' ? body.productName.trim() : undefined,
    alertLevel: typeof body.alertLevel === 'string' ? body.alertLevel.trim() : undefined,
    details: typeof body.details === 'string' ? body.details.trim() : undefined,
    createdAt: typeof body.createdAt === 'string' ? body.createdAt.trim() : undefined,
  });

  res.status(201).json({ ok: true, supabaseSynced: outcome.synced });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const registrations = readRegistrationsStore();
  const orders = readOrdersStore();
  const reports = readReportsStore();
  const promotions = readPromotionsStore();
  const subscriberCount = readPushSubscriptions().length;

  const totalRevenueEgp = orders.reduce((sum, ord) => sum + (Number(ord.totalEgp) || 0), 0);
  const totalPointsIssued = registrations.reduce((sum, reg) => sum + (Number(reg.points) || 0), 0);
  const activePromotions = promotions.filter((p) => p.active !== false).length;

  res.json({
    registrations,
    orders,
    reports,
    promotions,
    subscriberCount,
    summary: {
      totalRegistrations: registrations.length,
      totalOrders: orders.length,
      totalRevenueEgp,
      activePromotions,
      totalPromotions: promotions.length,
      totalReports: reports.length,
      totalPointsIssued,
    },
  });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const stageIndexRaw = Number(req.body?.stageIndex);
  if (!Number.isFinite(stageIndexRaw)) {
    res.status(400).json({ error: 'قيمة مرحلة الطلب غير صالحة.' });
    return;
  }
  const stageIndex = Math.max(0, Math.min(3, Math.round(stageIndexRaw)));
  const orders = readOrdersStore();
  const idx = orders.findIndex((item) => item.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'الطلب غير موجود.' });
    return;
  }
  const updated = { ...orders[idx], stageIndex };
  orders[idx] = updated;
  writeOrdersStore(orders);
  res.json({ ok: true, order: updated });
});

app.delete('/api/admin/registrations/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const registrations = readRegistrationsStore();
  const filtered = registrations.filter((item) => item.id !== id);
  if (filtered.length === registrations.length) {
    res.status(404).json({ error: 'سجل العضو غير موجود.' });
    return;
  }
  writeRegistrationsStore(filtered);
  res.json({ ok: true });
});

function getMissingLocalMusicTrackIds(tracks: StoredMusicTrack[]): string[] {
  const missing: string[] = [];
  for (const track of tracks) {
    if (!track.url.startsWith('/api/media/music/')) continue;
    const rawName = track.url.slice('/api/media/music/'.length).split('?')[0];
    const filename = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!filename) {
      missing.push(track.id);
      continue;
    }
    const filePath = path.resolve(BG_MUSIC_DIR, filename);
    if (!filePath.startsWith(BG_MUSIC_DIR + path.sep) || !fs.existsSync(filePath)) {
      missing.push(track.id);
    }
  }
  return missing;
}

app.get('/api/app-settings', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const supabase = getServerSupabaseClient();
  const localFallback = readLocalAppSettings();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (!error && data) {
        const row = data as Record<string, unknown>;
        // Supabase هي مصدر الحقيقة الوحيد — إذا كانت القائمة [] تُعاد [] كما هي دون إعادة تعبئة
        const tracks = Array.isArray(row.bg_music_tracks)
          ? normalizeMusicTracks(row.bg_music_tracks)
          : [];
        const activeTrackId =
          tracks.length === 0
            ? ''
            : typeof row.bg_music_active_id === 'string' &&
                tracks.some((t) => t.id === row.bg_music_active_id)
              ? row.bg_music_active_id
              : tracks[0].id;
        const resolved: StoredAppSettings = {
          id: 1,
          is_maintenance: Boolean(row.is_maintenance),
          maintenance_message:
            typeof row.maintenance_message === 'string' && row.maintenance_message.trim()
              ? row.maintenance_message.trim()
              : DEFAULT_MAINTENANCE_MESSAGE,
          default_language:
            typeof row.default_language === 'string'
              ? normalizeDefaultLanguage(row.default_language, localFallback.default_language)
              : localFallback.default_language || 'ar',
          bg_music_enabled:
            typeof row.bg_music_enabled === 'boolean'
              ? row.bg_music_enabled
              : localFallback.bg_music_enabled,
          bg_music_volume:
            typeof row.bg_music_volume === 'number'
              ? normalizeMusicVolume(row.bg_music_volume, localFallback.bg_music_volume)
              : localFallback.bg_music_volume,
          bg_music_active_id: activeTrackId,
          bg_music_tracks: tracks,
          ramadan_section_enabled:
            typeof row.ramadan_section_enabled === 'boolean'
              ? row.ramadan_section_enabled
              : localFallback.ramadan_section_enabled,
          new_year_section_enabled:
            typeof row.new_year_section_enabled === 'boolean'
              ? row.new_year_section_enabled
              : localFallback.new_year_section_enabled,
          logo_url:
            isSafeBrandLogoUrl(row.logo_url) !== undefined
              ? isSafeBrandLogoUrl(row.logo_url)
              : localFallback.logo_url,
          brand_name:
            sanitizeBrandingText(row.brand_name, 60) ?? localFallback.brand_name,
          app_slogan_ar:
            sanitizeBrandingText(row.app_slogan_ar, 180) ?? localFallback.app_slogan_ar,
          app_slogan_en:
            sanitizeBrandingText(row.app_slogan_en, 180) ?? localFallback.app_slogan_en,
          updatedAt: new Date().toISOString(),
        };
        const welcomeAudioUrl =
          typeof row.welcome_audio_url === 'string' && isSafeMusicTrackUrl(row.welcome_audio_url)
            ? row.welcome_audio_url.trim()
            : undefined;
        writeLocalAppSettings(resolved);
        res.json({
          ...resolved,
          ...(welcomeAudioUrl ? { welcome_audio_url: welcomeAudioUrl } : {}),
          missingMusicTrackIds: getMissingLocalMusicTrackIds(resolved.bg_music_tracks),
          storageSource: 'supabase',
          supabaseConfigured: true,
        });
        return;
      }

      res.json({
        ...localFallback,
        missingMusicTrackIds: getMissingLocalMusicTrackIds(localFallback.bg_music_tracks),
        storageSource: 'supabase',
        supabaseConfigured: true,
      });
      return;
    } catch {
      // Fallback safely to local cache on transient network issue
    }
  }

  res.json({
    ...localFallback,
    missingMusicTrackIds: getMissingLocalMusicTrackIds(localFallback.bg_music_tracks),
    storageSource: 'local',
    supabaseConfigured: Boolean(supabase),
  });
});

let appMusicBucketEnsured = false;

function extractSupabaseStorageObjectName(url: string, bucket: string): string | null {
  try {
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const rawName = url.slice(idx + marker.length).split('?')[0];
      const decoded = decodeURIComponent(rawName).replace(/[^a-zA-Z0-9._-]/g, '');
      return decoded || null;
    }
  } catch {
    return null;
  }
  return null;
}

app.post(
  '/api/admin/music/upload',
  requireAdmin,
  express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '16mb' }),
  async (req, res) => {
    let rawFilename = 'track.mp3';
    let buffer: Buffer;

    if (Buffer.isBuffer(req.body)) {
      const headerName = req.headers['x-music-filename'];
      const rawHeader = Array.isArray(headerName) ? headerName[0] : headerName;
      if (typeof rawHeader === 'string' && rawHeader.trim()) {
        try {
          rawFilename = decodeURIComponent(rawHeader).trim() || 'track.mp3';
        } catch {
          rawFilename = rawHeader.trim() || 'track.mp3';
        }
      }
      buffer = req.body;
    } else {
      const body = (req.body || {}) as { filename?: unknown; base64?: unknown };
      rawFilename = typeof body.filename === 'string' ? body.filename.trim() : 'track.mp3';
      const rawBase64 = typeof body.base64 === 'string' ? body.base64.trim() : '';

      if (!rawBase64) {
        res.status(400).json({ error: 'بيانات الملف الصوتي مطلوبة.' });
        return;
      }

      const base64Clean = rawBase64.replace(/^data:audio\/[a-zA-Z0-9.+-]+;base64,/, '');
      buffer = Buffer.from(base64Clean, 'base64');
    }

    if (!buffer.length || buffer.length > 15 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم الملف غير صالح أو يتجاوز الحد المسموح (15 ميجابايت).' });
      return;
    }

    const rawExt = path.extname(rawFilename).toLowerCase();
    const allowedExt = new Set(['.mp3', '.wav', '.ogg', '.m4a']);
    const finalExt = allowedExt.has(rawExt) ? rawExt : '.mp3';
    const safeBase =
      path
        .basename(rawFilename, path.extname(rawFilename))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 48) || 'music_track';
    const finalFilename = `${safeBase}_${Date.now()}${finalExt}`;
    const mimeByExt: Record<string, string> = {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.m4a': 'audio/mp4',
    };
    const uploadMime = mimeByExt[finalExt] || 'audio/mpeg';

    ensureDataDir();
    if (!fs.existsSync(BG_MUSIC_DIR)) {
      fs.mkdirSync(BG_MUSIC_DIR, { recursive: true });
    }
    const destPath = path.resolve(BG_MUSIC_DIR, finalFilename);
    if (!destPath.startsWith(BG_MUSIC_DIR + path.sep)) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }

    await fs.promises.writeFile(destPath, buffer);
    const localUrl = `/api/media/music/${finalFilename}`;

    // إذا كان Supabase Storage مهيأ، نرفع مباشرة ونُعيد رابط HTTPS العام الموثوق للهواتف
    const supabase = getServerSupabaseClient();
    if (supabase?.storage) {
      try {
        const storage = supabase.storage;
        if (!appMusicBucketEnsured) {
          await storage.createBucket('app-music', { public: true }).catch(() => {});
          appMusicBucketEnsured = true;
        }
        const { error: uploadError } = await storage.from('app-music').upload(finalFilename, buffer, {
          contentType: uploadMime,
          upsert: true,
        });
        if (!uploadError) {
          const { data: publicUrlData } = storage.from('app-music').getPublicUrl(finalFilename);
          if (publicUrlData?.publicUrl && publicUrlData.publicUrl.startsWith('http')) {
            res.json({ ok: true, url: publicUrlData.publicUrl, storage: 'supabase' });
            return;
          }
        }
      } catch {
        // Fallback safely to local URL endpoint
      }
    }

    res.json({ ok: true, url: localUrl, storage: 'local' });
  }
);

app.get('/api/media/music/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '').replace(/[^a-zA-Z0-9._-]/g, '');
  const ext = path.extname(filename).toLowerCase();
  const mimeByExt: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
  };
  const contentType = mimeByExt[ext];
  if (!filename || !contentType) {
    res.status(400).json({ error: 'ملف صوتي غير صالح.' });
    return;
  }
  const filePath = path.resolve(BG_MUSIC_DIR, filename);
  if (!filePath.startsWith(BG_MUSIC_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'الملف الصوتي غير موجود.' });
    return;
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath);
});

app.delete('/api/admin/music/tracks/:trackId', requireAdmin, async (req, res) => {
  const trackId = req.params.trackId?.trim();
  if (!trackId) {
    res.status(400).json({ error: 'معرف المقطع الصوتي مطلوب.' });
    return;
  }

  const supabase = getServerSupabaseClient();
  let currentSettings = readLocalAppSettings();

  if (supabase) {
    try {
      const { data: supaRow, error: readErr } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (readErr) {
        res.status(502).json({
          error: `تعذر قراءة قائمة الموسيقى من Supabase قبل الحذف: ${readErr.message}`,
        });
        return;
      }
      if (supaRow) {
        const r = supaRow as Record<string, unknown>;
        const supaTracks = Array.isArray(r.bg_music_tracks)
          ? normalizeMusicTracks(r.bg_music_tracks)
          : [];
        currentSettings = {
          ...currentSettings,
          is_maintenance: Boolean(r.is_maintenance),
          maintenance_message:
            typeof r.maintenance_message === 'string' && r.maintenance_message.trim()
              ? r.maintenance_message.trim()
              : currentSettings.maintenance_message,
          default_language:
            typeof r.default_language === 'string'
              ? normalizeDefaultLanguage(r.default_language, currentSettings.default_language)
              : currentSettings.default_language,
          bg_music_enabled:
            typeof r.bg_music_enabled === 'boolean'
              ? r.bg_music_enabled
              : currentSettings.bg_music_enabled,
          bg_music_volume:
            typeof r.bg_music_volume === 'number'
              ? normalizeMusicVolume(r.bg_music_volume, currentSettings.bg_music_volume)
              : currentSettings.bg_music_volume,
          bg_music_tracks: supaTracks,
          bg_music_active_id:
            typeof r.bg_music_active_id === 'string'
              ? r.bg_music_active_id
              : supaTracks[0]?.id || '',
          ramadan_section_enabled:
            typeof r.ramadan_section_enabled === 'boolean'
              ? r.ramadan_section_enabled
              : currentSettings.ramadan_section_enabled,
          new_year_section_enabled:
            typeof r.new_year_section_enabled === 'boolean'
              ? r.new_year_section_enabled
              : currentSettings.new_year_section_enabled,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
      res.status(502).json({ error: `فشل الاتصال بقاعدة بيانات Supabase: ${msg}` });
      return;
    }
  }

  const deletedTrack = currentSettings.bg_music_tracks.find((t) => t.id === trackId);
  const nextTracks = currentSettings.bg_music_tracks.filter((t) => t.id !== trackId);
  const nextActiveId =
    nextTracks.length === 0
      ? ''
      : currentSettings.bg_music_active_id === trackId
        ? nextTracks[0].id
        : nextTracks.some((t) => t.id === currentSettings.bg_music_active_id)
          ? currentSettings.bg_music_active_id
          : nextTracks[0].id;

  const nextSettings: StoredAppSettings = {
    ...currentSettings,
    bg_music_tracks: nextTracks,
    bg_music_active_id: nextActiveId,
    updatedAt: new Date().toISOString(),
  };

  if (supabase) {
    const { data: updatedRow, error: updateErr } = await supabase
      .from('app_settings')
      .update({
        bg_music_tracks: nextSettings.bg_music_tracks,
        bg_music_active_id: nextSettings.bg_music_active_id,
      })
      .eq('id', 1)
      .select('*')
      .maybeSingle();

    if (updateErr) {
      res.status(502).json({
        error: `فشل حذف المقطع من Supabase (تحقق من صلاحيات RLS): ${updateErr.message}`,
      });
      return;
    }

    if (!updatedRow) {
      const { error: upsertErr } = await supabase
        .from('app_settings')
        .upsert(
          {
            id: 1,
            is_maintenance: nextSettings.is_maintenance,
            maintenance_message: nextSettings.maintenance_message,
            default_language: nextSettings.default_language,
            bg_music_enabled: nextSettings.bg_music_enabled,
            bg_music_volume: nextSettings.bg_music_volume,
            bg_music_active_id: nextSettings.bg_music_active_id,
            bg_music_tracks: nextSettings.bg_music_tracks,
            ramadan_section_enabled: nextSettings.ramadan_section_enabled,
            new_year_section_enabled: nextSettings.new_year_section_enabled,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();
      if (upsertErr) {
        res.status(502).json({
          error: `تعذر حفظ التعديل في جدول app_settings على Supabase: ${upsertErr.message}`,
        });
        return;
      }
    }
  }

  // حذف الملف الفعلي من Supabase Storage أو المجلد المحلي إذا كان مرفوعاً
  let storageDeleted = false;
  if (deletedTrack?.url) {
    const supaObj = extractSupabaseStorageObjectName(deletedTrack.url, 'app-music');
    const localMatch = deletedTrack.url.startsWith('/api/media/music/')
      ? path.basename(deletedTrack.url).replace(/[^a-zA-Z0-9._-]/g, '')
      : null;
    const filenameToDelete = supaObj || localMatch;

    if (filenameToDelete) {
      if (supabase?.storage) {
        try {
          const { error: removeErr } = await supabase.storage
            .from('app-music')
            .remove([filenameToDelete]);
          if (!removeErr) {
            storageDeleted = true;
          }
        } catch {
          // Non-blocking storage cleanup
        }
      }
      try {
        const localFile = path.resolve(BG_MUSIC_DIR, filenameToDelete);
        if (localFile.startsWith(BG_MUSIC_DIR + path.sep) && fs.existsSync(localFile)) {
          fs.unlinkSync(localFile);
        }
      } catch {
        // Non-blocking local cleanup
      }
    }
  }

  writeLocalAppSettings(nextSettings);
  const responsePayload = {
    ...nextSettings,
    storageSource: supabase ? ('supabase' as const) : ('local' as const),
    supabaseConfigured: Boolean(supabase),
  };
  broadcastAppSettingsUpdate(responsePayload);
  res.json({ ok: true, storageDeleted, settings: responsePayload });
});

async function handleAdminUpdateAppSettings(req: express.Request, res: express.Response) {
  const existingLocal = readLocalAppSettings();
  const body = (req.body || {}) as {
    is_maintenance?: unknown;
    maintenance_message?: unknown;
    default_language?: unknown;
    bg_music_enabled?: unknown;
    bg_music_volume?: unknown;
    bg_music_active_id?: unknown;
    bg_music_tracks?: unknown;
    ramadan_section_enabled?: unknown;
    new_year_section_enabled?: unknown;
    logo_url?: unknown;
    brand_name?: unknown;
    app_slogan_ar?: unknown;
    app_slogan_en?: unknown;
  };

  const nextMaintenance =
    typeof body.is_maintenance === 'boolean'
      ? body.is_maintenance
      : existingLocal.is_maintenance;

  const rawMessage =
    typeof body.maintenance_message === 'string'
      ? body.maintenance_message.trim().slice(0, 600)
      : '';
  const maintenanceMessage = rawMessage || existingLocal.maintenance_message || DEFAULT_MAINTENANCE_MESSAGE;
  const defaultLanguage = normalizeDefaultLanguage(
    body.default_language,
    existingLocal.default_language || 'ar'
  );
  const bgMusicEnabled =
    typeof body.bg_music_enabled === 'boolean'
      ? body.bg_music_enabled
      : existingLocal.bg_music_enabled;
  const bgMusicVolume =
    body.bg_music_volume !== undefined
      ? normalizeMusicVolume(body.bg_music_volume, existingLocal.bg_music_volume)
      : existingLocal.bg_music_volume;
  const bgMusicTracks =
    body.bg_music_tracks !== undefined
      ? normalizeMusicTracks(body.bg_music_tracks)
      : existingLocal.bg_music_tracks;
  const requestedActiveId =
    typeof body.bg_music_active_id === 'string' ? body.bg_music_active_id.trim() : '';
  const bgMusicActiveId =
    bgMusicTracks.length === 0
      ? ''
      : requestedActiveId && bgMusicTracks.some((t) => t.id === requestedActiveId)
        ? requestedActiveId
        : bgMusicTracks.some((t) => t.id === existingLocal.bg_music_active_id)
          ? existingLocal.bg_music_active_id
          : bgMusicTracks[0].id;
  const ramadanSectionEnabled =
    typeof body.ramadan_section_enabled === 'boolean'
      ? body.ramadan_section_enabled
      : existingLocal.ramadan_section_enabled;
  const newYearSectionEnabled =
    typeof body.new_year_section_enabled === 'boolean'
      ? body.new_year_section_enabled
      : existingLocal.new_year_section_enabled;

  const nextLogoUrl =
    body.logo_url === '' || body.logo_url === null
      ? undefined
      : body.logo_url !== undefined
        ? isSafeBrandLogoUrl(body.logo_url)
        : existingLocal.logo_url;
  const nextBrandName =
    body.brand_name === '' || body.brand_name === null
      ? undefined
      : body.brand_name !== undefined
        ? sanitizeBrandingText(body.brand_name, 60)
        : existingLocal.brand_name;
  const nextSloganAr =
    body.app_slogan_ar === '' || body.app_slogan_ar === null
      ? undefined
      : body.app_slogan_ar !== undefined
        ? sanitizeBrandingText(body.app_slogan_ar, 180)
        : existingLocal.app_slogan_ar;
  const nextSloganEn =
    body.app_slogan_en === '' || body.app_slogan_en === null
      ? undefined
      : body.app_slogan_en !== undefined
        ? sanitizeBrandingText(body.app_slogan_en, 180)
        : existingLocal.app_slogan_en;

  const nextSettings: StoredAppSettings = {
    id: 1,
    is_maintenance: nextMaintenance,
    maintenance_message: maintenanceMessage,
    default_language: defaultLanguage,
    bg_music_enabled: bgMusicEnabled,
    bg_music_volume: bgMusicVolume,
    bg_music_active_id: bgMusicActiveId,
    bg_music_tracks: bgMusicTracks,
    ramadan_section_enabled: ramadanSectionEnabled,
    new_year_section_enabled: newYearSectionEnabled,
    ...(nextLogoUrl ? { logo_url: nextLogoUrl } : {}),
    ...(nextBrandName ? { brand_name: nextBrandName } : {}),
    ...(nextSloganAr ? { app_slogan_ar: nextSloganAr } : {}),
    ...(nextSloganEn ? { app_slogan_en: nextSloganEn } : {}),
    updatedAt: new Date().toISOString(),
  };

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      const fullPayload: Record<string, unknown> = {
        is_maintenance: nextSettings.is_maintenance,
        maintenance_message: nextSettings.maintenance_message,
        default_language: nextSettings.default_language,
        bg_music_enabled: nextSettings.bg_music_enabled,
        bg_music_volume: nextSettings.bg_music_volume,
        bg_music_active_id: nextSettings.bg_music_active_id,
        bg_music_tracks: nextSettings.bg_music_tracks,
        ramadan_section_enabled: nextSettings.ramadan_section_enabled,
        new_year_section_enabled: nextSettings.new_year_section_enabled,
        logo_url: nextSettings.logo_url || null,
        brand_name: nextSettings.brand_name || null,
        app_slogan_ar: nextSettings.app_slogan_ar || null,
        app_slogan_en: nextSettings.app_slogan_en || null,
      };
      let { data: updatedRow, error: updateError } = await supabase
        .from('app_settings')
        .update(fullPayload)
        .eq('id', 1)
        .select('*')
        .maybeSingle();

      // في حال عدم إضافة الأعمدة الاختيارية بعد في جدول Supabase، نحفظ الأعمدة الأساسية بأمان
      if (updateError && (updateError.code === '42703' || updateError.message.includes('column'))) {
        const retry = await supabase
          .from('app_settings')
          .update({
            is_maintenance: nextSettings.is_maintenance,
            maintenance_message: nextSettings.maintenance_message,
          })
          .eq('id', 1)
          .select('id, is_maintenance, maintenance_message')
          .maybeSingle();
        updatedRow = retry.data;
        updateError = retry.error;
      }

      if (updateError) {
        res.status(502).json({
          error: `تعذر تحديث جدول app_settings في Supabase: ${updateError.message}`,
        });
        return;
      }

      if (!updatedRow) {
        let { data: insertedRow, error: upsertError } = await supabase
          .from('app_settings')
          .upsert({ id: 1, ...fullPayload }, { onConflict: 'id' })
          .select('*')
          .single();

        if (upsertError && (upsertError.code === '42703' || upsertError.message.includes('column'))) {
          const retryUpsert = await supabase
            .from('app_settings')
            .upsert(
              {
                id: 1,
                is_maintenance: nextSettings.is_maintenance,
                maintenance_message: nextSettings.maintenance_message,
              },
              { onConflict: 'id' }
            )
            .select('id, is_maintenance, maintenance_message')
            .single();
          insertedRow = retryUpsert.data;
          upsertError = retryUpsert.error;
        }

        if (upsertError || !insertedRow) {
          res.status(502).json({
            error: `تعذر حفظ الصف رقم 1 في جدول app_settings في Supabase: ${upsertError?.message || 'خطأ غير معروف'}`,
          });
          return;
        }
      }

      writeLocalAppSettings(nextSettings);
      const responsePayload = {
        ...nextSettings,
        storageSource: 'supabase' as const,
        supabaseConfigured: true,
      };
      broadcastAppSettingsUpdate(responsePayload);
      res.json({ ok: true, settings: responsePayload });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر الاتصال بقاعدة بيانات Supabase.';
      res.status(502).json({ error: `تعذر تحديث Supabase: ${message}` });
      return;
    }
  }

  writeLocalAppSettings(nextSettings);
  const responsePayload = {
    ...nextSettings,
    storageSource: 'local' as const,
    supabaseConfigured: false,
  };
  broadcastAppSettingsUpdate(responsePayload);
  res.json({ ok: true, settings: responsePayload });
}

app.patch('/api/admin/app-settings', requireAdmin, handleAdminUpdateAppSettings);
app.put('/api/admin/app-settings', requireAdmin, handleAdminUpdateAppSettings);

// Secure Brand Logo Upload & Serving
const ALLOWED_LOGO_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

app.get('/api/media/logo/:filename', (req, res) => {
  const filename = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9._-]+\.(png|jpg|webp)$/i.test(filename) || filename.includes('..')) {
    res.status(400).json({ error: 'اسم ملف الشعار غير صالح' });
    return;
  }
  const fullPath = path.resolve(BRAND_LOGO_DIR, filename);
  if (!fullPath.startsWith(BRAND_LOGO_DIR + path.sep) || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'ملف الشعار غير موجود' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(fullPath);
});

app.post('/api/admin/upload-logo', requireAdmin, async (req, res) => {
  try {
    const body = (req.body || {}) as { dataUrl?: unknown };
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'يرجى رفع صورة بصيغة PNG أو JPG أو WEBP صالحة.' });
      return;
    }
    const mimeType = match[1].toLowerCase();
    const ext = ALLOWED_LOGO_MIME[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'صيغة الصورة غير مدعومة.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'حجم صورة اللوجو يجب ألا يتجاوز 3 ميجابايت.' });
      return;
    }

    const fileName = `logo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    // Try Supabase Storage first if available
    const supabase = getServerSupabaseClient();
    if (supabase) {
      const storageBuckets = ['branding', 'app-media', 'media'];
      for (const bucket of storageBuckets) {
        try {
          const { error: uploadErr } = await supabase.storage
            .from(bucket)
            .upload(`logos/${fileName}`, buffer, {
              contentType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
              upsert: true,
            });
          if (!uploadErr) {
            const { data: pub } = supabase.storage.from(bucket).getPublicUrl(`logos/${fileName}`);
            if (pub?.publicUrl) {
              res.json({ ok: true, logo_url: pub.publicUrl, storage: 'supabase' });
              return;
            }
          }
        } catch {
          // Continue to local fallback
        }
      }
    }

    // Reliable local media persistence fallback
    ensureDataDir();
    if (!fs.existsSync(BRAND_LOGO_DIR)) {
      fs.mkdirSync(BRAND_LOGO_DIR, { recursive: true });
    }
    const targetPath = path.resolve(BRAND_LOGO_DIR, fileName);
    assertInsideDataDir(targetPath);
    fs.writeFileSync(targetPath, buffer);
    res.json({ ok: true, logo_url: `/api/media/logo/${fileName}`, storage: 'local' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'تعذر حفظ صورة اللوجو.';
    res.status(500).json({ error: message });
  }
});

// ---- Seasonal Offers Store & Endpoints (رمضان + رأس السنة والكريسماس — جدول seasonal_offers) ----
interface StoredSeasonalOffer {
  id: string;
  season_type: 'ramadan' | 'new_year';
  title: string;
  description: string;
  category: string;
  category_label: string;
  original_price: number;
  discounted_price: number;
  discount_percent: number;
  allergens: string[];
  sugar_free: boolean;
  diabetic_friendly: boolean;
  available_branches: string[];
  image_url: string;
  is_bundle: boolean;
  bundle_items?: string[];
  unit?: string;
  active: boolean;
  created_at: string;
  updated_at?: string;
}

const SEASONAL_CAT_LABEL_MAP: Record<string, string> = {
  dates: 'التمور',
  yamish: 'ياميش رمضان',
  juices: 'العصائر الطبيعية',
  suhoor_dairy: 'منتجات الألبان والسحور',
  gluten_sugar_free: 'بدائل بدون جلوتين ولاكتوز وسكر',
  healthy_basket: 'كرتونة رمضان الصحية',
  chocolates_sweets: 'الحلويات والشوكولاتة',
  bakery_cakes: 'الكيك والمخبوزات',
  nuts_snacks: 'المكسرات والتسالي',
  hot_drinks: 'المشروبات الساخنة',
  healthy_box: 'بوكس احتفالات رأس السنة الصحي',
};

const DEFAULT_SEASONAL_OFFERS_SEED: StoredSeasonalOffer[] = [
  {
    id: 'ram-dates-medjool',
    season_type: 'ramadan',
    title: 'تمر مجدول سيوة فاخر خالٍ من الإضافات (1 كجم)',
    description:
      'تمور سيوة الطبيعية المنتقاة بعناية بدون سكر مضاف أو مواد حافظة، خالية تماماً من مسببات الحساسية الشائعة.',
    category: 'dates',
    category_label: 'التمور',
    original_price: 195,
    discounted_price: 145,
    discount_percent: 26,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع سيدي جابر (مِني)', 'فرع الرحاب'],
    image_url: '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg',
    is_bundle: false,
    unit: 'عبوة 1 كجم',
    active: true,
    created_at: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'ram-yamish-nuts',
    season_type: 'ramadan',
    title: 'تشكيلة ياميش رمضان ومكسرات محمصة بدون ملح (500 جم)',
    description:
      'لوز وبندق وعين جمل وتين مجفف ومشمشية طبيعية لتحضير الخشاف والحلويات الرمضانية.',
    category: 'yamish',
    category_label: 'ياميش رمضان',
    original_price: 280,
    discounted_price: 210,
    discount_percent: 25,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: false,
    available_branches: ['فرع فلمنج', 'فرع ستانلي', 'فرع طنطا'],
    image_url: '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg',
    is_bundle: false,
    unit: 'عبوة 500 جم',
    active: true,
    created_at: '2026-12-01T09:50:00.000Z',
  },
  {
    id: 'ram-hibiscus-carob',
    season_type: 'ramadan',
    title: 'باقة عصائر رمضان الطبيعية (كركديه + خروب بدون سكر مضاف)',
    description:
      'مشروبات رمضانية منعشة محضرة من خلاصة الكركديه الأسواني والخروب الطبيعي بدون سكر أبيض أو ألوان صناعية.',
    category: 'juices',
    category_label: 'العصائر الطبيعية',
    original_price: 140,
    discounted_price: 99,
    discount_percent: 29,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/ramadan_juices_natural_1796939318296.jpg',
    is_bundle: false,
    unit: '2 زجاجة × 1 لتر',
    active: true,
    created_at: '2026-12-01T09:40:00.000Z',
  },
  {
    id: 'ram-suhoor-lactose-free',
    season_type: 'ramadan',
    title: 'باقة السحور الخفيف (حليب شوفان + زبادي خالي من اللاكتوز)',
    description:
      'سحور متكامل لطيف على المعدة وخالٍ تماماً من سكر اللاكتوز والجلوتين والمكسرات لضمان راحة الصيام.',
    category: 'suhoor_dairy',
    category_label: 'منتجات الألبان والسحور',
    original_price: 165,
    discounted_price: 125,
    discount_percent: 24,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع الإبراهيمية', 'فرع سيتي سكوير'],
    image_url: '/src/assets/images/ramadan_suhoor_dairy_1796939318995.jpg',
    is_bundle: false,
    unit: 'باقة سحور عائلية',
    active: true,
    created_at: '2026-12-01T09:30:00.000Z',
  },
  {
    id: 'ram-suhoor-white-cheese',
    season_type: 'ramadan',
    title: 'طبق سحور جبنة فيتا طبيعية بالزيتون وزيت الزيتون',
    description:
      'جبنة بيضاء قليلة الملح غنية بالكالسيوم (تحتوي على ألبان طبيعية وبروتين الحليب).',
    category: 'suhoor_dairy',
    category_label: 'منتجات الألبان والسحور',
    original_price: 130,
    discounted_price: 95,
    discount_percent: 27,
    allergens: ['lactose'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع العجمي ستار', 'فرع الهانوفيل', 'فرع دمنهور (الأندلس)'],
    image_url: '/src/assets/images/ramadan_suhoor_dairy_1796939318995.jpg',
    is_bundle: false,
    unit: 'عبوة 500 جم',
    active: true,
    created_at: '2026-12-01T09:20:00.000Z',
  },
  {
    id: 'ram-gf-sweets',
    season_type: 'ramadan',
    title: 'حلوى كرات التمر واللوز الخالية من الجلوتين والسكر',
    description:
      'بديل صحي لحلويات رمضان محضر بدون دقيق قمح أو سكر مكرر — يحتوي على اللوز والفستق.',
    category: 'gluten_sugar_free',
    category_label: 'البدائل الخالية من الجلوتين والسكر',
    original_price: 220,
    discounted_price: 165,
    discount_percent: 25,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع ستانلي', 'فرع الرحاب'],
    image_url: '/src/assets/images/ramadan_glutenfree_sweets_1796939319381.jpg',
    is_bundle: false,
    unit: 'علبة 400 جم',
    active: true,
    created_at: '2026-12-01T09:10:00.000Z',
  },
  {
    id: 'ram-healthy-basket',
    season_type: 'ramadan',
    title: 'كرتونة رمضان الصحية المعتمدة (آمنة للحساسية والسكري)',
    description:
      'كرتونة متكاملة منتقاة بعناية لتكون خالية من الجلوتين واللاكتوز والمكسرات والصويا والبيض والسكر المضاف.',
    category: 'healthy_basket',
    category_label: 'كرتونة رمضان الصحية',
    original_price: 690,
    discounted_price: 499,
    discount_percent: 28,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/ramadan_healthy_basket_1796939320334.jpg',
    is_bundle: true,
    bundle_items: [
      'تمر سيوة طبيعي فاخر خالٍ من المواد الحافظة (750 جم)',
      'شوفان عضوي معتمد خالٍ من الجلوتين (500 جم)',
      'زيت زيتون بكر ممتاز معصور على البارد (250 مل)',
      'أعشاب رمضانية وكركديه طبيعي بدون سكر مضاف',
      'مربى فواكه دايت مناسبة لمرضى السكري والحساسية',
    ],
    unit: 'كرتونة 5 أصناف صحية',
    active: true,
    created_at: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'ny-dark-chocolate-sf',
    season_type: 'new_year',
    title: 'ترافل شوكولاتة داكنة 75% كاكاو خالية من السكر واللاكتوز',
    description:
      'شوكولاتة داكنة فاخرة للاحتفال برأس السنة بدون حليب أو جلوتين أو سكر مضاف.',
    category: 'chocolates_sweets',
    category_label: 'الحلويات والشوكولاتة',
    original_price: 240,
    discounted_price: 175,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع سيتي سكوير', 'فرع الرحاب'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 300 جم',
    active: true,
    created_at: '2026-12-01T08:50:00.000Z',
  },
  {
    id: 'ny-praline-milk-nuts',
    season_type: 'new_year',
    title: 'علبة برالين الكريسماس بالشوكولاتة والحليب والبندق',
    description:
      'تشكيلة شوكولاتة احتفالية تقليدية غنية بحشوة البندق المحمص وكريمة الحليب.',
    category: 'chocolates_sweets',
    category_label: 'الحلويات والشوكولاتة',
    original_price: 290,
    discounted_price: 215,
    discount_percent: 26,
    allergens: ['lactose', 'nuts'],
    sugar_free: false,
    diabetic_friendly: false,
    available_branches: ['فرع فلمنج', 'فرع ستانلي', 'فرع بدر'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 350 جم',
    active: true,
    created_at: '2026-12-01T08:40:00.000Z',
  },
  {
    id: 'ny-gf-gingerbread',
    season_type: 'new_year',
    title: 'كوكيز الزنجبيل الشتوي الخالي من الجلوتين والبيض والسكر',
    description:
      'بسكويت احتفالي متبل بالقرفة والزنجبيل بدقيق الأرز والشوفان المعتمد خالياً من الجلوتين واللاكتوز.',
    category: 'bakery_cakes',
    category_label: 'الكيك والمخبوزات',
    original_price: 185,
    discounted_price: 135,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع النصر', 'فرع طوسون'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 250 جم',
    active: true,
    created_at: '2026-12-01T08:30:00.000Z',
  },
  {
    id: 'ny-classic-winter-cake',
    season_type: 'new_year',
    title: 'كيك الفواكه الشتوي الكلاسيكي بالزبدة والقمح والبيض',
    description:
      'كيك احتفالي تقليدي بالزبيب والتوابل الشتوية محضر بدقيق القمح الفاخر والبيض والزبدة.',
    category: 'bakery_cakes',
    category_label: 'الكيك والمخبوزات',
    original_price: 260,
    discounted_price: 195,
    discount_percent: 25,
    allergens: ['gluten', 'lactose', 'eggs'],
    sugar_free: false,
    diabetic_friendly: false,
    available_branches: ['فرع الإبراهيمية', 'فرع طنطا', 'فرع دمياط'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'قالب 600 جم',
    active: true,
    created_at: '2026-12-01T08:20:00.000Z',
  },
  {
    id: 'ny-hot-cocoa-oat',
    season_type: 'new_year',
    title: 'هوت شوكليت دافئ بالشوفان والقرفة بدون سكر + بذور قرع',
    description:
      'مشروب شتوي دافئ خالٍ من اللاكتوز والمكسرات والجلوتين، مثالي لليالي رأس السنة.',
    category: 'hot_drinks',
    category_label: 'المشروبات الساخنة',
    original_price: 160,
    discounted_price: 115,
    discount_percent: 28,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/newyear_hot_drinks_nuts_1796939339430.jpg',
    is_bundle: false,
    unit: 'عبوة 350 جم + بذور',
    active: true,
    created_at: '2026-12-01T08:10:00.000Z',
  },
  {
    id: 'ny-roasted-nuts-mix',
    season_type: 'new_year',
    title: 'ميكس مكسرات رأس السنة المحمصة (لوز وعين جمل وبندق)',
    description:
      'مكسرات طبيعية غير مملحة مناسبة للضيافة والتسالي الشتوية (تحتوي على مكسرات شجرية).',
    category: 'nuts_snacks',
    category_label: 'المكسرات والتسالي',
    original_price: 310,
    discounted_price: 235,
    discount_percent: 24,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع أمواج', 'فرع مرسى مطروح'],
    image_url: '/src/assets/images/newyear_hot_drinks_nuts_1796939339430.jpg',
    is_bundle: false,
    unit: 'عبوة 450 جم',
    active: true,
    created_at: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'ny-healthy-box',
    season_type: 'new_year',
    title: 'بوكس احتفالات رأس السنة الصحي (خالي من المكسرات والجلوتين واللاكتوز)',
    description:
      'صندوق هدايا شتوي فاخر آمن لمرضى الحساسية والسكري ببدائل احتفالية مختارة بعناية.',
    category: 'healthy_box',
    category_label: 'بوكس احتفالات رأس السنة الصحي',
    original_price: 640,
    discounted_price: 465,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/newyear_healthy_box_1796939339298.jpg',
    is_bundle: true,
    bundle_items: [
      'بسكويت احتفالي خالٍ من الجلوتين والبيض والمكسرات',
      'ألواح شوكولاتة داكنة 70% كاكاو خالية من اللاكتوز والسكر',
      'علبة شاي أعشاب شتوي دافئ بالقرفة والنعناع',
      'برطمانات بذور قرع ودوّار شمس وشيا بديل آمن للمكسرات',
    ],
    unit: 'بوكس 4 أصناف احتفالية',
    active: true,
    created_at: '2026-12-01T07:50:00.000Z',
  },
];

function sanitizeSeasonalImage(raw: unknown, seasonType: 'ramadan' | 'new_year'): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) {
      return !trimmed.includes('..') ? trimmed : DEFAULT_SEASONAL_OFFERS_SEED[0].image_url;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
    } catch {
      // Fall back below
    }
  }
  return seasonType === 'ramadan'
    ? '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg'
    : '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg';
}

function readLocalSeasonalOffers(): StoredSeasonalOffer[] {
  ensureDataDir();
  assertInsideDataDir(SEASONAL_OFFERS_FILE);
  if (!fs.existsSync(SEASONAL_OFFERS_FILE)) {
    fs.writeFileSync(
      SEASONAL_OFFERS_FILE,
      JSON.stringify(DEFAULT_SEASONAL_OFFERS_SEED, null, 2),
      'utf-8'
    );
    return DEFAULT_SEASONAL_OFFERS_SEED;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SEASONAL_OFFERS_FILE, 'utf-8'));
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as StoredSeasonalOffer[])
      : DEFAULT_SEASONAL_OFFERS_SEED;
  } catch {
    return DEFAULT_SEASONAL_OFFERS_SEED;
  }
}

function writeLocalSeasonalOffers(offers: StoredSeasonalOffer[]) {
  ensureDataDir();
  assertInsideDataDir(SEASONAL_OFFERS_FILE);
  fs.writeFileSync(SEASONAL_OFFERS_FILE, JSON.stringify(offers, null, 2), 'utf-8');
}

function broadcastSeasonalOffersUpdate() {
  const ssePayload = `event: seasonal_offers_updated\ndata: ${JSON.stringify({ updatedAt: new Date().toISOString() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function normalizeIncomingOfferPayload(
  body: Record<string, unknown>,
  existing?: StoredSeasonalOffer
): StoredSeasonalOffer | null {
  const seasonType: 'ramadan' | 'new_year' =
    body.season_type === 'new_year' || body.season_type === 'ramadan'
      ? body.season_type
      : existing?.season_type || 'ramadan';
  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 180)
      : existing?.title || '';
  if (!title) return null;

  const originalPrice = Math.max(
    1,
    Number(body.original_price ?? existing?.original_price ?? 100) || 100
  );
  const discountedPrice = Math.max(
    1,
    Math.min(
      originalPrice,
      Number(body.discounted_price ?? existing?.discounted_price ?? originalPrice) || originalPrice
    )
  );
  const discountPercent = Math.max(
    0,
    Math.min(95, Math.round(((originalPrice - discountedPrice) / originalPrice) * 100))
  );
  const category =
    typeof body.category === 'string' && body.category.trim()
      ? body.category.trim().slice(0, 60)
      : existing?.category || (seasonType === 'ramadan' ? 'dates' : 'chocolates_sweets');
  const categoryLabel =
    typeof body.category_label === 'string' && body.category_label.trim()
      ? body.category_label.trim().slice(0, 80)
      : SEASONAL_CAT_LABEL_MAP[category] || existing?.category_label || 'عروض موسمية';
  const allergens = Array.isArray(body.allergens)
    ? body.allergens.filter((a): a is string => typeof a === 'string' && VALID_ALLERGY_KEYS.has(a))
    : existing?.allergens || [];
  const availableBranches = Array.isArray(body.available_branches)
    ? body.available_branches
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim().slice(0, 80))
        .slice(0, 24)
    : existing?.available_branches || ['جميع الفروع الـ 24'];
  const bundleItems = Array.isArray(body.bundle_items)
    ? body.bundle_items
        .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        .map((b) => b.trim().slice(0, 140))
        .slice(0, 12)
    : existing?.bundle_items;

  return {
    id: existing?.id || `so-${seasonType}-${crypto.randomUUID().slice(0, 8)}`,
    season_type: seasonType,
    title,
    description:
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 500)
        : existing?.description || '',
    category,
    category_label: categoryLabel,
    original_price: Math.round(originalPrice),
    discounted_price: Math.round(discountedPrice),
    discount_percent: discountPercent,
    allergens,
    sugar_free:
      typeof body.sugar_free === 'boolean' ? body.sugar_free : existing?.sugar_free ?? false,
    diabetic_friendly:
      typeof body.diabetic_friendly === 'boolean'
        ? body.diabetic_friendly
        : existing?.diabetic_friendly ?? Boolean(body.sugar_free),
    available_branches:
      availableBranches.length > 0 ? availableBranches : ['جميع الفروع الـ 24'],
    image_url: sanitizeSeasonalImage(body.image_url ?? existing?.image_url, seasonType),
    is_bundle: typeof body.is_bundle === 'boolean' ? body.is_bundle : existing?.is_bundle ?? false,
    bundle_items: bundleItems,
    unit:
      typeof body.unit === 'string' && body.unit.trim()
        ? body.unit.trim().slice(0, 60)
        : existing?.unit,
    active: typeof body.active === 'boolean' ? body.active : existing?.active ?? true,
    created_at: existing?.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

app.get('/api/seasonal-offers', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const seasonParam =
    req.query.season === 'ramadan' || req.query.season === 'new_year'
      ? req.query.season
      : undefined;
  const includeInactive = req.query.includeInactive === '1';

  const localOffers = readLocalSeasonalOffers();
  const supabase = getServerSupabaseClient();
  let offers = localOffers;
  let storageSource: 'supabase' | 'local' = 'local';

  if (supabase) {
    try {
      let query = supabase
        .from('seasonal_offers')
        .select('*')
        .order('created_at', { ascending: false });
      if (seasonParam) {
        query = query.eq('season_type', seasonParam);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        const parsed = data
          .map((row) => normalizeIncomingOfferPayload(row as Record<string, unknown>))
          .filter((item): item is StoredSeasonalOffer => Boolean(item));
        if (parsed.length > 0) {
          offers = parsed;
          storageSource = 'supabase';
        }
      }
    } catch {
      // Fall back gracefully to local store
    }
  }

  const filtered = offers.filter((offer) => {
    if (seasonParam && offer.season_type !== seasonParam) return false;
    if (!includeInactive && offer.active === false) return false;
    return true;
  });

  res.json({
    offers: filtered,
    storageSource,
    supabaseConfigured: Boolean(supabase),
  });
});

app.post('/api/admin/seasonal-offers', requireAdmin, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const offer = normalizeIncomingOfferPayload(body);
  if (!offer) {
    res.status(400).json({ error: 'يرجى إدخال اسم المنتج وتفاصيل العرض الموسمي.' });
    return;
  }

  const existing = readLocalSeasonalOffers();
  writeLocalSeasonalOffers([offer, ...existing.filter((item) => item.id !== offer.id)]);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('seasonal_offers').upsert(offer, { onConflict: 'id' });
      if (offer.season_type === 'ramadan') {
        await supabase.from('ramadan_offers').upsert(offer, { onConflict: 'id' });
      }
    } catch {
      // Local store remains authoritative if table isn't provisioned yet
    }
  }

  broadcastSeasonalOffersUpdate();
  res.status(201).json({ ok: true, offer });
});

app.patch('/api/admin/seasonal-offers/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const existingList = readLocalSeasonalOffers();
  const idx = existingList.findIndex((item) => item.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'العرض الموسمي غير موجود.' });
    return;
  }

  const updated = normalizeIncomingOfferPayload(
    (req.body || {}) as Record<string, unknown>,
    existingList[idx]
  );
  if (!updated) {
    res.status(400).json({ error: 'بيانات العرض غير صالحة.' });
    return;
  }

  existingList[idx] = updated;
  writeLocalSeasonalOffers(existingList);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('seasonal_offers').upsert(updated, { onConflict: 'id' });
      if (updated.season_type === 'ramadan') {
        await supabase.from('ramadan_offers').upsert(updated, { onConflict: 'id' });
      }
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastSeasonalOffersUpdate();
  res.json({ ok: true, offer: updated });
});

app.delete('/api/admin/seasonal-offers/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const existingList = readLocalSeasonalOffers();
  const target = existingList.find((item) => item.id === id);
  if (!target) {
    res.status(404).json({ error: 'العرض الموسمي غير موجود.' });
    return;
  }

  writeLocalSeasonalOffers(existingList.filter((item) => item.id !== id));

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('seasonal_offers').delete().eq('id', id);
      if (target.season_type === 'ramadan') {
        await supabase.from('ramadan_offers').delete().eq('id', id);
      }
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastSeasonalOffersUpdate();
  res.json({ ok: true });
});

// ---- Video Advertisements Management & Fast Streaming Endpoints ----

interface StoredVideoAd {
  id: string;
  title: string;
  sponsorName: string;
  description: string;
  videoUrl: string;
  posterUrl?: string;
  promoCode?: string;
  brandId?: string;
  safeForAllergies: string[];
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

function readLocalVideoAds(): StoredVideoAd[] {
  ensureDataDir();
  assertInsideDataDir(VIDEO_ADS_FILE);
  if (!fs.existsSync(VIDEO_ADS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(VIDEO_ADS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredVideoAd[]) : [];
  } catch {
    return [];
  }
}

function writeLocalVideoAds(ads: StoredVideoAd[]) {
  ensureDataDir();
  assertInsideDataDir(VIDEO_ADS_FILE);
  fs.writeFileSync(VIDEO_ADS_FILE, JSON.stringify(ads, null, 2), 'utf-8');
}

function broadcastVideoAdsUpdate() {
  const ssePayload = `event: video_ads_updated\ndata: ${JSON.stringify({ updatedAt: new Date().toISOString() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
    } catch {
      sseClients.delete(client);
    }
  }
}

let appVideosBucketEnsured = false;

app.post(
  '/api/admin/videos/upload',
  requireAdmin,
  express.raw({ type: ['video/*', 'application/octet-stream'], limit: '42mb' }),
  async (req, res) => {
    let rawFilename = 'ad-video.mp4';
    let buffer: Buffer;

    if (Buffer.isBuffer(req.body)) {
      const headerName = req.headers['x-video-filename'];
      const rawHeader = Array.isArray(headerName) ? headerName[0] : headerName;
      if (typeof rawHeader === 'string' && rawHeader.trim()) {
        try {
          rawFilename = decodeURIComponent(rawHeader).trim() || 'ad-video.mp4';
        } catch {
          rawFilename = rawHeader.trim() || 'ad-video.mp4';
        }
      }
      buffer = req.body;
    } else {
      const body = (req.body || {}) as { filename?: unknown; base64?: unknown };
      rawFilename = typeof body.filename === 'string' ? body.filename.trim() : 'ad-video.mp4';
      const rawBase64 = typeof body.base64 === 'string' ? body.base64.trim() : '';
      if (!rawBase64) {
        res.status(400).json({ error: 'بيانات ملف الفيديو مطلوبة.' });
        return;
      }
      const cleaned = rawBase64.replace(/^data:video\/[a-zA-Z0-9.+-]+;base64,/, '');
      buffer = Buffer.from(cleaned, 'base64');
    }

    if (!buffer.length || buffer.length > 40 * 1024 * 1024) {
      res.status(400).json({
        error: 'حجم ملف الفيديو غير صالح أو يتجاوز الحد المسموح (40 ميجابايت).',
      });
      return;
    }

    const rawExt = path.extname(rawFilename).toLowerCase();
    const allowedExt = new Set(['.mp4', '.webm', '.mov', '.m4v']);
    const finalExt = allowedExt.has(rawExt) ? rawExt : '.mp4';
    const safeBase =
      path
        .basename(rawFilename, path.extname(rawFilename))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 48) || 'video_ad';
    const finalFilename = `${safeBase}_${Date.now()}${finalExt}`;
    const mimeByExt: Record<string, string> = {
      '.mp4': 'video/mp4',
      '.m4v': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
    };
    const uploadMime = mimeByExt[finalExt] || 'video/mp4';

    ensureDataDir();
    if (!fs.existsSync(AD_VIDEOS_DIR)) {
      fs.mkdirSync(AD_VIDEOS_DIR, { recursive: true });
    }
    const destPath = path.resolve(AD_VIDEOS_DIR, finalFilename);
    if (!destPath.startsWith(AD_VIDEOS_DIR + path.sep)) {
      res.status(400).json({ error: 'اسم ملف الفيديو غير صالح.' });
      return;
    }

    await fs.promises.writeFile(destPath, buffer);
    const localUrl = `/api/media/videos/${finalFilename}`;

    // عند تهيئة Supabase Storage، نرفع الفيديو ونُعيد الرابط العام HTTPS ليعمل فوراً على جميع الهواتف
    const supabase = getServerSupabaseClient();
    if (supabase?.storage) {
      try {
        const storage = supabase.storage;
        if (!appVideosBucketEnsured) {
          await storage.createBucket('app-videos', { public: true }).catch(() => {});
          appVideosBucketEnsured = true;
        }
        const { error: uploadErr } = await storage.from('app-videos').upload(finalFilename, buffer, {
          contentType: uploadMime,
          upsert: true,
        });
        if (!uploadErr) {
          const { data: publicUrlData } = storage.from('app-videos').getPublicUrl(finalFilename);
          if (publicUrlData?.publicUrl && publicUrlData.publicUrl.startsWith('http')) {
            res.json({ ok: true, url: publicUrlData.publicUrl, storage: 'supabase' });
            return;
          }
        }
      } catch {
        // Local endpoint fallback handles serving cleanly
      }
    }

    res.json({ ok: true, url: localUrl, storage: 'local' });
  }
);

app.get('/api/media/videos/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '').replace(/[^a-zA-Z0-9._-]/g, '');
  const ext = path.extname(filename).toLowerCase();
  const mimeByExt: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
  };
  const contentType = mimeByExt[ext];
  if (!filename || !contentType) {
    res.status(400).json({ error: 'ملف فيديو غير صالح.' });
    return;
  }
  const filePath = path.resolve(AD_VIDEOS_DIR, filename);
  if (!filePath.startsWith(AD_VIDEOS_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'ملف الفيديو غير موجود.' });
    return;
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath);
});

app.get('/api/video-ads', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const includeInactive = req.query.includeInactive === '1';
  const localAds = readLocalVideoAds();
  const supabase = getServerSupabaseClient();
  let ads = localAds;
  let storageSource: 'supabase' | 'local' = 'local';

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('video_ads')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        ads = data
          .map((row): StoredVideoAd | null => {
            const r = row as Record<string, unknown>;
            const videoUrl = sanitizeAdVideoUrl(r.video_url ?? r.videoUrl);
            const title = typeof r.title === 'string' ? r.title.trim() : '';
            if (!videoUrl || !title) return null;
            return {
              id: String(r.id || `vad-${crypto.randomUUID().slice(0, 8)}`),
              title,
              sponsorName: typeof r.sponsor_name === 'string' ? r.sponsor_name : String(r.sponsorName || 'HEALTH MATCH'),
              description: typeof r.description === 'string' ? r.description : '',
              videoUrl,
              posterUrl: sanitizeImageUrl(r.poster_url ?? r.posterUrl) || undefined,
              promoCode: typeof r.promo_code === 'string' ? r.promo_code : undefined,
              brandId: typeof r.brand_id === 'string' ? r.brand_id : 'all',
              safeForAllergies: Array.isArray(r.safe_for_allergies)
                ? r.safe_for_allergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
                : [],
              active: r.active !== false,
              createdAt: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
              updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
            };
          })
          .filter((item): item is StoredVideoAd => Boolean(item));
        storageSource = 'supabase';
      }
    } catch {
      // Keep local store cleanly
    }
  }

  const filtered = includeInactive ? ads : ads.filter((a) => a.active !== false);
  res.json({ videoAds: filtered, storageSource });
});

app.post('/api/admin/video-ads', requireAdmin, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  const sponsorName =
    typeof body.sponsorName === 'string' && body.sponsorName.trim()
      ? body.sponsorName.trim().slice(0, 100)
      : 'إعلان شركة معتمد';
  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';
  const videoUrl = sanitizeAdVideoUrl(body.videoUrl);
  const posterUrl = sanitizeImageUrl(body.posterUrl) || undefined;
  const promoCode =
    typeof body.promoCode === 'string' && body.promoCode.trim()
      ? body.promoCode.trim().toUpperCase().slice(0, 32)
      : undefined;
  const brandId =
    typeof body.brandId === 'string' && body.brandId.trim()
      ? body.brandId.trim().slice(0, 60)
      : 'all';
  const safeForAllergies = Array.isArray(body.safeForAllergies)
    ? body.safeForAllergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
    : [];

  if (!title || !videoUrl) {
    res.status(400).json({ error: 'يرجى إدخال عنوان الإعلان ورفع ملف الفيديو أو إضافة رابط صحيح.' });
    return;
  }

  const created: StoredVideoAd = {
    id: `vad-${crypto.randomUUID().slice(0, 8)}`,
    title,
    sponsorName,
    description,
    videoUrl,
    ...(posterUrl ? { posterUrl } : {}),
    ...(promoCode ? { promoCode } : {}),
    brandId,
    safeForAllergies,
    active: body.active !== false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const current = readLocalVideoAds();
  writeLocalVideoAds([created, ...current]);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('video_ads').upsert(
        {
          id: created.id,
          title: created.title,
          sponsor_name: created.sponsorName,
          description: created.description,
          video_url: created.videoUrl,
          poster_url: created.posterUrl || null,
          promo_code: created.promoCode || null,
          brand_id: created.brandId || 'all',
          safe_for_allergies: created.safeForAllergies,
          active: created.active,
          created_at: created.createdAt,
          updated_at: created.updatedAt,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastVideoAdsUpdate();
  res.status(201).json({ ok: true, videoAd: created });
});

app.patch('/api/admin/video-ads/:id', requireAdmin, async (req, res) => {
  const id = req.params.id?.trim();
  const current = readLocalVideoAds();
  const idx = current.findIndex((item) => item.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'إعلان الفيديو غير موجود.' });
    return;
  }
  const existing = current[idx];
  const body = (req.body || {}) as Record<string, unknown>;
  const updated: StoredVideoAd = {
    ...existing,
    title:
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 160)
        : existing.title,
    sponsorName:
      typeof body.sponsorName === 'string' && body.sponsorName.trim()
        ? body.sponsorName.trim().slice(0, 100)
        : existing.sponsorName,
    description:
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 400)
        : existing.description,
    videoUrl: sanitizeAdVideoUrl(body.videoUrl) || existing.videoUrl,
    posterUrl:
      body.posterUrl !== undefined
        ? sanitizeImageUrl(body.posterUrl) || undefined
        : existing.posterUrl,
    promoCode:
      typeof body.promoCode === 'string'
        ? body.promoCode.trim().toUpperCase().slice(0, 32) || undefined
        : existing.promoCode,
    brandId:
      typeof body.brandId === 'string' && body.brandId.trim()
        ? body.brandId.trim().slice(0, 60)
        : existing.brandId,
    safeForAllergies: Array.isArray(body.safeForAllergies)
      ? body.safeForAllergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
      : existing.safeForAllergies,
    active: typeof body.active === 'boolean' ? body.active : existing.active,
    updatedAt: new Date().toISOString(),
  };

  current[idx] = updated;
  writeLocalVideoAds(current);

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('video_ads').upsert(
        {
          id: updated.id,
          title: updated.title,
          sponsor_name: updated.sponsorName,
          description: updated.description,
          video_url: updated.videoUrl,
          poster_url: updated.posterUrl || null,
          promo_code: updated.promoCode || null,
          brand_id: updated.brandId || 'all',
          safe_for_allergies: updated.safeForAllergies,
          active: updated.active,
          created_at: updated.createdAt,
          updated_at: updated.updatedAt,
        },
        { onConflict: 'id' }
      );
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastVideoAdsUpdate();
  res.json({ ok: true, videoAd: updated });
});

app.delete('/api/admin/video-ads/:id', requireAdmin, async (req, res) => {
  const id = req.params.id?.trim();
  const current = readLocalVideoAds();
  const target = current.find((item) => item.id === id);
  if (!target) {
    res.status(404).json({ error: 'إعلان الفيديو غير موجود.' });
    return;
  }

  writeLocalVideoAds(current.filter((item) => item.id !== id));

  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('video_ads').delete().eq('id', id);
    } catch {
      // Non-blocking fallback
    }
  }

  broadcastVideoAdsUpdate();
  res.json({ ok: true });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (isDev) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vitePromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      return createViteServer({
        server: hmrDisabled
          ? {
              middlewareMode: true,
              hmr: false,
            }
          : {
              middlewareMode: true,
              hmr: { server: httpServer },
            },
        appType: 'spa',
      });
    })();

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {
  constructor() {}
}
`);
      });
    }

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use((req, res, next) => {
      if (req.path === '/version.json' || req.path === '/sw.js') {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
      next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HEALTH MATCH server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
