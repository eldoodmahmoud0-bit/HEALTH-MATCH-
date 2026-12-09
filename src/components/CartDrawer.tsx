import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { BRANCH_SEEDS, formatBranchName } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { translateBranchRegion } from '../i18n/translations';
import type { CartItem, DeliveryOrder, LoyaltyReward } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { ProductStudioImage } from './ProductStudioImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  selectedBranchName: string;
  onChangeBranch: (name: string) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  activeReward: LoyaltyReward | null;
  onOrderConfirmed: (orderId: string, pointsEarned: number, order?: DeliveryOrder) => void;
  onOpenDeliveryPage?: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  selectedBranchName,
  onChangeBranch,
  onUpdateQty,
  onRemoveItem,
  activeReward,
  onOrderConfirmed,
  onOpenDeliveryPage,
}: CartDrawerProps) {
  const { lang, isRtl, t } = useI18n();
  const isAr = lang === 'ar';
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card'>('cod');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    branch: string;
    itemsCount: number;
    eta: string;
  } | null>(null);

  const itemsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const branchInfo = BRANCH_SEEDS.find((b) => b.name === selectedBranchName) || BRANCH_SEEDS[0];

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    playHapticFeedback('success');
    const orderId = `HM-${Math.floor(1000 + Math.random() * 9000)}`;
    const earned = Math.max(20, itemsCount * 15);
    const eta = fulfillmentType === 'pickup' ? 'جاهز خلال 15 دقيقة' : branchInfo.deliveryEta;
    const newOrder: DeliveryOrder = {
      id: orderId,
      createdAt: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      branchName: selectedBranchName,
      fulfillmentType,
      customerName: customerName.trim() || 'عميل HEALTH MATCH',
      customerPhone: customerPhone.trim(),
      area: branchInfo.region,
      address:
        fulfillmentType === 'pickup'
          ? `استلام مباشر من ${formatBranchName(selectedBranchName)}`
          : deliveryAddress.trim(),
      deliverySlot: 'instant',
      paymentMethod,
      itemsCount,
      itemsSummary: items.map((item) => `${item.product.name} × ${item.quantity}`),
      subtotalEgp: 0,
      deliveryFeeEgp: 0,
      discountEgp: 0,
      totalEgp: 0,
      eta,
      stageIndex: 0,
    };
    setConfirmedOrder({
      orderId,
      branch: selectedBranchName,
      itemsCount,
      eta,
    });
    onOrderConfirmed(orderId, earned, newOrder);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-[#093642]/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t.cart.title}
          onClick={() => {
            setConfirmedOrder(null);
            onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, x: isRtl ? -36 : 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isRtl ? -36 : 36 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-[#FFFCF7] h-full flex flex-col hm-shadow-hero border-e border-orange-200/70"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-orange-200/70 bg-gradient-to-l from-[#FFF8EE] to-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#FF5E1A]" />
            <h2 className="font-display text-lg font-extrabold text-[#0F4C5C]">
              {t.cart.title} · 15260
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label={t.common.close}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#0F4C5C] hover:bg-[#FFF5EA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {confirmedOrder ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-800 font-display text-lg font-bold">
                <CheckCircle2 className="w-6 h-6" />
                <span>تم تأكيد الطلب #{confirmedOrder.orderId}</span>
              </div>
              <p className="text-sm text-emerald-950">
                يتم تجهيز طلبك وإرساله مباشرة من <strong>HEALTH MATCH · {formatBranchName(confirmedOrder.branch)}</strong>.
              </p>
              <div className="border-t border-emerald-200 pt-3 text-xs text-emerald-900 space-y-1 tabular-nums">
                <div>{isAr ? `الوقت المتوقع: ${confirmedOrder.eta}` : `Estimated time: ${confirmedOrder.eta}`}</div>
                <div>{isAr ? `عدد المنتجات: ${confirmedOrder.itemsCount}` : `Total items: ${confirmedOrder.itemsCount}`}</div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <a
                  href="tel:15260"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-emerald-300 px-3.5 py-2 text-xs font-mono font-semibold text-emerald-900"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>15260</span>
                </a>
                <div className="flex items-center gap-2">
                  {onOpenDeliveryPage && (
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setConfirmedOrder(null);
                        onClose();
                        onOpenDeliveryPage();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF5E1A] bg-white px-3.5 py-2 text-xs font-bold text-[#FF5E1A] hover:bg-[#FFF5EA]"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>تتبع الدليفري</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedOrder(null);
                      onClose();
                    }}
                    className="rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white"
                  >
                    تم
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Hotline & Full Delivery Banner */}
              <div className="rounded-2xl bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] border border-orange-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-[#FF5E1A]">الخط الساخن للتوصيل السريع</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      اتصل الآن لبدائل الحساسية الفورية والاستفسارات
                    </p>
                  </div>
                  <a
                    href="tel:15260"
                    onClick={() => playHapticFeedback('tap')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-mono font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] shrink-0 min-h-[40px]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>15260</span>
                  </a>
                </div>
                {onOpenDeliveryPage && (
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      onClose();
                      onOpenDeliveryPage();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#FF5E1A]/40 bg-white py-2 text-xs font-bold text-[#FF5E1A] hover:bg-[#FF5E1A] hover:text-white transition-colors min-h-[38px]"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>فتح خانة الدليفري الكاملة وتتبع الطلب</span>
                  </button>
                )}
              </div>

              {/* Branch Selector */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F4C5C]">
                  <MapPin className="w-3.5 h-3.5 text-[#FF5E1A]" />
                  <span>{t.delivery.selectedBranchLabel}</span>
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
                      {b.name} ({translateBranchRegion(b.region, lang)} · {b.deliveryEta})
                    </option>
                  ))}
                </select>
              </div>

              {/* Delivery vs Pickup */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FFF4E6] border border-orange-200/70 p-1">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setFulfillmentType('delivery');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors min-h-[38px] ${
                    fulfillmentType === 'delivery'
                      ? 'bg-white text-[#FF5E1A] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {isAr ? 'توصيل للمنزل' : 'Home Delivery'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setFulfillmentType('pickup');
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors min-h-[38px] ${
                    fulfillmentType === 'pickup'
                      ? 'bg-white text-[#FF5E1A] shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {isAr ? 'استلام من الفرع (مجاناً)' : 'Branch Pickup (Free)'}
                </button>
              </div>

              {/* Cart Items */}
              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-orange-300 bg-white p-8 text-center space-y-2">
                  <ShoppingBag className="w-7 h-7 text-[#FF8A00] mx-auto" />
                  <p className="text-sm font-bold text-[#0F4C5C]">{t.cart.emptyTitle}</p>
                  <p className="text-xs text-slate-500">{t.cart.emptySubtitle}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.product.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-orange-200/70 bg-white p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <ProductStudioImage product={item.product} variant="thumb" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#0F4C5C] truncate">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.product.brandName} · {item.product.unit}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onUpdateQty(item.product.id, -1);
                          }}
                          aria-label="إنقاص الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 text-[#0F4C5C] hover:bg-[#FFF5EA]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-[#0F4C5C] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onUpdateQty(item.product.id, 1);
                          }}
                          aria-label="زيادة الكمية"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 text-[#0F4C5C] hover:bg-[#FFF5EA]"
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
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Checkout Form */}
              {items.length > 0 && (
                <form id="branch-checkout-form" onSubmit={handleCheckout} className="space-y-3 pt-2">
                  <p className="text-xs font-bold text-[#0F4C5C]">بيانات العميل والتوصيل</p>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="الاسم الكامل"
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="رقم الموبايل (مثال: 010...)"
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm tabular-nums min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
                  />
                  {fulfillmentType === 'delivery' && (
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={`الشارع ورقم العقار بالقرب من ${selectedBranchName}`}
                      className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
                    />
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setPaymentMethod('cod');
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold min-h-[40px] ${
                        paymentMethod === 'cod'
                          ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                          : 'border-orange-200 bg-white text-[#0F4C5C]'
                      }`}
                    >
                      الدفع عند الاستلام
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setPaymentMethod('card');
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold min-h-[40px] ${
                        paymentMethod === 'card'
                          ? 'border-[#FF5E1A] bg-[#FFF5EA] text-[#FF5E1A]'
                          : 'border-orange-200 bg-white text-[#0F4C5C]'
                      }`}
                    >
                      بالبطاقة عند الاستلام
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>

        {/* Footer Order Summary */}
        {!confirmedOrder && items.length > 0 && (
          <div className="border-t border-orange-200/70 bg-white p-6 space-y-3">
            <div className="space-y-1.5 text-xs text-slate-600 tabular-nums">
              <div className="flex justify-between">
                <span>{isAr ? 'الفرع المختار' : 'Selected Branch'}</span>
                <span className="font-bold text-[#0F4C5C]">{selectedBranchName}</span>
              </div>
              <div className="flex justify-between">
                <span>{isAr ? 'طريقة الاستلام' : 'Fulfillment'}</span>
                <span className="font-semibold text-[#059669]">
                  {fulfillmentType === 'pickup'
                    ? isAr
                      ? 'استلام من الفرع'
                      : 'Branch Pickup'
                    : isAr
                      ? 'توصيل للمنزل'
                      : 'Home Delivery'}
                </span>
              </div>
              {activeReward && (
                <div className="flex justify-between text-[#FF5E1A] font-bold">
                  <span>{isAr ? 'المكافأة المفعلة' : 'Active Reward'}</span>
                  <span>{activeReward.title}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-[#0F4C5C] pt-1.5 border-t border-orange-100">
                <span>{isAr ? 'إجمالي القطع' : 'Total Items'}</span>
                <span>
                  {itemsCount} {isAr ? 'منتجات' : 'items'}
                </span>
              </div>
            </div>

            <button
              type="submit"
              form="branch-checkout-form"
              className="w-full rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3 text-sm font-bold text-white shadow-sm shadow-orange-500/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[46px]"
            >
              {t.delivery.submitOrderBtn}
            </button>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
