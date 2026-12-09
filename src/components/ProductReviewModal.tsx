import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, MessageSquarePlus, Send, Star, X } from 'lucide-react';
import { formatAllergyLabel } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { translateAllergyLabel } from '../i18n/translations';
import type { CommunityReview, FamilyProfile, Product } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface ProductReviewModalProps {
  open: boolean;
  product: Product | null;
  activeProfile: FamilyProfile;
  existingReviews: CommunityReview[];
  onClose: () => void;
  onSubmitReview: (review: CommunityReview) => void;
}

const RATING_LABELS_AR: Record<number, string> = {
  1: 'غير مناسب',
  2: 'مقبول',
  3: 'جيد',
  4: 'جيد جداً',
  5: 'ممتاز وآمن',
};

const RATING_LABELS_EN: Record<number, string> = {
  1: 'Not Suitable',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent & Safe',
};

export function ProductReviewModal({
  open,
  product,
  activeProfile,
  existingReviews,
  onClose,
  onSubmitReview,
}: ProductReviewModalProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const ratingLabels = isAr ? RATING_LABELS_AR : RATING_LABELS_EN;
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [authorName, setAuthorName] = useState<string>(activeProfile.name);
  const [comment, setComment] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setRating(5);
      setHoverRating(0);
      setAuthorName(activeProfile.name);
      setComment('');
      setSubmitted(false);
    }
  }, [open, product?.id, activeProfile.name]);

  const productReviews = product
    ? existingReviews.filter(
        (r) =>
          r.productName.trim().toLowerCase() === product.name.trim().toLowerCase() ||
          r.productName.includes(product.name)
      )
    : [];

  const displayRating = hoverRating || rating;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !comment.trim()) return;

    const allergies =
      activeProfile.allergies.length > 0
        ? activeProfile.allergies
        : product.freeFrom.length > 0
          ? product.freeFrom.slice(0, 2)
          : (['gluten'] as CommunityReview['allergies']);

    onSubmitReview({
      id: `rev-${Date.now()}`,
      authorName: authorName.trim() || activeProfile.name,
      brandName: product.brandName,
      productName: product.name,
      allergies,
      rating,
      comment: comment.trim(),
      dateLabel: 'ديسمبر 2026',
      verifiedPurchase: true,
    });

    playHapticFeedback('success');
    setSubmitted(true);
  };

  return (
    <AnimatePresence>
      {open && product && (
        <motion.div
          dir={dir}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#093642]/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`${t.home.reviewsBtn}: ${product.name}`}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-orange-200/80 p-5 sm:p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto hm-shadow-hero"
          >
            <div className="flex items-center justify-between gap-3 border-b border-orange-100 pb-3">
              <div className="flex items-center gap-2 text-[#0F4C5C] min-w-0">
                <MessageSquarePlus className="w-5 h-5 text-[#FF5E1A] shrink-0" />
                <h2 className="font-display text-lg font-extrabold truncate">
                  {isAr ? 'تقييم المنتج السريع' : `Quick ${t.home.reviewsBtn}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onClose();
                }}
                aria-label={t.common.close}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 text-[#0F4C5C] hover:bg-[#FFF5EA] active:scale-[0.94] transition-all shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-gradient-to-l from-[#FFF8EE] to-[#F3FCF9] border border-orange-200/70 px-4 py-3">
              <p className="text-[11px] font-bold text-[#FF5E1A]">{product.brandName}</p>
              <p className="font-display text-sm font-extrabold text-[#0F4C5C] mt-0.5">
                {product.name}
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                {activeProfile.allergies.length > 0
                  ? `${t.home.allergensLabel} ${activeProfile.allergies
                      .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                      .join(' · ')}`
                  : isAr
                    ? 'شارك رأيك حول الطعم والأمان مع مجتمع HEALTH MATCH'
                    : 'Share your feedback on taste and safety with HEALTH MATCH'}
              </p>
            </div>

            {submitted ? (
              <div className="py-4 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#059669]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-display text-base font-extrabold text-[#0F4C5C]">
                  {isAr
                    ? 'شكراً لمشاركتك! تم نشر تقييمك بنجاح'
                    : 'Thank you! Your review has been published'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isAr
                    ? `أُضيف تقييمك (${rating} من 5 نجوم) إلى آراء مجتمع HEALTH MATCH وحصلت على +25 نقطة صحة.`
                    : `Your ${rating}/5 rating is now live and +25 health points were credited.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    onClose();
                  }}
                  className="rounded-xl bg-[#0F4C5C] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0B3B49] active:scale-[0.97] transition-all min-h-[42px]"
                >
                  {t.common.close}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="text-xs font-bold text-[#0F4C5C]">
                      {isAr ? 'تقييمك بالنجوم (من 1 إلى 5)' : 'Your Star Rating (1-5)'}
                    </label>
                    <span className="text-xs font-extrabold text-[#FF5E1A] tabular-nums">
                      {displayRating} / 5 · {ratingLabels[displayRating]}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-center gap-2 rounded-2xl border border-orange-200/80 bg-[#FFFCF7] py-2.5 px-3"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    {[1, 2, 3, 4, 5].map((starValue) => {
                      const active = starValue <= displayRating;
                      return (
                        <motion.button
                          key={starValue}
                          type="button"
                          whileTap={{ scale: 1.22 }}
                          whileHover={{ scale: 1.1 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                          onMouseEnter={() => setHoverRating(starValue)}
                          onClick={() => {
                            playHapticFeedback('tap');
                            setRating(starValue);
                          }}
                          aria-label={`${starValue} / 5`}
                          aria-pressed={rating === starValue}
                          className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                            active
                              ? 'text-[#FF8A00] bg-amber-50'
                              : 'text-slate-300 hover:text-amber-300'
                          }`}
                        >
                          <Star className={`w-6 h-6 ${active ? 'fill-current' : ''}`} />
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                    {t.onboarding.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder={t.onboarding.namePlaceholder}
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#FF5E1A] focus:outline-none min-h-[42px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                    {isAr ? 'تعليقك وتجربتك مع المنتج' : 'Your Experience & Review'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      isAr
                        ? 'شارك تجربتك مع المنتج، الطعم، وملاءمته لحساسيتك...'
                        : 'Share taste, quality, and allergy safety feedback...'
                    }
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#FF5E1A] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      onClose();
                    }}
                    className="rounded-xl border border-orange-200 px-4 py-2.5 text-xs font-bold text-[#0F4C5C] hover:bg-[#FFF5EA] min-h-[42px]"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={!comment.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] active:scale-[0.97] disabled:opacity-50 transition-all min-h-[42px]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isAr ? 'نشر التقييم (+25 نقطة)' : 'Publish (+25 pts)'}</span>
                  </button>
                </div>
              </form>
            )}

            {productReviews.length > 0 && (
              <div className="border-t border-orange-100 pt-3 space-y-2">
                <p className="text-xs font-bold text-[#0F4C5C]">
                  {t.home.reviewsBtn} ({productReviews.length})
                </p>
                <div className="space-y-2 max-h-36 overflow-y-auto ps-1">
                  {productReviews.slice(0, 3).map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-orange-100 bg-[#FFFCF7] px-3 py-2 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F4C5C]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#FF8A00] font-bold tabular-nums">
                          <Star className="w-3 h-3 fill-current" />
                          <span>{rev.rating}.0</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
