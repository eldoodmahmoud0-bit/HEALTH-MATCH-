import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Bell,
  BellRing,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Globe,
  HeartPulse,
  Home,
  Lock,
  MapPin,
  Moon,
  Music,
  ScanLine,
  Settings,
  Sun,
  Truck,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AudioAdPlayerBar } from './components/AudioAdPlayerBar';
import { AppUpdateModal } from './components/AppUpdateModal';
import { BranchesMapView } from './components/BranchesMapView';
import { CartDrawer } from './components/CartDrawer';
import { DeliveryView } from './components/DeliveryView';
import { EmergencyAllergyCard } from './components/EmergencyAllergyCard';
import { EntryScreen3D } from './components/EntryScreen3D';
import { HomeView } from './components/HomeView';
import {
  DEFAULT_BRAND_NAME,
  HealthMatchLogo,
  setActiveBrandLogoUrl,
} from './components/Logo';
import { LoyaltyPointsTabView } from './components/LoyaltyPointsTabView';
import { MaintenanceView } from './components/MaintenanceView';
import { OnboardingView } from './components/OnboardingView';
import { ProfileView } from './components/ProfileView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ScannerView } from './components/ScannerView';
import { SettingsView } from './components/SettingsView';
import { WellnessHubView } from './components/WellnessHubView';
import { useAppUpdate } from './hooks/useAppUpdate';
import { BRANCH_SEEDS, INITIAL_REVIEWS, PRODUCT_DATA_LAST_UPDATED } from './data/catalog';
import { DEFAULT_SEASONAL_OFFERS } from './data/seasonalOffers';
import { useI18n } from './i18n/I18nContext';
import { WORLD_LANGUAGES } from './i18n/languages';
import type {
  AppMaintenanceSettings,
  AppTab,
  CartItem,
  CommunityReview,
  DeliveryOrder,
  FamilyProfile,
  LoyaltyReward,
  Product,
  PushOfferNotification,
  SafeRecipe,
  SeasonalOffer,
  ShoppingListItem,
  VideoAd,
} from './types/healthMatch';
import { toggleAdVoicePlayback } from './utils/adVoicePlayer';
import {
  clearBackgroundMusicError,
  setBackgroundMusicPlaybackAllowed,
  syncBackgroundMusicSettings,
  toggleUserBackgroundMusicMute,
  useBackgroundMusic,
} from './utils/backgroundMusicPlayer';
import { computeEmergencyBarcode } from './utils/emergencyBarcode';
import { playHapticFeedback, setHapticSoundEnabled } from './utils/haptics';
import { computeLoyaltyBarcode } from './utils/loyaltyBarcode';
import {
  fetchAppSettingsFromSupabase,
  fetchSeasonalOffersFromSupabase,
  subscribeToAppSettingsRealtime,
  subscribeToSeasonalOffersRealtime,
} from './utils/supabaseClient';
import {
  analyzeShoppingIngredient,
  ensureLocalCatalogSeed,
  enqueueOfflineSync,
  flushOfflineSyncQueue,
  loadScanHistory,
  logActivityEvent,
  OFFLINE_STORAGE_KEYS,
  saveScanHistoryList,
  type ScanHistoryEntry,
} from './utils/offlineSync';
import {
  getCurrentPushSubscriptionStatus,
  registerNotificationServiceWorker,
  showBrowserNotificationForOffer,
  subscribeToOfferPushNotifications,
  unsubscribeFromOfferPushNotifications,
} from './utils/pushNotifications';

const STORAGE_KEYS = {
  profiles: 'health_match_profiles_v2',
  activeProfileId: 'health_match_active_profile_v2',
  onboardingDone: 'health_match_onboarding_done_v2',
  points: 'health_match_points_v3',
  pointsHistory: 'health_match_points_history_v3',
  reviews: 'health_match_reviews_v2',
  deliveryOrders: 'health_match_delivery_orders_v1',
  shoppingList: 'health_match_shopping_list_v1',
  completedRecipes: 'health_match_completed_recipes_v1',
};

const DEFAULT_PROFILES: FamilyProfile[] = [
  {
    id: 'prof-primary',
    name: 'مريم عادل',
    age: '29',
    gender: 'أنثى',
    relation: 'العضو الرئيسي',
    allergies: ['lactose', 'gluten'],
    emergencyNote: 'تجنب تام للألبان واللاكتوز والجلوتين.',
  },
  {
    id: 'prof-child',
    name: 'يوسف عادل',
    age: '8',
    gender: 'ذكر',
    relation: 'الابن',
    allergies: ['nuts', 'eggs'],
    emergencyNote: 'يحمل قلم إبينفرين طوارئ لحساسية المكسرات والبيض.',
  },
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) {
      return fallback;
    }
    if (parsed === null || parsed === undefined) {
      return fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

function isOwnerDirectUrl(): boolean {
  try {
    const hash = window.location.hash.toLowerCase();
    const path = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return hash === '#admin' || path === '/admin' || params.get('admin') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const { lang, languageMeta, dir, t, setLanguage, syncAppDefaultLanguage } = useI18n();
  const isAr = lang === 'ar';
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    isOwnerDirectUrl() ? 'admin' : 'home'
  );
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [profiles, setProfiles] = useState<FamilyProfile[]>(() => {
    const stored = readStorage(STORAGE_KEYS.profiles, DEFAULT_PROFILES);
    const cleaned = (Array.isArray(stored) ? stored : DEFAULT_PROFILES)
      .filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && p.id !== 'prof-guest')
      .map((p) => ({
        ...p,
        name: typeof p.name === 'string' && p.name.trim() ? p.name : 'عضو HEALTH MATCH',
        age: typeof p.age === 'string' || typeof p.age === 'number' ? String(p.age) : '28',
        gender: p.gender || 'أفضل عدم التحديد',
        relation: typeof p.relation === 'string' ? p.relation : 'العضو الرئيسي',
        allergies: Array.isArray(p.allergies) ? p.allergies : [],
      }));
    return cleaned.length > 0 ? cleaned : DEFAULT_PROFILES;
  });
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const storedId = readStorage(STORAGE_KEYS.activeProfileId, DEFAULT_PROFILES[0].id);
    return typeof storedId === 'string' && storedId !== 'prof-guest'
      ? storedId
      : DEFAULT_PROFILES[0].id;
  });
  const [entryDismissed, setEntryDismissed] = useState<boolean>(false);
  const [sessionLoginDone, setSessionLoginDone] = useState<boolean>(false);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(() => {
    const storedId = readStorage(STORAGE_KEYS.activeProfileId, DEFAULT_PROFILES[0].id);
    if (storedId === 'prof-guest') return false;
    return Boolean(readStorage(STORAGE_KEYS.onboardingDone, false));
  });

  const [healthPoints, setHealthPoints] = useState<number>(() => {
    const val = Number(readStorage(STORAGE_KEYS.points, 0));
    return Number.isFinite(val) && val >= 0 ? val : 0;
  });
  const [pointsHistory, setPointsHistory] = useState<
    Array<{ id: string; label: string; delta: number }>
  >(() => readStorage(STORAGE_KEYS.pointsHistory, []));
  const [activeReward, setActiveReward] = useState<LoyaltyReward | null>(null);

  const [reviews, setReviews] = useState<CommunityReview[]>(() =>
    readStorage(STORAGE_KEYS.reviews, INITIAL_REVIEWS)
  );
  const [deliveryOrders, setDeliveryOrders] = useState<DeliveryOrder[]>(() =>
    readStorage(STORAGE_KEYS.deliveryOrders, [])
  );
  const [scanHistory, setScanHistory] = useState<ScanHistoryEntry[]>(() => {
    ensureLocalCatalogSeed();
    return loadScanHistory();
  });
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(() =>
    readStorage(STORAGE_KEYS.shoppingList, [])
  );
  const [completedRecipeIds, setCompletedRecipeIds] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.completedRecipes, [])
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedBranchName, setSelectedBranchName] = useState<string>(BRANCH_SEEDS[0].name);
  const [productToScan, setProductToScan] = useState<Product | null>(null);
  const [emergencyBarcodeToScan, setEmergencyBarcodeToScan] = useState<string | null>(null);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [adminToken, setAdminTokenState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('hm_admin_session_token_v1');
    } catch {
      return null;
    }
  });
  const setAdminToken = useCallback((token: string | null) => {
    setAdminTokenState(token);
    try {
      if (token) {
        window.localStorage.setItem('hm_admin_session_token_v1', token);
      } else {
        window.localStorage.removeItem('hm_admin_session_token_v1');
      }
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }, []);
  const [promotionsRefreshKey, setPromotionsRefreshKey] = useState(0);
  const [focusAllergySignal, setFocusAllergySignal] = useState(0);

  // Push Notifications & Real-Time Offer Alerts State
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [notifications, setNotifications] = useState<PushOfferNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [livePushAlert, setLivePushAlert] = useState<PushOfferNotification | null>(null);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('health_match_theme_v2') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [copiedPushCode, setCopiedPushCode] = useState<string | null>(null);
  const [appSettings, setAppSettings] = useState<AppMaintenanceSettings>({
    id: 1,
    is_maintenance: false,
    maintenance_message: 'جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من التحديث',
    ramadan_section_enabled: false,
    new_year_section_enabled: true,
  });
  const [seasonalOffers, setSeasonalOffers] = useState<SeasonalOffer[]>(DEFAULT_SEASONAL_OFFERS);
  const [videoAds, setVideoAds] = useState<VideoAd[]>([]);
  const appUpdate = useAppUpdate();
  const bgMusic = useBackgroundMusic();

  const isProductsAppVisible =
    entryDismissed &&
    sessionLoginDone &&
    onboardingComplete &&
    !appSettings.is_maintenance &&
    activeTab !== 'admin';

  useEffect(() => {
    setBackgroundMusicPlaybackAllowed(isProductsAppVisible, isProductsAppVisible);
  }, [isProductsAppVisible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (appSettings.welcome_audio_url) {
      window.HEALTH_MATCH_WELCOME_URL = appSettings.welcome_audio_url;
    }
  }, [appSettings.welcome_audio_url]);

  useEffect(() => {
    if (appSettings.logo_url !== undefined) {
      setActiveBrandLogoUrl(appSettings.logo_url || null);
    }
  }, [appSettings.logo_url]);

  useEffect(() => {
    const handleEnterFrom3D = () => {
      setEntryDismissed(true);
      setSessionLoginDone(false);
    };
    window.addEventListener('healthmatch:enter', handleEnterFrom3D);
    return () => {
      window.removeEventListener('healthmatch:enter', handleEnterFrom3D);
    };
  }, []);

  useEffect(() => {
    try {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      window.localStorage.setItem('health_match_theme_v2', theme);
    } catch {
      // Ignore theme storage errors
    }
  }, [theme]);

  const refreshAppSettings = useCallback(async () => {
    try {
      const [apiRes, supaDirect] = await Promise.all([
        fetch(`/api/app-settings?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        }).catch(() => null),
        fetchAppSettingsFromSupabase(),
      ]);

      const apiData =
        apiRes && apiRes.ok ? ((await apiRes.json()) as AppMaintenanceSettings) : null;
      const merged: Partial<AppMaintenanceSettings> = {
        ...(apiData || {}),
        ...(supaDirect || {}),
      };

      if (!apiData && !supaDirect) {
        // تطبيق الإعدادات الافتراضية الآمنة للموسيقى عند العمل دون اتصال
        syncBackgroundMusicSettings({});
        return;
      }

      const resolved: AppMaintenanceSettings = {
        id: 1,
        is_maintenance: Boolean(merged.is_maintenance),
        maintenance_message:
          typeof merged.maintenance_message === 'string' && merged.maintenance_message.trim()
            ? merged.maintenance_message
            : 'جاري تحديث التطبيق الآن، سوف يتم بعت اشعار بعد الانتهاء من التحديث',
        default_language: merged.default_language,
        bg_music_enabled: merged.bg_music_enabled,
        bg_music_volume: merged.bg_music_volume,
        bg_music_active_id: merged.bg_music_active_id,
        bg_music_tracks: merged.bg_music_tracks,
        ramadan_section_enabled: merged.ramadan_section_enabled === true,
        new_year_section_enabled: merged.new_year_section_enabled !== false,
        welcome_audio_url: merged.welcome_audio_url,
        storageSource: merged.storageSource,
        supabaseConfigured: merged.supabaseConfigured,
        missingMusicTrackIds: apiData?.missingMusicTrackIds,
        updatedAt: merged.updatedAt,
      };
      setAppSettings(resolved);
      syncBackgroundMusicSettings(resolved);
      if (resolved.default_language) {
        syncAppDefaultLanguage(resolved.default_language);
      }
    } catch {
      syncBackgroundMusicSettings({});
    }
  }, [syncAppDefaultLanguage]);

  const refreshSeasonalOffers = useCallback(async () => {
    try {
      const [apiRes, supaOffers] = await Promise.all([
        fetch(`/api/seasonal-offers?_t=${Date.now()}`, {
          cache: 'no-store',
        }).catch(() => null),
        fetchSeasonalOffersFromSupabase().catch(() => null),
      ]);
      const apiData =
        apiRes && apiRes.ok ? ((await apiRes.json()) as { offers?: SeasonalOffer[] }) : null;
      if (Array.isArray(supaOffers) && supaOffers.length > 0) {
        setSeasonalOffers(supaOffers);
        return;
      }
      if (apiData && Array.isArray(apiData.offers) && apiData.offers.length > 0) {
        setSeasonalOffers(apiData.offers);
      }
    } catch {
      // Keep current or default seasonal offers when offline
    }
  }, []);

  const refreshVideoAds = useCallback(async () => {
    try {
      const res = await fetch(`/api/video-ads?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { videoAds?: VideoAd[] };
      if (Array.isArray(data.videoAds)) {
        setVideoAds(data.videoAds);
      }
    } catch {
      // Keep current video ads when offline
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (bgMusic.error) {
      setToastMsg(bgMusic.error);
    }
  }, [bgMusic.error]);

  useEffect(() => {
    if (!livePushAlert) return;
    const t = window.setTimeout(() => setLivePushAlert(null), 9000);
    return () => window.clearTimeout(t);
  }, [livePushAlert]);

  useEffect(() => {
    let active = true;
    void registerNotificationServiceWorker().then(() =>
      getCurrentPushSubscriptionStatus().then((status) => {
        if (!active) return;
        setPushPermission(status.permission);
        setPushEnabled(status.subscribed);
      })
    );

    fetch('/api/notifications')
      .then((res) => res.json())
      .then((data: { notifications?: PushOfferNotification[] }) => {
        if (active && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
          setUnreadNotifications(data.notifications.length > 0 ? 1 : 0);
        }
      })
      .catch(() => {
        // Ignore transient offline errors
      });

    void refreshAppSettings();
    void refreshSeasonalOffers();
    void refreshVideoAds();

    const eventSource = new EventSource('/api/notifications/stream');
    eventSource.addEventListener('offer_push', (evt) => {
      try {
        const incoming = JSON.parse((evt as MessageEvent<string>).data) as PushOfferNotification;
        setNotifications((prev) =>
          prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev]
        );
        setUnreadNotifications((c) => c + 1);
        setLivePushAlert(incoming);
        setPromotionsRefreshKey((k) => k + 1);
        playHapticFeedback('alert');
        void showBrowserNotificationForOffer(incoming);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    eventSource.addEventListener('seasonal_offers_updated', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent<string>).data) as {
          offers?: SeasonalOffer[];
        };
        if (Array.isArray(payload.offers)) {
          setSeasonalOffers(payload.offers);
        } else {
          void refreshSeasonalOffers();
        }
      } catch {
        void refreshSeasonalOffers();
      }
    });

    eventSource.addEventListener('video_ads_updated', () => {
      void refreshVideoAds();
    });

    eventSource.addEventListener('promotions_updated', () => {
      setPromotionsRefreshKey((k) => k + 1);
    });

    eventSource.addEventListener('app_settings_updated', (evt) => {
      try {
        const incoming = JSON.parse((evt as MessageEvent<string>).data) as AppMaintenanceSettings;
        setAppSettings((prev) => {
          const next: AppMaintenanceSettings = {
            ...prev,
            id: 1,
            is_maintenance: Boolean(incoming.is_maintenance),
            maintenance_message:
              typeof incoming.maintenance_message === 'string' && incoming.maintenance_message.trim()
                ? incoming.maintenance_message
                : prev.maintenance_message,
            default_language: incoming.default_language || prev.default_language,
            bg_music_enabled:
              typeof incoming.bg_music_enabled === 'boolean'
                ? incoming.bg_music_enabled
                : prev.bg_music_enabled,
            bg_music_volume:
              typeof incoming.bg_music_volume === 'number'
                ? incoming.bg_music_volume
                : prev.bg_music_volume,
            bg_music_active_id:
              typeof incoming.bg_music_active_id === 'string'
                ? incoming.bg_music_active_id
                : prev.bg_music_active_id,
            bg_music_tracks: Array.isArray(incoming.bg_music_tracks)
              ? incoming.bg_music_tracks
              : prev.bg_music_tracks,
            ramadan_section_enabled:
              typeof incoming.ramadan_section_enabled === 'boolean'
                ? incoming.ramadan_section_enabled
                : prev.ramadan_section_enabled,
            new_year_section_enabled:
              typeof incoming.new_year_section_enabled === 'boolean'
                ? incoming.new_year_section_enabled
                : prev.new_year_section_enabled,
            welcome_audio_url:
              typeof incoming.welcome_audio_url === 'string' && incoming.welcome_audio_url.trim()
                ? incoming.welcome_audio_url.trim()
                : prev.welcome_audio_url,
            storageSource: incoming.storageSource,
            supabaseConfigured: incoming.supabaseConfigured,
            updatedAt: incoming.updatedAt,
          };
          syncBackgroundMusicSettings(next);
          return next;
        });
        if (incoming.default_language) {
          syncAppDefaultLanguage(incoming.default_language);
        }
      } catch {
        // Ignore malformed SSE frame
      }
    });

    const unsubscribeRealtime = subscribeToAppSettingsRealtime((incoming) => {
      syncBackgroundMusicSettings(incoming);
      setAppSettings((prev) => ({
        ...prev,
        id: 1,
        is_maintenance:
          typeof incoming.is_maintenance === 'boolean'
            ? incoming.is_maintenance
            : prev.is_maintenance,
        maintenance_message:
          typeof incoming.maintenance_message === 'string' && incoming.maintenance_message.trim()
            ? incoming.maintenance_message
            : prev.maintenance_message,
        bg_music_enabled:
          typeof incoming.bg_music_enabled === 'boolean'
            ? incoming.bg_music_enabled
            : prev.bg_music_enabled,
        bg_music_volume:
          typeof incoming.bg_music_volume === 'number'
            ? incoming.bg_music_volume
            : prev.bg_music_volume,
        bg_music_active_id:
          typeof incoming.bg_music_active_id === 'string'
            ? incoming.bg_music_active_id
            : prev.bg_music_active_id,
        bg_music_tracks: Array.isArray(incoming.bg_music_tracks)
          ? incoming.bg_music_tracks
          : prev.bg_music_tracks,
        ramadan_section_enabled:
          typeof incoming.ramadan_section_enabled === 'boolean'
            ? incoming.ramadan_section_enabled
            : prev.ramadan_section_enabled,
        new_year_section_enabled:
          typeof incoming.new_year_section_enabled === 'boolean'
            ? incoming.new_year_section_enabled
            : prev.new_year_section_enabled,
        welcome_audio_url:
          typeof incoming.welcome_audio_url === 'string' && incoming.welcome_audio_url.trim()
            ? incoming.welcome_audio_url.trim()
            : prev.welcome_audio_url,
        storageSource: incoming.storageSource || prev.storageSource,
        supabaseConfigured: incoming.supabaseConfigured ?? prev.supabaseConfigured,
      }));
    });

    const unsubscribeSeasonalRealtime = subscribeToSeasonalOffersRealtime(() => {
      void refreshSeasonalOffers();
    });

    const onSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'HM_PUSH_NOTIFICATION_CLICK') {
        setActiveTab('home');
      }
      if (event.data && event.data.type === 'HM_SYNC_NOW') {
        void runAutoSync(true);
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    const runAutoSync = async (notifyUser: boolean) => {
      const outcome = await flushOfflineSyncQueue();
      if (outcome.syncedScanIds.length > 0) {
        setScanHistory((prev) =>
          prev.map((entry) =>
            outcome.syncedScanIds.includes(entry.id) ? { ...entry, synced: true } : entry
          )
        );
      }
      if (notifyUser && outcome.syncedCount > 0) {
        setPromotionsRefreshKey((k) => k + 1);
        showToast('تمت مزامنة تفضيلات الحساسية وسجل الفحوصات تلقائياً بعد عودة الإنترنت');
      }
    };

    const handleOnlineReconnect = () => {
      void runAutoSync(true);
      void refreshAppSettings();
      fetch('/api/notifications')
        .then((res) => res.json())
        .then((data: { notifications?: PushOfferNotification[] }) => {
          if (active && Array.isArray(data.notifications)) {
            setNotifications(data.notifications);
          }
        })
        .catch(() => {
          // Ignore transient errors
        });
    };

    let lastForegroundCheckAt = Date.now();
    const checkMaintenanceOnForeground = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        return;
      }
      const now = Date.now();
      if (now - lastForegroundCheckAt < 1200) return;
      lastForegroundCheckAt = now;
      void refreshAppSettings();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkMaintenanceOnForeground();
      }
    };

    const handleWindowFocus = () => {
      checkMaintenanceOnForeground();
    };

    const handlePageShow = () => {
      checkMaintenanceOnForeground();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('resume', handleWindowFocus);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('pageshow', handlePageShow);

    window.addEventListener('online', handleOnlineReconnect);
    if (navigator.onLine) {
      void runAutoSync(false);
    }

    return () => {
      active = false;
      eventSource.close();
      unsubscribeRealtime();
      unsubscribeSeasonalRealtime();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('resume', handleWindowFocus);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnlineReconnect);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [showToast, refreshAppSettings, refreshSeasonalOffers, refreshVideoAds, syncAppDefaultLanguage]);

  const handleEnablePush = useCallback(async () => {
    const res = await subscribeToOfferPushNotifications();
    setPushPermission(res.permission);
    setPushEnabled(res.ok || res.webPushRegistered);
    showToast(res.message);
  }, [showToast]);

  const handleTogglePush = useCallback(async () => {
    if (pushEnabled) {
      await unsubscribeFromOfferPushNotifications();
      setPushEnabled(false);
      showToast('تم إيقاف اشتراك إشعارات الشركات والعروض');
      return;
    }
    await handleEnablePush();
  }, [pushEnabled, handleEnablePush, showToast]);

  const handleOpenNotificationsModal = useCallback(() => {
    setUnreadNotifications(0);
    setNotificationsModalOpen(true);
  }, []);

  const handleCopyPushPromoCode = useCallback(
    async (code: string) => {
      playHapticFeedback('success');
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
        }
      } catch {
        // Ignore clipboard permissions
      }
      setCopiedPushCode(code);
      showToast(`تم نسخ كود الخصم ${code}`);
      window.setTimeout(() => {
        setCopiedPushCode((prev) => (prev === code ? null : prev));
      }, 2000);
    },
    [showToast]
  );

  // Google Maps quota event listener
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load Maps API key from server config if not injected into Vite env
  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/config')
      .then((res) => res.json())
      .then((data: { mapsApiKey?: string }) => {
        if (data?.mapsApiKey) {
          setMapsApiKey(data.mapsApiKey);
        }
      })
      .catch(() => {
        // Handled cleanly in BranchesMapView fallback
      });
  }, [mapsApiKey]);

  // Persist user profile, loyalty & smart shopping state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
      window.localStorage.setItem(STORAGE_KEYS.activeProfileId, JSON.stringify(activeProfileId));
      window.localStorage.setItem(STORAGE_KEYS.onboardingDone, JSON.stringify(onboardingComplete));
      window.localStorage.setItem(STORAGE_KEYS.points, JSON.stringify(healthPoints));
      window.localStorage.setItem(STORAGE_KEYS.pointsHistory, JSON.stringify(pointsHistory));
      window.localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(reviews));
      window.localStorage.setItem(STORAGE_KEYS.deliveryOrders, JSON.stringify(deliveryOrders));
      window.localStorage.setItem(STORAGE_KEYS.shoppingList, JSON.stringify(shoppingList));
      window.localStorage.setItem(
        STORAGE_KEYS.completedRecipes,
        JSON.stringify(completedRecipeIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    profiles,
    activeProfileId,
    onboardingComplete,
    healthPoints,
    pointsHistory,
    reviews,
    deliveryOrders,
    shoppingList,
    completedRecipeIds,
  ]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  // Offline Fallback Cache snapshot: keeps active profile, recent scanned products, and settings ready offline
  useEffect(() => {
    try {
      const snapshot = {
        activeProfile,
        recentProducts: scanHistory.slice(0, 15).map((entry) => ({
          id: entry.id,
          barcode: entry.barcode,
          productName: entry.result.productName,
          brand: entry.result.brand,
          alertLevel: entry.result.alertLevel,
          scannedAt: entry.scannedAt,
        })),
        appSettings,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem('health_match_offline_cache_v1', JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeProfile, appSettings, scanHistory]);

  // Sync dynamic CSS season tokens with Supabase/admin appSettings
  useEffect(() => {
    const seasonAttr = appSettings.ramadan_section_enabled
      ? 'ramadan'
      : appSettings.new_year_section_enabled
        ? 'newyear'
        : 'normal';
    document.documentElement.setAttribute('data-season', seasonAttr);
  }, [appSettings.new_year_section_enabled, appSettings.ramadan_section_enabled]);

  // Re-evaluate smart shopping list allergen warnings automatically whenever active profile changes
  useEffect(() => {
    if (!activeProfile) return;
    setShoppingList((prev) =>
      prev.map((item) => {
        const analysis = analyzeShoppingIngredient(item.name, activeProfile);
        return {
          ...item,
          alertLevel: analysis.alertLevel,
          matchedAllergens: analysis.matchedAllergens,
        };
      })
    );
  }, [activeProfile]);

  const syncRegistrationToServer = useCallback((profile: FamilyProfile, points: number) => {
    const loyalty = computeLoyaltyBarcode(profile);
    const emergency = computeEmergencyBarcode(profile);
    const payload = {
      ...profile,
      loyaltyId: loyalty.loyaltyId,
      medicalId: emergency.medicalId,
      points,
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSync({
        id: `reg-${profile.id}`,
        type: 'registration',
        endpoint: '/api/registrations',
        payload,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    void fetch('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Sync failed');
      })
      .catch(() => {
        enqueueOfflineSync({
          id: `reg-${profile.id}`,
          type: 'registration',
          endpoint: '/api/registrations',
          payload,
          createdAt: new Date().toISOString(),
        });
      });
  }, []);

  const syncOrderToServer = useCallback((order: DeliveryOrder) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSync({
        id: `ord-${order.id}`,
        type: 'order',
        endpoint: '/api/orders',
        payload: order,
        createdAt: new Date().toISOString(),
      });
      return;
    }

    void fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Order sync failed');
      })
      .catch(() => {
        enqueueOfflineSync({
          id: `ord-${order.id}`,
          type: 'order',
          endpoint: '/api/orders',
          payload: order,
          createdAt: new Date().toISOString(),
        });
      });
  }, []);

  const handleRecordScanHistory = useCallback((entry: ScanHistoryEntry) => {
    setScanHistory((prev) => {
      const next = [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 60);
      saveScanHistoryList(next);
      return next;
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineSync({
        id: entry.id,
        type: 'scan',
        endpoint: '/api/scans/sync',
        payload: entry,
        createdAt: entry.scannedAt,
      });
      return;
    }

    void fetch('/api/scans/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Scan sync failed');
        setScanHistory((prev) => {
          const updated = prev.map((item) =>
            item.id === entry.id ? { ...item, synced: true } : item
          );
          saveScanHistoryList(updated);
          return updated;
        });
      })
      .catch(() => {
        enqueueOfflineSync({
          id: entry.id,
          type: 'scan',
          endpoint: '/api/scans/sync',
          payload: entry,
          createdAt: entry.scannedAt,
        });
      });
  }, []);

  const handleClearScanHistory = useCallback(() => {
    setScanHistory([]);
    saveScanHistoryList([]);
    showToast('تم مسح سجل الفحوصات المحفوظ محلياً');
  }, [showToast]);

  // Sync URL hash for direct #admin Owner Portal links
  useEffect(() => {
    try {
      if (activeTab === 'admin' && window.location.hash !== '#admin') {
        window.history.replaceState(null, '', '#admin');
      } else if (activeTab !== 'admin' && window.location.hash === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, [activeTab]);

  useEffect(() => {
    const onHashChange = () => {
      if (isOwnerDirectUrl()) {
        setActiveTab('admin');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Sync any existing completed profiles & orders on mount so Owner Portal reflects prior registrations
  useEffect(() => {
    if (!onboardingComplete) return;
    profiles.forEach((p) => {
      if (p.id === 'prof-primary' && p.name === 'مريم عادل') return;
      if (p.id === 'prof-child' && p.name === 'يوسف عادل') return;
      syncRegistrationToServer(p, p.id === activeProfileId ? healthPoints : 0);
    });
    deliveryOrders.forEach((ord) => {
      syncOrderToServer(ord);
    });
    // Run once on initial mount for pre-existing local records
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = (updated: FamilyProfile, markComplete?: boolean) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    syncRegistrationToServer(updated, markComplete ? 0 : healthPoints);
    if (markComplete) {
      setOnboardingComplete(true);
      showToast(`تم حفظ ملف الحساسية بنجاح لـ ${updated.name}`);
    }
  };

  const handleCreateProfile = (created: FamilyProfile) => {
    setProfiles((prev) => [...prev, created]);
    setActiveProfileId(created.id);
    syncRegistrationToServer(created, healthPoints);
    showToast(`تمت إضافة فرد العائلة: ${created.name}`);
  };

  const handleDeleteProfile = (id: string) => {
    setProfiles((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (activeProfileId === id && remaining.length > 0) {
        setActiveProfileId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handlePointsEarned = useCallback(
    (points: number, reason: string) => {
      setHealthPoints((prev) => {
        const nextTotal = Math.max(0, prev + points);
        if (onboardingComplete && activeProfile) {
          syncRegistrationToServer(activeProfile, nextTotal);
        }
        return nextTotal;
      });
      setPointsHistory((prev) => [
        { id: `pt-${Date.now()}`, label: reason, delta: points },
        ...prev,
      ]);
      try {
        logActivityEvent({
          actionType: 'points_earned',
          profileId: activeProfile?.id,
          profileName: activeProfile?.name,
          productName: reason,
          alertLevel: 'safe',
          details: `اكتساب +${points} نقطة صحة (${reason})`,
        });
      } catch {
        // Non-blocking activity log
      }
    },
    [onboardingComplete, activeProfile, syncRegistrationToServer]
  );

  const handleAddRecipeIngredientsToShoppingList = useCallback(
    (recipe: SafeRecipe) => {
      if (!activeProfile) return;
      const nowIso = new Date().toISOString();
      const createdItems: ShoppingListItem[] = [];
      let conflictCount = 0;

      setShoppingList((prev) => {
        const existingNormalized = new Set(
          prev
            .filter((item) => !item.purchased)
            .map((item) => `${item.sourceRecipeId || 'manual'}::${item.name.trim().toLowerCase()}`)
        );

        const additions: ShoppingListItem[] = [];
        recipe.ingredients.forEach((rawIng, idx) => {
          const cleanName = rawIng.trim();
          if (!cleanName) return;
          const dedupeKey = `${recipe.id}::${cleanName.toLowerCase()}`;
          if (existingNormalized.has(dedupeKey)) return;
          const analysis = analyzeShoppingIngredient(cleanName, activeProfile);
          if (analysis.alertLevel !== 'safe') {
            conflictCount += 1;
          }
          additions.push({
            id: `shop-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            name: cleanName,
            sourceRecipeId: recipe.id,
            sourceRecipeTitle: recipe.title,
            purchased: false,
            alertLevel: analysis.alertLevel,
            matchedAllergens: analysis.matchedAllergens,
            createdAt: nowIso,
          });
        });

        createdItems.push(...additions);
        return additions.length > 0 ? [...additions, ...prev] : prev;
      });

      try {
        logActivityEvent({
          actionType: 'shopping_list_added',
          profileId: activeProfile.id,
          profileName: activeProfile.name,
          productName: recipe.title,
          alertLevel: conflictCount > 0 ? 'orange' : 'safe',
          details: `إضافة مكونات وصفة "${recipe.title}" لقائمة التسوق (${recipe.ingredients.length} عنصر)`,
        });
      } catch {
        // Non-blocking activity log
      }

      if (createdItems.length === 0) {
        showToast(`مكونات "${recipe.title}" موجودة بالفعل في قائمة التسوق`);
      } else if (conflictCount > 0) {
        showToast(
          `تمت إضافة ${createdItems.length} مكونات مع تنبيه حساسية لـ ${conflictCount} منها`
        );
      } else {
        showToast(`تمت إضافة ${createdItems.length} مكونات من "${recipe.title}" لقائمة التسوق الآمنة`);
      }
    },
    [activeProfile, showToast]
  );

  const handleAddManualShoppingItem = useCallback(
    (name: string) => {
      const cleanName = name.trim();
      if (!cleanName || !activeProfile) return;
      const analysis = analyzeShoppingIngredient(cleanName, activeProfile);
      const item: ShoppingListItem = {
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        purchased: false,
        alertLevel: analysis.alertLevel,
        matchedAllergens: analysis.matchedAllergens,
        createdAt: new Date().toISOString(),
      };
      setShoppingList((prev) => [item, ...prev]);

      try {
        logActivityEvent({
          actionType: 'shopping_list_added',
          profileId: activeProfile.id,
          profileName: activeProfile.name,
          productName: cleanName,
          alertLevel: analysis.alertLevel,
          details:
            analysis.matchedAllergens.length > 0
              ? `إضافة منتج يدوي للقائمة مع تحذير: ${analysis.matchedAllergens
                  .map((m) => m.allergen)
                  .join('، ')}`
              : `إضافة منتج يدوي آمن للقائمة: ${cleanName}`,
        });
      } catch {
        // Non-blocking activity log
      }

      if (analysis.alertLevel === 'red') {
        playHapticFeedback('alert');
        showToast(
          `تنبيه حساسية! "${cleanName}" يتعارض مع (${analysis.matchedAllergens
            .map((m) => m.allergen)
            .join('، ')})`
        );
      } else if (analysis.alertLevel === 'orange') {
        playHapticFeedback('alert');
        showToast(`أضيف "${cleanName}" مع ملاحظة بديل آمن لحساسيتك`);
      } else {
        playHapticFeedback('success');
        showToast(`تمت إضافة "${cleanName}" لقائمة التسوق الآمنة`);
      }
    },
    [activeProfile, showToast]
  );

  const handleToggleShoppingItem = useCallback((id: string) => {
    playHapticFeedback('tap');
    setShoppingList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, purchased: !item.purchased } : item))
    );
  }, []);

  const handleRemoveShoppingItem = useCallback(
    (id: string) => {
      playHapticFeedback('tap');
      setShoppingList((prev) => prev.filter((item) => item.id !== id));
      showToast('تم حذف العنصر من قائمة التسوق');
    },
    [showToast]
  );

  const handleClearPurchasedShoppingItems = useCallback(() => {
    playHapticFeedback('tap');
    setShoppingList((prev) => prev.filter((item) => !item.purchased));
    showToast('تم تنظيف العناصر المشتراة من القائمة');
  }, [showToast]);

  const handleCompleteSafeRecipe = useCallback(
    (recipe: SafeRecipe) => {
      if (completedRecipeIds.includes(recipe.id)) {
        showToast(`تم تسجيل نقاط وصفة "${recipe.title}" مسبقاً`);
        return;
      }
      playHapticFeedback('success');
      setCompletedRecipeIds((prev) => [recipe.id, ...prev]);
      handlePointsEarned(20, `تحضير وصفة صحية: ${recipe.title}`);
      try {
        logActivityEvent({
          actionType: 'recipe_completed',
          profileId: activeProfile?.id,
          profileName: activeProfile?.name,
          productName: recipe.title,
          alertLevel: 'safe',
          details: `إتمام تحضير وصفة "${recipe.title}" ومنح +20 نقطة صحة`,
        });
      } catch {
        // Non-blocking activity log
      }
      showToast(`أحسنت! تمت إضافة +20 نقطة صحة لتجهيز "${recipe.title}"`);
    },
    [completedRecipeIds, handlePointsEarned, activeProfile?.id, activeProfile?.name, showToast]
  );

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`تمت إضافة ${product.name} إلى سلة الفرع`);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleRedeemReward = (reward: LoyaltyReward) => {
    if (activeReward?.id === reward.id) {
      setActiveReward(null);
      showToast('تمت إزالة المكافأة من الطلب');
      return;
    }
    if (healthPoints < reward.pointsCost) return;
    setActiveReward(reward);
    try {
      logActivityEvent({
        actionType: 'reward_redeemed',
        profileId: activeProfile?.id,
        profileName: activeProfile?.name,
        productName: reward.title,
        alertLevel: 'safe',
        details: `تفعيل مكافأة ${reward.title} (${reward.pointsCost} نقطة)`,
      });
    } catch {
      // Non-blocking activity log
    }
    showToast(`تم تطبيق ${reward.title} على سلة طلبك`);
  };

  const handleOrderConfirmed = (orderId: string, earned: number, order?: DeliveryOrder) => {
    if (order) {
      setDeliveryOrders((prev) => [order, ...prev]);
      syncOrderToServer(order);
    }
    if (activeReward) {
      setHealthPoints((prev) => {
        const nextTotal = Math.max(0, prev - activeReward.pointsCost + earned);
        if (onboardingComplete && activeProfile) {
          syncRegistrationToServer(activeProfile, nextTotal);
        }
        return nextTotal;
      });
      setPointsHistory((prev) => [
        { id: `pt-ord-${Date.now()}`, label: `طلب رقم #${orderId}`, delta: earned },
        {
          id: `pt-red-${Date.now() + 1}`,
          label: `استبدال ${activeReward.title}`,
          delta: -activeReward.pointsCost,
        },
        ...prev,
      ]);
      setActiveReward(null);
    } else {
      handlePointsEarned(earned, `طلب #${orderId} (${selectedBranchName})`);
    }
    setCart([]);
  };

  const handlePlaceDeliveryOrder = (order: DeliveryOrder, earned: number) => {
    handleOrderConfirmed(order.id, earned, order);
    showToast(`تم إرسال طلب الدليفري #${order.id} بنجاح · +${earned} نقطة صحة`);
  };

  const handleAdvanceOrderStage = (orderId: string) => {
    setDeliveryOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? { ...order, stageIndex: Math.min(3, order.stageIndex + 1) }
          : order
      )
    );
  };

  const handleSetOrderStage = useCallback((orderId: string, stageIndex: number) => {
    const clamped = Math.max(0, Math.min(3, stageIndex));
    setDeliveryOrders((prev) =>
      prev.map((order) =>
        order.id === orderId && order.stageIndex !== clamped
          ? { ...order, stageIndex: clamped }
          : order
      )
    );
  }, []);

  const handleAddReview = (review: CommunityReview) => {
    setReviews((prev) => [review, ...prev]);
    handlePointsEarned(25, `تقييم ${review.productName}`);
    showToast('تم نشر تقييمك بنجاح · +25 نقطة صحة');
  };

  const handleQuickScanProduct = (product: Product) => {
    setProductToScan(product);
    setActiveTab('scanner');
  };

  const handleScanEmergencyCode = (barcode: string) => {
    setEmergencyBarcodeToScan(barcode);
    setActiveTab('scanner');
  };

  const handleToggleHaptic = () => {
    const next = !hapticEnabled;
    setHapticEnabled(next);
    setHapticSoundEnabled(next);
    if (next) {
      playHapticFeedback('tap');
    }
  };

  const handleClearAllLocalData = useCallback(() => {
    try {
      Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
      Object.values(OFFLINE_STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.removeItem('health_match_points_v2');
      window.localStorage.removeItem('health_match_points_history_v2');
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('hm_wheel_free_') || key.startsWith('health_match_'))) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage cleanup errors
    }
    setProfiles(DEFAULT_PROFILES);
    setActiveProfileId(DEFAULT_PROFILES[0].id);
    setHealthPoints(0);
    setPointsHistory([]);
    setReviews(INITIAL_REVIEWS);
    setDeliveryOrders([]);
    setScanHistory([]);
    setShoppingList([]);
    setCompletedRecipeIds([]);
    setCart([]);
    setActiveReward(null);
    setOnboardingComplete(false);
    setActiveTab('home');
    showToast('تم مسح جميع بياناتك من الجهاز بنجاح');
  }, [showToast]);

  const handleOpenSOSModal = useCallback(() => {
    playHapticFeedback('alert');
    setSosModalOpen(true);
    logActivityEvent({
      actionType: 'sos_card_opened',
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      details: `فتح بطاقة الطوارئ الطبية لـ ${activeProfile.name}`,
    });
  }, [activeProfile.id, activeProfile.name]);

  const handleToggleTheme = useCallback(() => {
    playHapticFeedback('tap');
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      logActivityEvent({
        actionType: 'theme_changed',
        profileId: activeProfile.id,
        profileName: activeProfile.name,
        details: next === 'dark' ? 'تفعيل الوضع الليلي' : 'تفعيل الوضع النهاري',
      });
      return next;
    });
  }, [activeProfile.id, activeProfile.name]);

  if (!onboardingComplete && activeTab === 'admin') {
    return (
      <div className="min-h-screen text-[#0f172a] flex flex-col bg-gradient-to-b from-[#e6f9f8] via-[#f8fcff] to-[#ecfdf9]">
        <header className="sticky top-0 z-30 border-b border-sky-200/70 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <HealthMatchLogo className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0f2f4f] block leading-none">
                  HEALTH MATCH
                </span>
                <span className="text-[11px] font-bold text-[#0891b2] block mt-0.5">
                  {t.admin.portalTitle}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('home');
              }}
              className="rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0f2f4f] hover:border-[#0891b2] hover:text-[#0891b2] transition-colors min-h-[40px] shrink-0"
            >
              {t.admin.backToAppBtn}
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          <AdminDashboardView
            adminToken={adminToken}
            onSetAdminToken={setAdminToken}
            onPromotionsUpdated={() => {
              setPromotionsRefreshKey((k) => k + 1);
              showToast('تم تحديث العروض الترويجية في الصفحة الرئيسية');
            }}
            onSeasonalOffersUpdated={() => {
              void refreshSeasonalOffers();
              showToast('تم تحديث العروض الموسمية في الصفحة الرئيسية');
            }}
            onVideoAdsUpdated={() => {
              void refreshVideoAds();
              showToast('تم تحديث فيديوهات الإعلانات في الصفحة الرئيسية');
            }}
            onNavigate={(tab) => {
              if (tab !== 'admin') {
                setOnboardingComplete(true);
              }
              setActiveTab(tab);
            }}
            onUpdateLocalOrderStage={handleSetOrderStage}
            onAppSettingsUpdated={(updated) => {
              setAppSettings(updated);
              syncBackgroundMusicSettings(updated);
            }}
          />
        </main>
        <footer className="border-t border-emerald-200/70 bg-gradient-to-l from-[#ECFDF5] via-[#f8fcff] to-[#ecfeff] px-4 py-3 text-center">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-center gap-2.5 text-xs font-extrabold text-[#0f2f4f]">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_2b78k22b78k22b78_45e9fc4d.jpeg"
              alt={isAr ? 'فلسطين قضيتنا — مصر وفلسطين يد واحدة' : 'Palestine is Our Cause'}
              className="h-8 w-14 rounded-lg border border-slate-200 object-cover object-center shrink-0"
            />
            <span>
              {isAr
                ? 'هذا التطبيق يدعم القضية الفلسطينية وأهل غزة'
                : 'This application supports the Palestinian cause and the people of Gaza'}
            </span>
          </div>
        </footer>
        <AudioAdPlayerBar />
        <OfflineIndicator />
        <AppUpdateModal updateState={appUpdate} />
      </div>
    );
  }

  if (appSettings.is_maintenance && activeTab !== 'admin') {
    return (
      <>
        <MaintenanceView
          message={appSettings.maintenance_message}
          onRefresh={() => void refreshAppSettings()}
          onOpenAdmin={() => setActiveTab('admin')}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!entryDismissed && activeTab !== 'admin') {
    return (
      <>
        <EntryScreen3D
          appSettings={appSettings}
          onEnter={() => {
            // يتم التنفيذ عبر مستمع الحدث healthmatch:enter لضمان التوافق التام
          }}
          onOpenAdmin={() => setActiveTab('admin')}
        />
        <OfflineIndicator />
        <AppUpdateModal updateState={appUpdate} />
      </>
    );
  }

  if ((!sessionLoginDone || !onboardingComplete) && activeTab !== 'admin') {
    return (
      <>
        <OnboardingView
          initialProfile={activeProfile}
          brandName={appSettings.brand_name?.trim() || DEFAULT_BRAND_NAME}
          brandSlogan={
            isAr
              ? appSettings.app_slogan_ar?.trim()
              : appSettings.app_slogan_en?.trim()
          }
          logoUrl={appSettings.logo_url}
          onBackToWelcome={() => {
            setEntryDismissed(false);
          }}
          onComplete={(updatedProfile) => {
            handleSaveProfile(updatedProfile, true);
            setSessionLoginDone(true);
            setActiveTab('home');
            setFocusAllergySignal((s) => s + 1);
            if (!appSettings.is_maintenance) {
              setBackgroundMusicPlaybackAllowed(true, true);
            }
          }}
          onOpenAdmin={() => setActiveTab('admin')}
        />
        <OfflineIndicator />
        <AppUpdateModal updateState={appUpdate} />
      </>
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'scanner', label: t.nav.scanner },
    { id: 'points', label: t.nav.points },
    { id: 'branches', label: t.nav.branches },
    { id: 'wellness', label: t.nav.wellness },
    { id: 'profile', label: t.nav.profile },
    { id: 'settings', label: t.nav.settings },
  ];

  const featuredLanguages = WORLD_LANGUAGES.filter((item) => item.featured);

  return (
    <div dir={dir} className="min-h-screen text-[#0f172a] dark:text-slate-100 flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            {isAr
              ? 'تم الوصول للحد الأقصى لحصة خرائط جوجل (Google Maps Platform). '
              : 'Google Maps Platform quota limit reached. '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              Google Maps Platform Docs
            </a>
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-gradient-to-l from-[#f4fcff]/95 via-white/95 to-[#eefcf8]/95 dark:from-[#0b1326]/95 dark:via-[#0f1c36]/95 dark:to-[#0d1a32]/95 backdrop-blur-md border-b border-sky-200/70 dark:border-slate-700/60 shadow-[0_8px_28px_-12px_rgba(8,145,178,0.18)]">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setActiveTab('home');
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-start group active:scale-[0.98] transition-transform"
          >
            <HealthMatchLogo
              className="w-8 h-8 sm:w-10 sm:h-10 transition-transform duration-200 group-hover:scale-105"
              srcOverride={appSettings.logo_url}
              altOverride={appSettings.brand_name?.trim() || DEFAULT_BRAND_NAME}
            />
            <span className="font-display text-sm sm:text-lg font-extrabold tracking-tight text-[#0f2f4f] dark:text-slate-100">
              {appSettings.brand_name?.trim() || DEFAULT_BRAND_NAME}
            </span>
          </button>

          {/* Zone 2: Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-3 lg:gap-5" aria-label={t.nav.home}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setActiveTab(item.id);
                  }}
                  className={`relative py-2 text-sm font-bold whitespace-nowrap shrink-0 transition-colors active:scale-[0.97] ${
                    isActive
                      ? 'text-[#0891b2] dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0f2f4f] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute right-0 left-0 bottom-0 h-0.5 rounded-full bg-gradient-to-l from-[#0891b2] to-[#0d9488]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Status + Family Switcher + SOS + Language Quick Switcher + Theme Toggle + PWA + Admin + Delivery */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            {/* Live Connection Status Pill */}
            <span
              role="status"
              aria-live="polite"
              title={
                isOnline
                  ? isAr
                    ? 'متصل بالإنترنت — المزامنة نشطة'
                    : 'Online — Sync Active'
                  : isAr
                    ? 'وضع أوفلاين — يتم الاعتماد على الكاش الاحتياطي المحلي'
                    : 'Offline — Using Local Cache Fallback'
              }
              className={`hidden xl:inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold whitespace-nowrap shrink-0 min-h-[34px] ${
                isOnline
                  ? 'border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-500/40 dark:text-emerald-200'
                  : 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:border-amber-500/50 dark:text-amber-200'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isOnline ? (isAr ? 'متصل' : 'Online') : isAr ? 'أوفلاين' : 'Offline'}</span>
            </span>

            {/* Quick Family Profile Switcher */}
            {profiles.length > 0 && activeProfile && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setLangMenuOpen(false);
                    setProfileMenuOpen((v) => !v);
                  }}
                  aria-label={isAr ? 'تبديل ملف العائلة السريع' : 'Switch Family Profile'}
                  title={isAr ? `الملف النشط: ${activeProfile.name}` : activeProfile.name}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-sky-200/90 dark:border-slate-600/70 bg-[#ecfeff] dark:bg-[#15223e] px-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] transition-colors shrink-0 max-w-[130px]"
                >
                  <Users className="w-3.5 h-3.5 text-[#0891b2] dark:text-emerald-400 shrink-0" />
                  <span className="truncate hidden sm:inline">{activeProfile.name}</span>
                  <ChevronDown className="w-3 h-3 opacity-70 shrink-0 hidden sm:inline" />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute top-12 end-0 w-64 rounded-2xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0f172a] p-2.5 shadow-xl z-50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between px-2 py-1 border-b border-sky-100 dark:border-slate-700">
                      <span className="text-[11px] font-extrabold text-[#0f2f4f] dark:text-slate-100">
                        {isAr ? `ملفات العائلة (${profiles.length})` : `Family Profiles (${profiles.length})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setProfileMenuOpen(false)}
                        className="text-slate-400 hover:text-[#0f2f4f]"
                        aria-label={t.common.close}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1 max-h-56 overflow-y-auto">
                      {profiles.map((prof) => {
                        const isCurrent = prof.id === activeProfile.id;
                        return (
                          <button
                            key={prof.id}
                            type="button"
                            onClick={() => {
                              playHapticFeedback('success');
                              setActiveProfileId(prof.id);
                              setProfileMenuOpen(false);
                              showToast(
                                isAr
                                  ? `تم التبديل فوراً إلى ملف: ${prof.name}`
                                  : `Switched to profile: ${prof.name}`
                              );
                            }}
                            className={`w-full rounded-xl px-2.5 py-2 text-start text-xs transition-colors flex items-center justify-between gap-2 ${
                              isCurrent
                                ? 'bg-[#0f2f4f] text-white font-bold'
                                : 'hover:bg-[#ecfeff] dark:hover:bg-[#1e293b] text-[#0f2f4f] dark:text-slate-100 font-semibold'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate">{prof.name}</div>
                              <div
                                className={`text-[10px] truncate ${
                                  isCurrent ? 'text-slate-100' : 'text-slate-500 dark:text-sky-300/80'
                                }`}
                              >
                                {prof.relation} ·{' '}
                                {prof.allergies.length > 0
                                  ? `${prof.allergies.length} حساسيات`
                                  : 'بدون حساسيات'}
                              </div>
                            </div>
                            {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenSOSModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-500/50 bg-red-50 dark:bg-red-950/50 px-2.5 sm:px-3 py-2 text-xs font-extrabold text-red-700 dark:text-red-200 hover:bg-red-600 hover:text-white transition-all whitespace-nowrap shrink-0 min-h-[40px]"
              title={t.header.sosBtn}
            >
              <HeartPulse className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.header.sosBtn}</span>
            </button>

            {/* Quick Language Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setProfileMenuOpen(false);
                  setLangMenuOpen((v) => !v);
                }}
                aria-label={t.header.languageQuickBtn}
                title={t.language.sectionTitle}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-sky-200/80 dark:border-slate-600/70 bg-white dark:bg-[#15223e] px-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2] transition-colors shrink-0"
              >
                <Globe className="w-3.5 h-3.5 text-[#0891b2]" />
                <span className="font-mono">{languageMeta.shortBadge}</span>
              </button>

              {langMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-12 end-0 w-64 rounded-2xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#0f172a] p-2.5 shadow-xl z-50 space-y-1.5"
                >
                  <div className="flex items-center justify-between px-2 py-1 border-b border-sky-100 dark:border-slate-700">
                    <span className="text-[11px] font-extrabold text-[#0891b2]">
                      {t.header.languageQuickBtn} ({WORLD_LANGUAGES.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setLangMenuOpen(false)}
                      className="text-slate-400 hover:text-[#0f2f4f]"
                      aria-label={t.common.close}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 max-h-52 overflow-y-auto">
                    {featuredLanguages.map((item) => {
                      const active = item.code === lang;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setLanguage(item.code, { manual: true });
                            setLangMenuOpen(false);
                            showToast(`${t.language.savedToast} ${item.nativeName}`);
                          }}
                          className={`rounded-lg px-2 py-1.5 text-start text-xs font-bold transition-colors flex items-center justify-between gap-1 ${
                            active
                              ? 'bg-[#0891b2] text-white'
                              : 'hover:bg-[#ecfeff] dark:hover:bg-[#1e293b] text-[#0f2f4f] dark:text-slate-100'
                          }`}
                        >
                          <span className="truncate">{item.nativeName}</span>
                          <span className="font-mono text-[10px] opacity-80">{item.shortBadge}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setLangMenuOpen(false);
                      setActiveTab('settings');
                    }}
                    className="w-full rounded-xl bg-[#ecfeff] dark:bg-[#1e293b] border border-sky-200 dark:border-slate-600 py-2 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0891b2]"
                  >
                    {t.language.regionAll} ({WORLD_LANGUAGES.length}) →
                  </button>
                </div>
              )}
            </div>

            {bgMusic.adminEnabled && bgMusic.tracks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  clearBackgroundMusicError();
                  const outcome = toggleUserBackgroundMusicMute();
                  if (outcome === 'empty') {
                    showToast(isAr ? 'لا توجد مقاطع موسيقية متاحة حالياً.' : 'No audio tracks available.');
                    return;
                  }
                  if (outcome === 'paused_by_ad') {
                    showToast(
                      isAr
                        ? 'موسيقى الخلفية متوقفة مؤقتاً أثناء تشغيل الإعلان.'
                        : 'Background music is paused while an ad is playing.'
                    );
                    return;
                  }
                  if (outcome === 'unavailable') {
                    showToast(
                      isAr
                        ? 'تشغيل الموسيقى غير متاح في هذه الشاشة حالياً.'
                        : 'Background music is unavailable on this screen.'
                    );
                    return;
                  }
                  showToast(
                    outcome === 'playing'
                      ? isAr
                        ? `جاري محاولة تشغيل: ${bgMusic.activeTrackTitle}`
                        : `Starting: ${bgMusic.activeTrackTitle}`
                      : isAr
                        ? 'تم كتم موسيقى الخلفية'
                        : 'Background music muted'
                  );
                }}
                aria-pressed={bgMusic.userMuted}
                aria-label={
                  bgMusic.userMuted || !bgMusic.isPlaying
                    ? isAr
                      ? 'تشغيل موسيقى الخلفية'
                      : 'Play background music'
                    : isAr
                      ? 'كتم موسيقى الخلفية'
                      : 'Mute background music'
                }
                title={
                  bgMusic.error
                    ? bgMusic.error
                    : bgMusic.userMuted
                      ? isAr
                        ? 'تشغيل موسيقى الخلفية'
                        : 'Play background music'
                      : `${bgMusic.activeTrackTitle} (${bgMusic.activeTrackIndex + 1}/${bgMusic.tracks.length})`
                }
                className={`inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
                  bgMusic.error
                    ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200'
                    : bgMusic.userMuted
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#0d162c] text-slate-500 dark:text-slate-400'
                      : bgMusic.isPlaying
                        ? 'border-emerald-300 dark:border-emerald-700 bg-[#ECFDF5] dark:bg-emerald-950/40 text-[#10b981] dark:text-emerald-300'
                        : 'border-sky-300 dark:border-slate-600 bg-[#ecfeff] dark:bg-[#15223e] text-[#0891b2] dark:text-amber-300 hover:border-[#0891b2]'
                }`}
              >
                {bgMusic.userMuted ? (
                  <VolumeX className="w-4 h-4 shrink-0" />
                ) : (
                  <Music className={`w-4 h-4 shrink-0 ${bgMusic.isPlaying ? 'animate-pulse' : ''}`} />
                )}
                <span className={bgMusic.awaitingGesture || bgMusic.error ? 'inline whitespace-nowrap' : 'hidden xl:inline whitespace-nowrap'}>
                  {bgMusic.error
                    ? isAr
                      ? 'إعادة تشغيل'
                      : 'Retry Audio'
                    : bgMusic.userMuted
                      ? isAr
                        ? 'كتم'
                        : 'Muted'
                      : bgMusic.isPlaying
                        ? `${isAr ? 'موسيقى' : 'Music'} (${bgMusic.activeTrackIndex + 1}/${bgMusic.tracks.length})`
                        : isAr
                          ? 'شغّل الموسيقى'
                          : 'Play Music'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? t.header.themeLight : t.header.themeDark}
              title={theme === 'dark' ? t.header.themeLight : t.header.themeDark}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/80 dark:border-slate-600/70 bg-white dark:bg-[#15223e] text-[#0f2f4f] dark:text-amber-300 hover:border-[#0891b2] transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('admin');
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-2 text-xs font-extrabold transition-all whitespace-nowrap shrink-0 min-h-[40px] ${
                activeTab === 'admin'
                  ? 'border-[#0f2f4f] bg-[#0f2f4f] text-white'
                  : 'border-[#0f2f4f]/25 dark:border-slate-600/70 bg-[#ecfeff] dark:bg-[#15223e] text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f]'
              }`}
              title={t.header.ownerBtn}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t.header.ownerBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('delivery');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0d9488] to-[#10b981] px-2.5 sm:px-3.5 py-2 text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(8,145,178,0.45)] hover:-translate-y-0.5 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Truck className="w-4 h-4" />
              <span className="tabular-nums">
                15260{cartCount > 0 ? ` (${cartCount})` : ''}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 md:pt-8 pb-24 md:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'home' && (
              <HomeView
                activeProfile={activeProfile}
                reviews={reviews}
                scanHistory={scanHistory}
                seasonalOffers={seasonalOffers}
                videoAds={videoAds}
                ramadanSectionEnabled={appSettings.ramadan_section_enabled === true}
                newYearSectionEnabled={appSettings.new_year_section_enabled !== false}
                refreshKey={promotionsRefreshKey}
                focusAllergySignal={focusAllergySignal}
                onNavigate={(tab) => setActiveTab(tab)}
                onAddToCart={handleAddToCart}
                onQuickScanProduct={handleQuickScanProduct}
                onScanEmergencyCode={handleScanEmergencyCode}
                onOpenSOS={handleOpenSOSModal}
                onUpdateEmergencyPhone={(phone) =>
                  handleSaveProfile({ ...activeProfile, emergencyPhone: phone })
                }
                onAddReview={handleAddReview}
              />
            )}

            {activeTab === 'scanner' && (
              <ScannerView
                activeProfile={activeProfile}
                profiles={profiles}
                healthPoints={healthPoints}
                initialProductToScan={productToScan}
                onClearInitialProduct={() => setProductToScan(null)}
                initialBarcodeToScan={emergencyBarcodeToScan}
                onClearInitialBarcode={() => setEmergencyBarcodeToScan(null)}
                onPointsEarned={handlePointsEarned}
                onAddToCart={handleAddToCart}
                scanHistory={scanHistory}
                onRecordScanHistory={handleRecordScanHistory}
                onClearScanHistory={handleClearScanHistory}
              />
            )}

            {activeTab === 'points' && (
              <LoyaltyPointsTabView
                activeProfile={activeProfile}
                healthPoints={healthPoints}
                pointsHistory={pointsHistory}
                activeReward={activeReward}
                onRedeemReward={handleRedeemReward}
                onScanLoyaltyCode={handleScanEmergencyCode}
                onPointsEarned={handlePointsEarned}
                onAddToCart={handleAddToCart}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'branches' && (
              <BranchesMapView
                mapsApiKey={mapsApiKey}
                selectedBranchName={selectedBranchName}
                onSelectBranchForOrder={(branchName) => {
                  setSelectedBranchName(branchName);
                  setCartOpen(true);
                }}
              />
            )}

            {activeTab === 'wellness' && (
              <WellnessHubView
                activeProfile={activeProfile}
                reviews={reviews}
                onAddReview={handleAddReview}
                onAddToCart={handleAddToCart}
                shoppingList={shoppingList}
                completedRecipeIds={completedRecipeIds}
                onAddRecipeIngredientsToShoppingList={handleAddRecipeIngredientsToShoppingList}
                onAddManualShoppingItem={handleAddManualShoppingItem}
                onToggleShoppingItem={handleToggleShoppingItem}
                onRemoveShoppingItem={handleRemoveShoppingItem}
                onClearPurchasedShoppingItems={handleClearPurchasedShoppingItems}
                onCompleteSafeRecipe={handleCompleteSafeRecipe}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profiles={profiles}
                activeProfileId={activeProfile.id}
                onSelectProfile={(id) => setActiveProfileId(id)}
                onSaveProfile={(p) => handleSaveProfile(p)}
                onCreateProfile={handleCreateProfile}
                onDeleteProfile={handleDeleteProfile}
                onReopenOnboarding={() => setOnboardingComplete(false)}
                onOpenAdmin={() => setActiveTab('admin')}
                onScanEmergencyCode={handleScanEmergencyCode}
                onScanLoyaltyCode={handleScanEmergencyCode}
                onPointsEarned={handlePointsEarned}
                onAddToCart={handleAddToCart}
                healthPoints={healthPoints}
                pointsHistory={pointsHistory}
                activeReward={activeReward}
                onRedeemReward={handleRedeemReward}
                hapticEnabled={hapticEnabled}
                onToggleHaptic={handleToggleHaptic}
                pushEnabled={pushEnabled}
                pushPermission={pushPermission}
                unreadNotifications={unreadNotifications}
                onTogglePush={() => void handleTogglePush()}
                onOpenNotifications={handleOpenNotificationsModal}
                onClearAllData={handleClearAllLocalData}
              />
            )}

            {activeTab === 'delivery' && (
              <DeliveryView
                mapsApiKey={mapsApiKey}
                activeProfile={activeProfile}
                items={cart}
                selectedBranchName={selectedBranchName}
                onChangeBranch={setSelectedBranchName}
                onAddToCart={handleAddToCart}
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveItem}
                activeReward={activeReward}
                orders={deliveryOrders}
                onPlaceDeliveryOrder={handlePlaceDeliveryOrder}
                onAdvanceOrderStage={handleAdvanceOrderStage}
                onSetOrderStage={handleSetOrderStage}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                activeProfile={activeProfile}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                hapticEnabled={hapticEnabled}
                onToggleHaptic={handleToggleHaptic}
                pushEnabled={pushEnabled}
                pushPermission={pushPermission}
                unreadNotifications={unreadNotifications}
                onTogglePush={() => void handleTogglePush()}
                onOpenNotifications={handleOpenNotificationsModal}
                onCheckUpdates={() => appUpdate.checkForUpdates(true)}
                onOpenAdmin={() => setActiveTab('admin')}
                onOpenSOS={handleOpenSOSModal}
                onReopenOnboarding={() => setOnboardingComplete(false)}
                onClearAllData={handleClearAllLocalData}
              />
            )}

            {activeTab === 'admin' && (
              <AdminDashboardView
                adminToken={adminToken}
                onSetAdminToken={setAdminToken}
                onPromotionsUpdated={() => {
                  setPromotionsRefreshKey((k) => k + 1);
                  showToast('تم تحديث العروض الترويجية في الصفحة الرئيسية');
                }}
                onSeasonalOffersUpdated={() => {
                  void refreshSeasonalOffers();
                  showToast('تم تحديث العروض الموسمية في الصفحة الرئيسية');
                }}
                onVideoAdsUpdated={() => {
                  void refreshVideoAds();
                  showToast('تم تحديث فيديوهات الإعلانات في الصفحة الرئيسية');
                }}
                onNavigate={(tab) => setActiveTab(tab)}
                onUpdateLocalOrderStage={handleSetOrderStage}
                onAppSettingsUpdated={(updated) => {
                  setAppSettings(updated);
                  syncBackgroundMusicSettings(updated);
                  if (updated.default_language) {
                    syncAppDefaultLanguage(updated.default_language);
                  }
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Global Footer + Palestine & Gaza Solidarity Strip on Every Page */}
      <footer className="border-t border-sky-200/70 dark:border-slate-700/60 bg-gradient-to-l from-[#ecfeff] via-[#f8fcff] to-[#ECFDF5] dark:from-[#0b1326] dark:via-[#0b1328] dark:to-[#0d1f36] pb-20 md:pb-0">
        <div className="hidden md:flex mx-auto max-w-7xl px-6 lg:px-8 py-6 flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <div>
            <span className="font-display font-extrabold text-[#0f2f4f] dark:text-slate-300">
              {appSettings.brand_name?.trim() || DEFAULT_BRAND_NAME}
            </span>{' '}
            ·{' '}
            {isAr
              ? `${BRANCH_SEEDS.length} فرعاً في شرق وغرب الإسكندرية، الساحل الشمالي ومرسى مطروح، البحيرة وطنطا ودمياط، والرحاب وبدر.`
              : t.footer.branchesStat}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('settings');
              }}
              className="font-semibold text-[#0f2f4f] dark:text-slate-300 hover:text-[#0891b2] hover:underline"
            >
              {t.nav.settings}
            </button>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('admin');
              }}
              className="font-semibold text-[#0f2f4f] dark:text-slate-300 hover:text-[#0891b2] hover:underline"
            >
              {t.header.ownerBtn}
            </button>
            <a href="tel:15260" className="font-mono font-bold text-[#0891b2] hover:underline">
              {t.footer.hotlineStat}
            </a>
            <span>© 2027 HEALTH MATCH · Group13</span>
          </div>
        </div>

        {/* Medical Disclaimer Banner (إخلاء المسؤولية الطبية) */}
        <div className="border-t border-amber-200/80 dark:border-amber-700/50 bg-[#FFFBEB] dark:bg-amber-950/30 px-4 py-3 text-center">
          <div className="mx-auto max-w-4xl text-[11px] sm:text-xs leading-relaxed text-[#92400E] dark:text-amber-200">
            <strong>{isAr ? 'تنبيه طبي مهم:' : 'Medical Disclaimer:'}</strong>{' '}
            {isAr ? (
              <>
                تطبيق <strong>HEALTH MATCH</strong> أداة مساعدة لتصفية المكونات وتنبيهات الحساسية
                (بما في ذلك تنبيه Patch Test لمستحضرات التجميل)، ولا يغني عن استشارة الطبيب أو مراجعة
                الملصق الفعلي للعبوة.
              </>
            ) : (
              <>
                <strong>HEALTH MATCH</strong> is an assistive tool for filtering ingredients and
                allergy alerts (including Patch Test reminders for cosmetics) and does not replace
                medical advice or checking the physical product label.
              </>
            )}
            <div className="mt-1 opacity-80 font-semibold">
              {isAr
                ? `الإصدار 1.0 • آخر تحديث: ${PRODUCT_DATA_LAST_UPDATED} • مشروع تخرج HEALTH MATCH 2027`
                : `Version 1.0 • Last updated: ${PRODUCT_DATA_LAST_UPDATED} • HEALTH MATCH Graduation Project 2027`}
            </div>
          </div>
        </div>

        {/* Solidarity Footer Bar Visible on Every Page (Desktop & Mobile) */}
        <div className="border-t border-emerald-200/70 dark:border-emerald-800/60 bg-gradient-to-l from-[#ECFDF5] via-white/90 to-[#ecfeff] dark:from-[#0f243a] dark:via-[#0f172a] dark:to-[#12203b] px-4 py-3">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-center gap-2.5 text-center">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_2b78k22b78k22b78_45e9fc4d.jpeg"
              alt={isAr ? 'فلسطين قضيتنا — مصر وفلسطين يد واحدة' : 'Palestine is Our Cause'}
              className="h-8 w-14 rounded-lg border border-slate-200 dark:border-slate-600 object-cover object-center shrink-0 shadow-2xs"
            />
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('settings');
                setTimeout(() => {
                  document.getElementById('gaza-support')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 180);
              }}
              className="text-xs sm:text-sm font-extrabold text-[#0f2f4f] dark:text-emerald-100 hover:text-[#10b981] transition-colors"
            >
              {isAr
                ? 'هذا التطبيق يدعم القضية الفلسطينية وأهل غزة'
                : 'This application supports the Palestinian cause and the people of Gaza'}
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation (<= 64px height) */}
      <nav
        aria-label={t.nav.home}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0e172e]/95 backdrop-blur-md border-t border-sky-200/70 dark:border-slate-700/60 grid grid-cols-7 items-center px-0.5 shadow-[0_-8px_24px_-8px_rgba(8,145,178,0.16)]"
      >
        {[
          { id: 'home' as const, label: t.nav.home, Icon: Home },
          { id: 'scanner' as const, label: t.nav.scanner, Icon: ScanLine },
          { id: 'points' as const, label: t.nav.points, Icon: Award },
          { id: 'branches' as const, label: t.nav.branches, Icon: MapPin },
          { id: 'wellness' as const, label: t.nav.wellness, Icon: Bot },
          { id: 'profile' as const, label: t.nav.profile, Icon: User },
          { id: 'settings' as const, label: t.nav.settings, Icon: Settings },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 1.08, y: -2 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24 }}
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab(id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex flex-col items-center justify-center min-h-[48px] mx-0.5 rounded-xl select-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#0891b2] active:bg-[#cffafe]/90 active:text-[#0891b2] ${
                active
                  ? 'text-[#0891b2]'
                  : 'text-slate-500 hover:text-[#0f2f4f] hover:bg-sky-50/60'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-bottom-nav-active-bg"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="pointer-events-none absolute inset-0.5 rounded-xl bg-gradient-to-b from-[#e0f7fa] to-[#f0fdfa] border border-sky-200/70"
                />
              )}
              <Icon
                className={`relative z-10 w-[18px] h-[18px] transition-all duration-200 group-active:scale-115 group-active:text-[#0891b2] ${
                  active ? '-translate-y-0.5 scale-110' : ''
                }`}
              />
              <span className="relative z-10 text-[9.5px] font-bold mt-0.5 transition-colors duration-150 whitespace-nowrap truncate max-w-full px-0.5">
                {label}
              </span>
            </motion.button>
          );
        })}
      </nav>

      {/* Slide-over Delivery Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        selectedBranchName={selectedBranchName}
        onChangeBranch={setSelectedBranchName}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        activeReward={activeReward}
        onOrderConfirmed={handleOrderConfirmed}
        onOpenDeliveryPage={() => setActiveTab('delivery')}
      />

      {/* Live Server-Pushed Company Alert Card */}
      <AnimatePresence>
        {livePushAlert && (
          <motion.aside
            key={livePushAlert.id}
            role="alert"
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-18 left-4 right-4 sm:right-auto sm:w-[390px] z-50 rounded-2xl border border-sky-300 bg-gradient-to-l from-[#ecfeff] via-white to-[#ECFDF5] p-4 shadow-[0_20px_48px_-12px_rgba(15,47,79,0.35)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0891b2] to-[#0d9488] text-white shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-sm font-extrabold text-[#0891b2] leading-snug">
                    {livePushAlert.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLivePushAlert(null)}
                    aria-label="إغلاق الإشعار"
                    className="p-1 text-slate-400 hover:text-[#0f2f4f] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{livePushAlert.body}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLivePushAlert(null);
                      setActiveTab('home');
                    }}
                    className="rounded-lg bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    استعراض الإعلان
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPushPromoCode(livePushAlert.promoCode)}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-[11px] font-mono font-bold text-[#0f2f4f]"
                  >
                    {copiedPushCode === livePushAlert.promoCode ? (
                      <Check className="w-3 h-3 text-[#10b981]" />
                    ) : (
                      <Copy className="w-3 h-3 text-[#0891b2]" />
                    )}
                    <span>{livePushAlert.promoCode}</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Company & Notifications Inbox Modal */}
      <AnimatePresence>
        {notificationsModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2f4f]/55 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="إشعارات الشركات والعروض"
            onClick={() => setNotificationsModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl bg-white border border-sky-200/80 p-5 sm:p-6 space-y-4 my-auto max-h-[88vh] overflow-y-auto hm-shadow-hero"
            >
              <div className="flex items-center justify-between gap-3 border-b border-sky-100 pb-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-[#0891b2]" />
                  <h2 className="font-display text-lg font-extrabold text-[#0f2f4f]">
                    {t.header.notificationsTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationsModalOpen(false)}
                  aria-label={t.common.close}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 text-[#0f2f4f] hover:bg-[#ecfeff]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/70 bg-gradient-to-l from-[#ecfeff] to-[#ECFDF5] p-3.5">
                <div className="text-xs text-[#0f2f4f] font-semibold">
                  {pushEnabled
                    ? isAr
                      ? 'إشعارات الدفع الفورية مفعلة لتنبيهات الشركات'
                      : 'Instant push alerts are enabled'
                    : isAr
                      ? 'فعّل إشعارات الدفع لتصلك أخبار الشركات وإعلاناتها فور صدورها'
                      : 'Enable push alerts for instant brand offers'}
                </div>
                <button
                  type="button"
                  onClick={() => void handleTogglePush()}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    pushEnabled
                      ? 'border border-emerald-300 bg-white text-[#10b981]'
                      : 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white'
                  }`}
                >
                  {pushEnabled ? t.settings.disablePush : t.settings.enablePush}
                </button>
              </div>

              <div className="space-y-3">
                {notifications.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-6">
                    {t.header.noNotifications}
                  </p>
                ) : (
                  notifications.map((notif) => (
                    <article
                      key={notif.id}
                      className="rounded-2xl border border-sky-100 bg-white p-3.5 flex gap-3 items-start hm-shadow-card"
                    >
                      {notif.image && (
                        <img
                          src={notif.image}
                          alt={notif.title}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-sky-50"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h3 className="font-display text-sm font-extrabold text-[#0f2f4f]">
                          {notif.title}
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{notif.body}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyPushPromoCode(notif.promoCode)}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-[#ecfeff] px-2.5 py-1 text-[11px] font-mono font-bold text-[#0891b2]"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{notif.promoCode}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playHapticFeedback('tap');
                              void toggleAdVoicePlayback({
                                adId: `notif-${notif.id}`,
                                audioSrc: '/assets/audio/app-promo-ar.mp3',
                                title: notif.title,
                                description: notif.body,
                                script: `${notif.title}. ${notif.body}`,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-[#ecfeff] px-2.5 py-1 text-[11px] font-bold text-[#0f2f4f]"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>{isAr ? 'اسمع العرض' : 'Listen'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNotificationsModalOpen(false);
                              setActiveTab('home');
                            }}
                            className="rounded-lg bg-[#0f2f4f] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            {t.common.viewAll}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-intrusive Feedback Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            key={toastMsg}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-20 md:bottom-6 end-4 md:end-6 z-50 rounded-2xl bg-gradient-to-l from-[#0f2f4f] to-[#0e7490] border border-sky-300/30 px-5 py-3 text-xs font-bold text-white shadow-[0_16px_36px_-10px_rgba(15,47,79,0.45)]"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Offline SOS Medical Emergency Card Modal */}
      <AnimatePresence>
        {sosModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1429]/70 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={t.header.sosBtn}
            onClick={() => setSosModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white dark:bg-[#101b33] rounded-3xl hm-shadow-hero relative my-auto max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-red-200 dark:border-red-500/40"
            >
              <div className="flex items-center justify-between gap-4 border-b border-sky-100 dark:border-slate-700/60 pb-3">
                <span className="font-display text-sm font-extrabold text-[#0f2f4f] dark:text-slate-100">
                  {t.header.sosBtn} · {activeProfile.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setSosModalOpen(false);
                  }}
                  aria-label={t.common.close}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 dark:border-slate-600 text-[#0f2f4f] dark:text-slate-100 hover:bg-[#ecfeff] dark:hover:bg-[#172d4d] active:scale-[0.95]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <EmergencyAllergyCard
                profile={activeProfile}
                onScanEmergencyCode={(barcode) => {
                  setSosModalOpen(false);
                  handleScanEmergencyCode(barcode);
                }}
                onUpdateEmergencyPhone={(phone) =>
                  handleSaveProfile({ ...activeProfile, emergencyPhone: phone })
                }
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AudioAdPlayerBar />
      <OfflineIndicator />
      <AppUpdateModal updateState={appUpdate} />
    </div>
  );
}
