import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Home,
  MapPin,
  ScanLine,
  Truck,
  User,
} from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BranchesMapView } from './components/BranchesMapView';
import { CartDrawer } from './components/CartDrawer';
import { DeliveryView } from './components/DeliveryView';
import { HomeView } from './components/HomeView';
import { HealthMatchLogo } from './components/Logo';
import { OnboardingView } from './components/OnboardingView';
import { ProfileView } from './components/ProfileView';
import { ScannerView } from './components/ScannerView';
import { WellnessHubView } from './components/WellnessHubView';
import { BRANCH_SEEDS, INITIAL_REVIEWS } from './data/catalog';
import type {
  AppTab,
  CartItem,
  CommunityReview,
  DeliveryOrder,
  FamilyProfile,
  LoyaltyReward,
  Product,
} from './types/healthMatch';
import { playHapticFeedback, setHapticSoundEnabled } from './utils/haptics';

const STORAGE_KEYS = {
  profiles: 'health_match_profiles_v2',
  activeProfileId: 'health_match_active_profile_v2',
  onboardingDone: 'health_match_onboarding_done_v2',
  points: 'health_match_points_v2',
  pointsHistory: 'health_match_points_history_v2',
  reviews: 'health_match_reviews_v2',
  deliveryOrders: 'health_match_delivery_orders_v1',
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
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [profiles, setProfiles] = useState<FamilyProfile[]>(() =>
    readStorage(STORAGE_KEYS.profiles, DEFAULT_PROFILES)
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    readStorage(STORAGE_KEYS.activeProfileId, DEFAULT_PROFILES[0].id)
  );
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(() =>
    readStorage(STORAGE_KEYS.onboardingDone, false)
  );

  const [healthPoints, setHealthPoints] = useState<number>(() =>
    readStorage(STORAGE_KEYS.points, 160)
  );
  const [pointsHistory, setPointsHistory] = useState<
    Array<{ id: string; label: string; delta: number }>
  >(() =>
    readStorage(STORAGE_KEYS.pointsHistory, [
      { id: 'init-1', label: 'مكافأة التسجيل الترحيبية', delta: 160 },
    ])
  );
  const [activeReward, setActiveReward] = useState<LoyaltyReward | null>(null);

  const [reviews, setReviews] = useState<CommunityReview[]>(() =>
    readStorage(STORAGE_KEYS.reviews, INITIAL_REVIEWS)
  );
  const [deliveryOrders, setDeliveryOrders] = useState<DeliveryOrder[]>(() =>
    readStorage(STORAGE_KEYS.deliveryOrders, [])
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedBranchName, setSelectedBranchName] = useState<string>(BRANCH_SEEDS[0].name);
  const [productToScan, setProductToScan] = useState<Product | null>(null);
  const [emergencyBarcodeToScan, setEmergencyBarcodeToScan] = useState<string | null>(null);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [promotionsRefreshKey, setPromotionsRefreshKey] = useState(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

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

  // Persist user profile & loyalty state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
      window.localStorage.setItem(STORAGE_KEYS.activeProfileId, JSON.stringify(activeProfileId));
      window.localStorage.setItem(STORAGE_KEYS.onboardingDone, JSON.stringify(onboardingComplete));
      window.localStorage.setItem(STORAGE_KEYS.points, JSON.stringify(healthPoints));
      window.localStorage.setItem(STORAGE_KEYS.pointsHistory, JSON.stringify(pointsHistory));
      window.localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(reviews));
      window.localStorage.setItem(STORAGE_KEYS.deliveryOrders, JSON.stringify(deliveryOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles, activeProfileId, onboardingComplete, healthPoints, pointsHistory, reviews, deliveryOrders]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0];

  const handleSaveProfile = (updated: FamilyProfile, markComplete?: boolean) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (markComplete) {
      setOnboardingComplete(true);
      showToast(`تم حفظ ملف الحساسية بنجاح لـ ${updated.name}`);
    }
  };

  const handleCreateProfile = (created: FamilyProfile) => {
    setProfiles((prev) => [...prev, created]);
    setActiveProfileId(created.id);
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
      setHealthPoints((prev) => prev + points);
      setPointsHistory((prev) => [
        { id: `pt-${Date.now()}`, label: reason, delta: points },
        ...prev,
      ]);
    },
    []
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
    showToast(`تم تطبيق ${reward.title} على سلة طلبك`);
  };

  const handleOrderConfirmed = (orderId: string, earned: number, order?: DeliveryOrder) => {
    if (order) {
      setDeliveryOrders((prev) => [order, ...prev]);
    }
    if (activeReward) {
      setHealthPoints((prev) => Math.max(0, prev - activeReward.pointsCost + earned));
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

  if (!onboardingComplete) {
    return (
      <OnboardingView
        initialProfile={activeProfile}
        onComplete={(updatedProfile) => {
          handleSaveProfile(updatedProfile, true);
          setActiveTab('home');
        }}
        onSkip={() => {
          setOnboardingComplete(true);
          setActiveTab('home');
        }}
      />
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'scanner', label: 'الماسح' },
    { id: 'branches', label: 'الفروع' },
    { id: 'wellness', label: 'ركن الصحة' },
    { id: 'profile', label: 'حسابي' },
  ];

  return (
    <div className="min-h-screen text-[#17252A] flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            تم الوصول للحد الأقصى لحصة خرائط جوجل (Google Maps Platform). إذا كنت مالك التطبيق، زر{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              موقع مطوري خرائط جوجل
            </a>{' '}
            لمعرفة تعليمات تحديث حسابك.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-orange-200/70 shadow-[0_4px_20px_-8px_rgba(255,94,26,0.14)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setActiveTab('home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-right"
          >
            <HealthMatchLogo className="w-10 h-10" />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0F4C5C]">
              HEALTH MATCH
            </span>
          </button>

          {/* Zone 2: 5 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="التنقل الرئيسي">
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
                  className={`py-1.5 text-sm font-bold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#FF5E1A] text-[#FF5E1A]'
                      : 'border-transparent text-slate-600 hover:text-[#0F4C5C]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('delivery');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs md:text-sm font-bold text-white shadow-sm shadow-orange-500/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Truck className="w-4 h-4" />
              <span className="tabular-nums">
                الدليفري 15260{cartCount > 0 ? ` (${cartCount})` : ''}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 md:pt-8 pb-24 md:pb-12">
        {activeTab === 'home' && (
          <HomeView
            activeProfile={activeProfile}
            refreshKey={promotionsRefreshKey}
            onNavigate={(tab) => setActiveTab(tab)}
            onAddToCart={handleAddToCart}
            onQuickScanProduct={handleQuickScanProduct}
            onScanEmergencyCode={handleScanEmergencyCode}
          />
        )}

        {activeTab === 'scanner' && (
          <ScannerView
            activeProfile={activeProfile}
            profiles={profiles}
            initialProductToScan={productToScan}
            onClearInitialProduct={() => setProductToScan(null)}
            initialBarcodeToScan={emergencyBarcodeToScan}
            onClearInitialBarcode={() => setEmergencyBarcodeToScan(null)}
            onPointsEarned={handlePointsEarned}
            onAddToCart={handleAddToCart}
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
            healthPoints={healthPoints}
            pointsHistory={pointsHistory}
            activeReward={activeReward}
            onRedeemReward={handleRedeemReward}
            hapticEnabled={hapticEnabled}
            onToggleHaptic={handleToggleHaptic}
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

        {activeTab === 'admin' && (
          <AdminDashboardView
            adminToken={adminToken}
            onSetAdminToken={setAdminToken}
            onPromotionsUpdated={() => {
              setPromotionsRefreshKey((k) => k + 1);
              showToast('تم تحديث العروض الترويجية في الصفحة الرئيسية');
            }}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}
      </main>

      {/* Quiet Joyful Footer */}
      <footer className="hidden md:block border-t border-orange-200/70 bg-gradient-to-l from-[#FFF4E6] via-[#FFFCF7] to-[#ECFDF5]">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <span className="font-display font-extrabold text-[#0F4C5C]">HEALTH MATCH</span> · فروع
            الإسكندرية والساحل الشمالي: فلمنج، طوسون، العجمي، أبو يوسف، الإبراهيمية، ستانلي، وأمواج.
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab('admin');
              }}
              className="font-semibold text-[#0F4C5C] hover:text-[#FF5E1A] hover:underline"
            >
              لوحة تحكم الإدارة
            </button>
            <a href="tel:15260" className="font-mono font-bold text-[#FF5E1A] hover:underline">
              الخط الساخن للتوصيل 15260
            </a>
            <span>© 2026 HEALTH MATCH</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation (<= 64px height) */}
      <nav
        aria-label="التنقل السفلي للجوال"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-orange-200/70 grid grid-cols-5 items-center shadow-[0_-4px_16px_-6px_rgba(255,94,26,0.12)]"
      >
        {[
          { id: 'home' as const, label: 'الرئيسية', Icon: Home },
          { id: 'scanner' as const, label: 'الماسح', Icon: ScanLine },
          { id: 'branches' as const, label: 'الفروع', Icon: MapPin },
          { id: 'wellness' as const, label: 'ركن الصحة', Icon: Bot },
          { id: 'profile' as const, label: 'حسابي', Icon: User },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setActiveTab(id);
              }}
              className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                active ? 'text-[#FF5E1A]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">{label}</span>
            </button>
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

      {/* Non-intrusive Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-4 md:left-6 z-50 rounded-xl bg-[#0F4C5C] border border-teal-400/30 px-4 py-3 text-xs font-bold text-white shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
