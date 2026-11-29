import { useMemo, useState } from 'react';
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
import { BRANCH_SEEDS, PRODUCTS_CATALOG } from '../data/catalog';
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
  'فلمنج والرمل',
  'ستانلي وسابا باشا',
  'الإبراهيمية وكامب شيزار',
  'سموحة وسيدي جابر',
  'طوسون والمعمورة',
  'العجمي والبيطاش',
  'أبو يوسف والهانوفيل',
  'أمواج وسيدي عبد الرحمن (الساحل)',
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
          ? `استلام مباشر من فرع ${selectedBranchName}`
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#E04F00]">
            <Truck className="w-4 h-4" />
            <span>خدمة التوصيل المباشر من الفروع السبعة</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-neutral-900 mt-1">
            خانة الدليفري والتوصيل السريع · 15260
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            أدخل عنوان التوصيل، اختر أقرب فرع في الإسكندرية أو الساحل الشمالي، وتابع حالة طلبك الآمن لحظة بلحظة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="tel:15260"
            onClick={() => playHapticFeedback('tap')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E04F00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C44400] transition-colors min-h-[44px] font-mono tabular-nums whitespace-nowrap shrink-0"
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
            className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-neutral-800 hover:border-[#E04F00] transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            خريطة الفروع السبعة
          </button>
        </div>
      </div>

      {/* Confirmation Notice if just submitted */}
      {justSubmittedId && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-bold text-emerald-950">
                تم تسجيل طلب الدليفري بنجاح (#{justSubmittedId})
              </h2>
              <p className="text-xs sm:text-sm text-emerald-900 mt-0.5">
                تم توجيه الطلب إلى فرع <strong>{selectedBranchName}</strong> لمراجعة مكونات الحساسية والبدء في التوصيل.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setJustSubmittedId(null)}
            className="rounded-xl bg-white border border-emerald-300 px-4 py-2 text-xs font-bold text-emerald-900 self-start sm:self-auto"
          >
            حسناً
          </button>
        </div>
      )}

      {/* Main Grid: Delivery Form (Right) + Cart & Summary (Left) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Right Column: Delivery Address & Dispatch Box */}
        <form
          id="delivery-page-form"
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-neutral-200 bg-white p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900">
                بيانات وعنوان الدليفري
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                يتم تغليف المنتجات المفحوصة ضد التلوث المتبادل لملف {activeProfile.name}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-neutral-100 p-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setFulfillmentType('delivery');
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
                  fulfillmentType === 'delivery'
                    ? 'bg-white text-[#E04F00] shadow-xs'
                    : 'text-neutral-600'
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
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
                  fulfillmentType === 'pickup'
                    ? 'bg-white text-[#E04F00] shadow-xs'
                    : 'text-neutral-600'
                }`}
              >
                استلام من الفرع (مجاناً)
              </button>
            </div>
          </div>

          {/* Branch & Area */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E04F00]" />
                <span>فرع التجهيز والدليفري</span>
              </label>
              <select
                value={selectedBranchName}
                onChange={(e) => {
                  playHapticFeedback('tap');
                  onChangeBranch(e.target.value);
                }}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-medium text-neutral-900 min-h-[44px] focus:border-[#E04F00] focus:outline-none"
              >
                {BRANCH_SEEDS.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name} ({b.region} · {b.deliveryEta})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                المنطقة / الحي
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                disabled={fulfillmentType === 'pickup'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-medium text-neutral-900 min-h-[44px] disabled:bg-neutral-50 disabled:text-neutral-400 focus:border-[#E04F00] focus:outline-none"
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
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                الاسم الكامل للمستلم
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثال: مريم عادل"
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#E04F00] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                رقم الموبايل للتواصل عند الوصول
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="01000000000"
                dir="ltr"
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-right min-h-[44px] focus:border-[#E04F00] focus:outline-none"
              />
            </div>
          </div>

          {/* Address Details */}
          {fulfillmentType === 'delivery' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  العنوان بالتفصيل (الشارع، رقم العمارة، الدور، الشقة)
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={`مثال: شارع مصطفى كامل، عمارة 14، الدور 3`}
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#E04F00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  علامة مميزة (اختياري)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="مثال: بجوار صيدلية أو محطة الترام"
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#E04F00] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Timing & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-neutral-700">توقيت التوصيل</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setDeliverySlot('instant');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-semibold min-h-[42px] ${
                    deliverySlot === 'instant'
                      ? 'border-[#E04F00] bg-[#FFF7F2] text-[#E04F00]'
                      : 'border-neutral-300 text-neutral-700'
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
                  className={`rounded-xl border py-2.5 px-3 text-xs font-semibold min-h-[42px] ${
                    deliverySlot === 'scheduled'
                      ? 'border-[#E04F00] bg-[#FFF7F2] text-[#E04F00]'
                      : 'border-neutral-300 text-neutral-700'
                  }`}
                >
                  موعد مسائي مجدول
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-neutral-700">طريقة الدفع</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setPaymentMethod('cod');
                  }}
                  className={`rounded-xl border py-2.5 px-3 text-xs font-semibold min-h-[42px] ${
                    paymentMethod === 'cod'
                      ? 'border-[#E04F00] bg-[#FFF7F2] text-[#E04F00]'
                      : 'border-neutral-300 text-neutral-700'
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
                  className={`rounded-xl border py-2.5 px-3 text-xs font-semibold min-h-[42px] ${
                    paymentMethod === 'card'
                      ? 'border-[#E04F00] bg-[#FFF7F2] text-[#E04F00]'
                      : 'border-neutral-300 text-neutral-700'
                  }`}
                >
                  بالبطاقة عند الاستلام
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              ملاحظات للمندوب أو تعليمات الحساسية (اختياري)
            </label>
            <input
              type="text"
              value={courierNotes}
              onChange={(e) => setCourierNotes(e.target.value)}
              placeholder="مثال: يرجى تغليف المنتجات الخالية من الجلوتين في كيس منفصل والاتصال قبل الوصول"
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#E04F00] focus:outline-none"
            />
          </div>
        </form>

        {/* Left Column: Cart & Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#E04F00]" />
                <h2 className="font-display text-lg font-bold text-neutral-900">
                  سلة الدليفري ({items.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <span className="text-xs text-neutral-500 tabular-nums">
                {branchInfo.deliveryEta}
              </span>
            </div>

            {fulfillmentType === 'delivery' && subtotal > 0 && (
              <div className="rounded-xl bg-[#FFF7F2] border border-orange-200/80 px-3.5 py-2.5 text-xs text-neutral-800">
                {remainingForFree === 0 ? (
                  <span className="font-bold text-emerald-700">
                    تم تفعيل التوصيل المجاني لطلبك (أكثر من 500 ج.م).
                  </span>
                ) : (
                  <span className="tabular-nums">
                    أضف منتجات بقيمة <strong className="text-[#E04F00]">{remainingForFree} ج.م</strong> للحصول على توصيل مجاني بدلاً من 45 ج.م.
                  </span>
                )}
              </div>
            )}

            {items.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center space-y-2">
                  <ShoppingBag className="w-7 h-7 text-neutral-300 mx-auto" />
                  <p className="text-sm font-semibold text-neutral-800">
                    سلة الدليفري فارغة حالياً
                  </p>
                  <p className="text-xs text-neutral-500">
                    أضف منتجات آمنة لملف {activeProfile.name} بسرعة من القائمة أدناه أو تصفح المتجر.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-neutral-800">
                    إضافة سريعة (منتجات مصرية مطابقة لملفك)
                  </p>
                  {quickSafeSuggestions.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 p-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ProductStudioImage product={prod} variant="thumb" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-neutral-900 truncate">
                            {prod.name}
                          </p>
                          <p className="text-[11px] text-neutral-500 tabular-nums">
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
                        className="rounded-lg bg-[#E04F00] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C44400] whitespace-nowrap shrink-0 min-h-[34px]"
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
                    className="w-full rounded-xl border border-neutral-300 py-2.5 text-xs font-semibold text-neutral-700 hover:border-[#E04F00]"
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
                      className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <ProductStudioImage product={item.product} variant="thumb" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-semibold text-neutral-900 truncate">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-neutral-500 tabular-nums">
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
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onUpdateQty(item.product.id, 1);
                          }}
                          aria-label="زيادة الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700"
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
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="border-t border-neutral-200 pt-4 space-y-2 text-xs text-neutral-600 tabular-nums">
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
                    <div className="flex justify-between text-[#E04F00] font-semibold">
                      <span>خصم النقاط ({activeReward?.title})</span>
                      <span>-{discount} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-neutral-200">
                    <span>الإجمالي المطلوب</span>
                    <span>{total} ج.م</span>
                  </div>
                </div>

                <button
                  type="submit"
                  form="delivery-page-form"
                  className="w-full rounded-xl bg-[#E04F00] py-3.5 text-sm font-bold text-white hover:bg-[#C44400] transition-colors min-h-[46px]"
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
            <PackageCheck className="w-5 h-5 text-[#E04F00]" />
            <h2 className="font-display text-xl font-bold text-neutral-900">
              خريطة التتبع الحية ومراحل توصيل المندوب
            </h2>
          </div>
          <span className="text-xs text-neutral-500 tabular-nums">
            {orders.length} {orders.length === 1 ? 'طلب' : 'طلبات'} مسجلة
          </span>
        </div>

        {/* Live Google Map Courier Tracker */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-4">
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
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center space-y-2">
            <Clock className="w-7 h-7 text-neutral-400 mx-auto" />
            <p className="text-sm font-semibold text-neutral-800">
              لا توجد طلبات دليفري قيد التنفيذ حالياً
            </p>
            <p className="text-xs text-neutral-500">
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
                  className={`rounded-2xl border bg-white p-5 sm:p-6 space-y-5 transition-colors ${
                    isTracked ? 'border-[#E04F00] ring-1 ring-[#E04F00]/20' : 'border-neutral-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 tabular-nums">
                        <span className="font-mono font-bold text-[#E04F00]">#{order.id}</span>
                        <span>·</span>
                        <span>{order.createdAt}</span>
                        <span>·</span>
                        <span>فرع {order.branchName}</span>
                        <span>·</span>
                        <span>{order.eta}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-neutral-900 mt-1">
                        {order.customerName} — {order.area} ({order.address})
                      </h3>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {order.itemsSummary.join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="font-display text-base font-bold text-neutral-900 tabular-nums">
                        {order.totalEgp} ج.م
                      </span>
                      {orders.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setTrackedOrderId(order.id);
                          }}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold min-h-[38px] whitespace-nowrap ${
                            isTracked
                              ? 'border-[#E04F00] bg-[#E04F00] text-white'
                              : 'border-neutral-300 bg-white text-neutral-700 hover:border-[#E04F00]'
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
                          className="rounded-xl border border-[#E04F00] bg-[#FFF7F2] px-3.5 py-2 text-xs font-bold text-[#E04F00] hover:bg-[#E04F00] hover:text-white transition-colors min-h-[38px] whitespace-nowrap"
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
                              ? 'border-[#E04F00] bg-[#FFF7F2]'
                              : done
                                ? 'border-emerald-200 bg-emerald-50/70'
                                : 'border-neutral-200 bg-neutral-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span
                              className={
                                current
                                  ? 'text-[#E04F00]'
                                  : done
                                    ? 'text-emerald-800'
                                    : 'text-neutral-400'
                              }
                            >
                              {sIdx + 1}. {label}
                            </span>
                            {done && (
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  current ? 'text-[#E04F00]' : 'text-emerald-700'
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
