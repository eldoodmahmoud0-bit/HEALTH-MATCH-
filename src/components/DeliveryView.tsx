import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { BRANCH_SEEDS, PRODUCTS_CATALOG, formatBranchName } from '../data/catalog';
import type {
  AppTab,
  CartItem,
  DeliveryOrder,
  FamilyProfile,
  LoyaltyReward,
  Product,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { LiveDeliveryMap } from './LiveDeliveryMap';
import { ProductStudioImage } from './ProductStudioImage';

interface DeliveryViewProps {
  mapsApiKey: string;
  activeProfile: FamilyProfile;
  items: CartItem[];
  selectedBranchName: string;
  onChangeBranch: (name: string) => void;
  onAddToCart: (product: Product) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  activeReward: LoyaltyReward | null;
  orders: DeliveryOrder[];
  onPlaceDeliveryOrder: (order: DeliveryOrder, pointsEarned: number) => void;
  onAdvanceOrderStage: (orderId: string) => void;
  onSetOrderStage: (orderId: string, stageIndex: number) => void;
  onNavigate: (tab: AppTab) => void;
}

const DELIVERY_STAGES = [
  'تم استلام الطلب',
  'فحص الحساسية والتغليف',
  'خرج مع مندوب الدليفري',
  'تم التسليم بنجاح',
];

const ALEX_COAST_AREAS = [
  'طوسون والمعمورة (شرق الإسكندرية)',
  'سموحة وسيدي جابر (شرق الإسكندرية)',
  'فلمنج وسيتي سكوير (شرق الإسكندرية)',
  'ستانلي والإبراهيمية (شرق الإسكندرية)',
  'العجمي ستار والبيطاش (غرب الإسكندرية)',
  'الهانوفيل وأبو يوسف ونيس (غرب الإسكندرية)',
  'روزانا وريفيرا وأمواج (الساحل الشمالي)',
  'مرسى مطروح',
  'كفر الدوار ودمنهور (البحيرة)',
  'طنطا (الغربية)',
  'دمياط',
  'مدينة الرحاب وبدر (القاهرة)',
];

export function DeliveryView({
  mapsApiKey,
  activeProfile,
  items,
  selectedBranchName,
  onChangeBranch,
  onAddToCart,
  onUpdateQty,
  onRemoveItem,
  activeReward,
  orders,
  onPlaceDeliveryOrder,
  onAdvanceOrderStage,
  onSetOrderStage,
  onNavigate,
}: DeliveryViewProps) {
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState(activeProfile.name || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [area, setArea] = useState(ALEX_COAST_AREAS[0]);
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [deliverySlot, setDeliverySlot] = useState<'instant' | 'scheduled'>('instant');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card'>('cod');
  const [courierNotes, setCourierNotes] = useState('');
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);

  const trackedOrder = useMemo(() => {
    if (orders.length === 0) return null;
    if (trackedOrderId) {
      const found = orders.find((o) => o.id === trackedOrderId);
      if (found) return found;
    }
    return orders[0];
  }, [orders, trackedOrderId]);

  const branchInfo =
    BRANCH_SEEDS.find((b) => b.name === selectedBranchName) || BRANCH_SEEDS[0];

  const trackedBranchSeed =
    BRANCH_SEEDS.find((b) => b.name === (trackedOrder?.branchName || selectedBranchName)) ||
    branchInfo;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.priceEgp * item.quantity,
    0
  );
  const freeThreshold = 500;
  const deliveryFee =
    fulfillmentType === 'pickup' || subtotal >= freeThreshold || subtotal === 0
      ? 0
      : 45;
  const discount = activeReward
    ? Math.min(activeReward.discountEgp, subtotal + deliveryFee)
    : 0;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  // Quick-add Egyptian essentials safe for active profile when cart is empty
  const quickSafeSuggestions = useMemo(() => {
    return PRODUCTS_CATALOG.filter(
      (p) =>
        p.isEgyptian &&
        p.availableBranches.length > 0 &&
        activeProfile.allergies.every((a) => p.freeFrom.includes(a))
    ).slice(0, 3);
  }, [activeProfile.allergies]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    playHapticFeedback('success');
    const orderId = `HM-${Math.floor(1000 + Math.random() * 9000)}`;
    const earned = Math.max(25, Math.round(total / 10));

    const newOrder: DeliveryOrder = {
      id: orderId,
      createdAt: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      branchName: selectedBranchName,
      fulfillmentType,
      customerName: customerName.trim() || activeProfile.name,
      customerPhone: customerPhone.trim(),
      area,
      address:
        fulfillmentType === 'pickup'
          ? `استلام مباشر من ${formatBranchName(selectedBranchName)}`
          : address.trim(),
      landmark: landmark.trim() || undefined,
      deliverySlot,
      paymentMethod,
      notes: courierNotes.trim() || undefined,
      itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
      itemsSummary: items.map((item) => `${item.product.name} × ${item.quantity}`),
      subtotalEgp: subtotal,
      deliveryFeeEgp: deliveryFee,
      discountEgp: discount,
      totalEgp: total,
      eta:
        fulfillmentType === 'pickup'
          ? 'جاهز خلال 15 دقيقة'
          : deliverySlot === 'scheduled'
            ? 'خلال الموعد المسائي المحدد'
            : branchInfo.deliveryEta,
      stageIndex: 0,
    };

    onPlaceDeliveryOrder(newOrder, earned);
    setJustSubmittedId(orderId);
    setTrackedOrderId(orderId);
  };

  return (
    <div className="space-y-10 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <Truck className="w-4 h-4" />
            <span>خدمة التوصيل المباشر من فروعنا الـ 24</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] mt-1">
            خانة الدليفري والتوصيل السريع · 15260
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            أدخل عنوان التوصيل، اختر أقرب فرع في الإسكندرية أو الساحل أو الدلتا والقاهرة، وتابع حالة طلبك الآمن لحظة بلحظة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="tel:15260"
            onClick={() => playHapticFeedback('tap')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[44px] font-mono tabular-nums whitespace-nowrap shrink-0"
          >
            <Phone className="w-4 h-4" />
            <span>الخط الساخن 15260</span>
          </a>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('branches');
            }}
            className="rounded-xl border border-teal-200 bg-[#F0FDFA] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0F4C5C] hover:border-teal-400 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            خريطة الفروع الـ 24
          </button>
        </div>
      </div>

      {/* Confirmation Notice if just submitted */}
      <AnimatePresence>
        {justSubmittedId && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl border border-emerald-300 bg-gradient-to-l from-emerald-50 via-[#F0FDF4] to-teal-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hm-shadow-card"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#059669] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0F4C5C]">
                  تم تسجيل طلب الدليفري بنجاح (#{justSubmittedId})
                </h2>
                <p className="text-xs sm:text-sm text-emerald-900 mt-0.5">
                  تم توجيه الطلب إلى <strong>{formatBranchName(selectedBranchName)}</strong> لمراجعة مكونات الحساسية والبدء في التوصيل.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setJustSubmittedId(null)}
              className="rounded-xl bg-white border border-emerald-300 px-4 py-2 text-xs font-bold text-[#0F4C5C] hover:bg-emerald-50 active:scale-[0.97] self-start sm:self-auto"
            >
              حسناً
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid: Delivery Form (Right) + Cart & Summary (Left) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column: Delivery Address & Dispatch Box */}
        <form
          id="delivery-page-form"
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-3xl border border-orange-200/80 bg-white p-6 space-y-6 hm-shadow-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-orange-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0F4C5C]">
                بيانات وعنوان الدليفري
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                يتم تغليف المنتجات المفحوصة ضد التلوث المتبادل لملف {activeProfile.name}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FFF4E6] border border-orange-200/70 p-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setFulfillmentType('delivery');
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors min-h-[38px] whitespace-nowrap ${
                  fulfillmentType === 'delivery'
                    ? 'bg-white text-[#FF5E1A] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                دليفري لباب البيت
              </button>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setFulfillmentType('pickup');
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors min-h-[38px] whitespace-nowrap ${
                  fulfillmentType === 'pickup'
                    ? 'bg-white text-[#FF5E1A] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                استلام من الفرع (مجاناً)
              </button>
            </div>
          </div>

          {/* Branch & Area */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F4C5C] mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FF5E1A]" />
                <span>فرع التجهيز والدليفري</span>
              </label>
              <select
                value={selectedBranchName}
                onChange={(e) => {
                  playHapticFeedback('tap');
                  onChangeBranch(e.target.value);
                }}
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F4C5C] min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
              >
                {BRANCH_SEEDS.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name} ({b.region} · {b.deliveryEta})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                المنطقة / الحي
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                disabled={fulfillmentType === 'pickup'}
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F4C5C] min-h-[44px] disabled:bg-orange-50/40 disabled:text-slate-400 focus:border-[#FF5E1A] focus:outline-none"
              >
                {ALEX_COAST_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Customer Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                الاسم الكامل للمستلم
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثال: مريم عادل"
                className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                رقم الموبايل للتواصل عند الوصول
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="01000000000"
                dir="ltr"
                className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-right min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>
          </div>

          {/* Address Details */}
          {fulfillmentType === 'delivery' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  العنوان بالتفصيل (الشارع، رقم العمارة، الدور، الشقة)
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={`مثال: شارع مصطفى كامل، عمارة 14، الدور 3`}
                  className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                  علامة مميزة (اختياري)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="مثال: بجوار صيدلية أو محطة الترام"
                  className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Timing & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#0F4C5C]">توقيت التوصيل</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setDeliverySlot('instant');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-bold min-h-[42px] ${
                    deliverySlot === 'instant'
                      ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                      : 'border-orange-200 text-[#0F4C5C]'
                  }`}
                >
                  توصيل فوري الآن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setDeliverySlot('scheduled');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-bold min-h-[42px] ${
                    deliverySlot === 'scheduled'
                      ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                      : 'border-orange-200 text-[#0F4C5C]'
                  }`}
                >
                  موعد مسائي مجدول
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#0F4C5C]">طريقة الدفع</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setPaymentMethod('cod');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-bold min-h-[42px] ${
                    paymentMethod === 'cod'
                      ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                      : 'border-orange-200 text-[#0F4C5C]'
                  }`}
                >
                  كاش عند الاستلام
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setPaymentMethod('card');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-bold min-h-[42px] ${
                    paymentMethod === 'card'
                      ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                      : 'border-orange-200 text-[#0F4C5C]'
                  }`}
                >
                  بالبطاقة عند الاستلام
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
              ملاحظات للمندوب أو تعليمات الحساسية (اختياري)
            </label>
            <input
              type="text"
              value={courierNotes}
              onChange={(e) => setCourierNotes(e.target.value)}
              placeholder="مثال: يرجى تغليف المنتجات الخالية من الجلوتين في كيس منفصل والاتصال قبل الوصول"
              className="w-full rounded-xl border border-orange-200 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
            />
          </div>
        </form>

        {/* Left Column: Cart & Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-orange-200/80 bg-gradient-to-b from-white to-[#FFFDF9] p-6 space-y-5 hm-shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-orange-100 pb-3.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#FF5E1A]" />
                <h2 className="font-display text-lg font-extrabold text-[#0F4C5C]">
                  سلة الدليفري ({items.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <span className="text-xs font-bold text-[#FF5E1A] tabular-nums">
                {branchInfo.deliveryEta}
              </span>
            </div>

            {fulfillmentType === 'delivery' && subtotal > 0 && (
              <div className="rounded-xl bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] border border-orange-200/80 px-3.5 py-2.5 text-xs text-[#0F4C5C]">
                {remainingForFree === 0 ? (
                  <span className="font-bold text-[#059669]">
                    تم تفعيل التوصيل المجاني لطلبك (أكثر من 500 ج.م).
                  </span>
                ) : (
                  <span className="tabular-nums">
                    أضف منتجات بقيمة <strong className="text-[#FF5E1A]">{remainingForFree} ج.م</strong> للحصول على توصيل مجاني بدلاً من 45 ج.م.
                  </span>
                )}
              </div>
            )}

            {items.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-dashed border-orange-300 bg-[#FFF9F2] p-6 text-center space-y-2">
                  <ShoppingBag className="w-7 h-7 text-[#FF8A00] mx-auto" />
                  <p className="text-sm font-bold text-[#0F4C5C]">
                    سلة الدليفري فارغة حالياً
                  </p>
                  <p className="text-xs text-slate-500">
                    أضف منتجات آمنة لملف {activeProfile.name} بسرعة من القائمة أدناه أو تصفح المتجر.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#0F4C5C]">
                    إضافة سريعة (منتجات مصرية مطابقة لملفك)
                  </p>
                  {quickSafeSuggestions.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-orange-200/70 p-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ProductStudioImage product={prod} variant="thumb" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F4C5C] truncate">
                            {prod.name}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {prod.priceEgp} ج.م · {prod.unit}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('success');
                          onAddToCart(prod);
                        }}
                        className="rounded-lg bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-1.5 text-xs font-bold text-white hover:from-[#E64D0D] hover:to-[#F57C00] whitespace-nowrap shrink-0 min-h-[34px]"
                      >
                        + أضف
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      onNavigate('home');
                    }}
                    className="w-full rounded-xl border border-teal-200 bg-[#F0FDFA] py-2.5 text-xs font-bold text-[#0F4C5C] hover:border-[#FF5E1A]"
                  >
                    استعراض كافة المنتجات المصرية
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pl-1">
                  {items.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-orange-200/70 bg-gradient-to-l from-[#FFF9F2] to-white p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ProductStudioImage product={item.product} variant="thumb" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-[#0F4C5C] truncate">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.product.priceEgp} ج.م · {item.product.unit}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onUpdateQty(item.product.id, -1);
                          }}
                          aria-label="إنقاص الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#0F4C5C] hover:bg-[#FFF5EA] active:scale-[0.94]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold text-[#0F4C5C] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onUpdateQty(item.product.id, 1);
                          }}
                          aria-label="زيادة الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#0F4C5C] hover:bg-[#FFF5EA] active:scale-[0.94]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onRemoveItem(item.product.id);
                          }}
                          aria-label="حذف المنتج"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 active:scale-[0.94]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-orange-100 pt-4 space-y-2 text-xs text-slate-600 tabular-nums">
                  <div className="flex justify-between">
                    <span>المجموع الفرعي</span>
                    <span>{subtotal} ج.م</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      رسوم الدليفري ({fulfillmentType === 'pickup' ? 'استلام فرع' : selectedBranchName})
                    </span>
                    <span>{deliveryFee === 0 ? 'مجاني' : `${deliveryFee} ج.م`}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#FF5E1A] font-bold">
                      <span>خصم النقاط ({activeReward?.title})</span>
                      <span>-{discount} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-extrabold text-[#0F4C5C] pt-2 border-t border-orange-100">
                    <span>الإجمالي المطلوب</span>
                    <span>{total} ج.م</span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="delivery-page-form"
                  className="w-full rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3.5 text-sm font-bold text-white shadow-sm shadow-orange-500/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[46px]"
                >
                  تأكيد طلب الدليفري · {total} ج.م
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Live Delivery Map & Real-Time Order Tracking */}
      <section aria-label="تتبع طلبات الدليفري المباشرة والخريطة الحية" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-[#FF5E1A]" />
            <h2 className="font-display text-xl font-extrabold text-[#0F4C5C]">
              خريطة التتبع الحية ومراحل توصيل المندوب
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {orders.length} {orders.length === 1 ? 'طلب' : 'طلبات'} مسجلة
          </span>
        </div>

        {/* Live Google Map Courier Tracker */}
        <div className="rounded-3xl border border-orange-200/80 bg-white p-4 sm:p-5 space-y-4 hm-shadow-card">
          <LiveDeliveryMap
            mapsApiKey={mapsApiKey}
            branchSeed={trackedBranchSeed}
            customerArea={trackedOrder?.area || area}
            customerAddress={
              trackedOrder
                ? trackedOrder.fulfillmentType === 'delivery'
                  ? trackedOrder.address
                  : undefined
                : address
            }
            activeOrder={trackedOrder}
            onSyncOrderStage={onSetOrderStage}
          />
        </div>

        {orders.length === 0 ? (
          <div className="rounded-3xl border border-orange-200/80 bg-gradient-to-br from-[#FFF4E6] via-[#FFF9F2] to-[#ECFDF5] p-8 text-center space-y-2 hm-shadow-card">
            <Clock className="w-7 h-7 text-[#FF8A00] mx-auto hm-float-slow" />
            <p className="text-sm font-bold text-[#0F4C5C]">
              لا توجد طلبات دليفري قيد التنفيذ حالياً
            </p>
            <p className="text-xs text-slate-500">
              عند تأكيد طلبك أعلاه، سيبدأ المندوب بالتحرك على الخريطة الحية من الفرع إلى موقعك مع تحديث المراحل تلقائياً.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isCompleted = order.stageIndex >= DELIVERY_STAGES.length - 1;
              const isTracked = trackedOrder?.id === order.id;
              return (
                <article
                  key={order.id}
                  className={`rounded-3xl border bg-white p-5 sm:p-6 space-y-5 transition-all hm-shadow-card ${
                    isTracked ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/20' : 'border-orange-200/70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-orange-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono font-bold text-[#FF5E1A]">#{order.id}</span>
                        <span>·</span>
                        <span>{order.createdAt}</span>
                        <span>·</span>
                        <span>{formatBranchName(order.branchName)}</span>
                        <span>·</span>
                        <span>{order.eta}</span>
                      </div>
                      <h3 className="font-display text-base font-extrabold text-[#0F4C5C] mt-1">
                        {order.customerName} — {order.area} ({order.address})
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {order.itemsSummary.join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="font-display text-base font-extrabold text-[#0F4C5C] tabular-nums">
                        {order.totalEgp} ج.م
                      </span>
                      {orders.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setTrackedOrderId(order.id);
                          }}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold min-h-[38px] whitespace-nowrap ${
                            isTracked
                              ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                              : 'border-orange-200 bg-white text-[#0F4C5C] hover:border-[#FF5E1A]'
                          }`}
                        >
                          {isTracked ? 'يتم تتبعه على الخريطة' : 'عرض على الخريطة'}
                        </button>
                      )}
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onAdvanceOrderStage(order.id);
                          }}
                          className="rounded-xl border border-[#FF5E1A] bg-[#FFF5EA] px-3.5 py-2 text-xs font-bold text-[#FF5E1A] hover:bg-[#FF5E1A] hover:text-white transition-colors min-h-[38px] whitespace-nowrap"
                        >
                          تحديث مرحلة التوصيل
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Step Progress Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {DELIVERY_STAGES.map((label, sIdx) => {
                      const done = sIdx <= order.stageIndex;
                      const current = sIdx === order.stageIndex;
                      return (
                        <div
                          key={label}
                          className={`rounded-xl border p-3 transition-colors ${
                            current
                              ? 'border-[#FF5E1A] bg-[#FFF5EA]'
                              : done
                                ? 'border-emerald-200 bg-emerald-50/70'
                                : 'border-orange-100 bg-[#FFFCF7]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span
                              className={
                                current
                                  ? 'text-[#FF5E1A]'
                                  : done
                                    ? 'text-[#059669]'
                                    : 'text-slate-400'
                              }
                            >
                              {sIdx + 1}. {label}
                            </span>
                            {done && (
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  current ? 'text-[#FF5E1A]' : 'text-[#059669]'
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
