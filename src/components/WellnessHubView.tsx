import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  ChefHat,
  Clock,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  PRODUCTS_CATALOG,
  SAFE_RECIPES,
  formatAllergyLabel,
} from '../data/catalog';
import type {
  AllergyKey,
  CommunityReview,
  FamilyProfile,
  Product,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { ProductStudioImage } from './ProductStudioImage';

interface WellnessHubViewProps {
  activeProfile: FamilyProfile;
  reviews: CommunityReview[];
  onAddReview: (review: CommunityReview) => void;
  onAddToCart: (product: Product) => void;
}

type WellnessSection = 'recipes' | 'assistant' | 'reviews';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const SUGGESTED_PROMPTS = [
  'ما هي أفضل الوجبات الخفيفة الآمنة في فروعكم حسب حساسيتي؟',
  'ما الكلمات الخفية على ملصقات الطعام التي تدل على اللاكتوز أو الصويا؟',
  'اقترح لي فطوراً صحياً للأطفال بدون مكسرات أو جلوتين.',
];

export function WellnessHubView({
  activeProfile,
  reviews,
  onAddReview,
  onAddToCart,
}: WellnessHubViewProps) {
  const [section, setSection] = useState<WellnessSection>('recipes');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: `أهلاً بك يا ${activeProfile.name}. أنا المساعد الصحي الذكي في HEALTH MATCH. يتابع ملفك النشط: ${
        activeProfile.allergies.length > 0
          ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
          : 'فحص عام للحساسية'
      }. اسألني عن المكونات الخفية، البدائل الآمنة، أو توفر المنتجات في فروع الإسكندرية والساحل.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (section === 'assistant' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, chatLoading, section]);

  const [reviewFilterAllergy, setReviewFilterAllergy] = useState<AllergyKey | 'all'>('all');
  const [reviewAuthor, setReviewAuthor] = useState(activeProfile.name);
  const [reviewBrand, setReviewBrand] = useState(BRANDS_DIRECTORY[0].name);
  const [reviewProduct, setReviewProduct] = useState(PRODUCTS_CATALOG[0].name);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const matchingRecipes = useMemo(() => {
    return SAFE_RECIPES.map((recipe) => {
      const safeForUser = activeProfile.allergies.every((a) => recipe.freeFrom.includes(a));
      return { recipe, safeForUser };
    });
  }, [activeProfile.allergies]);

  const filteredReviews = useMemo(() => {
    if (reviewFilterAllergy === 'all') return reviews;
    return reviews.filter((r) => r.allergies.includes(reviewFilterAllergy));
  }, [reviews, reviewFilterAllergy]);

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? chatInput).trim();
    if (!prompt || chatLoading) return;

    playHapticFeedback('tap');
    const historyToSend = messages.slice(1);
    const nextHistory = [...messages, { role: 'user' as const, text: prompt }];
    setMessages(nextHistory);
    if (!textOverride) setChatInput('');
    setChatLoading(true);
    setChatError(null);

    const buildOfflineReply = () => {
      const allergies = activeProfile.allergies || [];
      const tips: string[] = [];
      if (allergies.includes('lactose') || prompt.includes('لاكتوز') || prompt.includes('حليب')) {
        tips.push('• بدائل اللاكتوز المتاحة محلياً: حليب المراعي الخالي من اللاكتوز، لبنيتا خالي من اللاكتوز، وجهينة شوفان.');
      }
      if (allergies.includes('gluten') || prompt.includes('جلوتين') || prompt.includes('مكرون') || prompt.includes('خبز')) {
        tips.push('• بدائل الجلوتين المتاحة محلياً: مكرونة حواء بالذرة والأرز، ومنتجات دكتور شار وسنابل.');
      }
      if (allergies.includes('nuts') || prompt.includes('مكسرات')) {
        tips.push('• بدائل المكسرات: زبدة بذور عباد الشمس من أبو عوف وطحينة الرشيدي الميزان الصافية.');
      }
      if (allergies.includes('skin_allergies') || prompt.includes('بشر') || prompt.includes('شمس')) {
        tips.push('• للعناية بالبشرة الحساسة: منتجات لاروش بوزيه توليريان وسيرافي الخالية من العطور والبارابين.');
      }
      if (tips.length === 0) {
        tips.push('• يمكنك استخدام «الماسح» الآن حتى بدون إنترنت لفحص باركودات الكتالوج المحفوظ أو كتابة المكونات يدوياً.');
      }
      return `رد محلي (وضع عدم الاتصال) لملف ${activeProfile.name}:\n\n${tips.join('\n')}\n\n• الخط الساخن للفروع والتوصيل: 15260.`;
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setMessages((prev) => [...prev, { role: 'model', text: buildOfflineReply() }]);
        playHapticFeedback('success');
        return;
      }

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: historyToSend,
          profile: {
            name: activeProfile.name,
            age: activeProfile.age,
            gender: activeProfile.gender,
            allergies: activeProfile.allergies,
          },
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'تعذر الرد في الوقت الحالي.');
      }
      setMessages((prev) => [...prev, { role: 'model', text: data.reply! }]);
      playHapticFeedback('success');
    } catch {
      setMessages((prev) => [...prev, { role: 'model', text: buildOfflineReply() }]);
      playHapticFeedback('success');
    } finally {
      setChatLoading(false);
    }
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    playHapticFeedback('success');
    onAddReview({
      id: `rev-${Date.now()}`,
      authorName: reviewAuthor.trim() || activeProfile.name,
      brandName: reviewBrand,
      productName: reviewProduct,
      allergies: activeProfile.allergies.length > 0 ? activeProfile.allergies : ['gluten'],
      rating: reviewRating,
      comment: reviewComment.trim(),
      dateLabel: 'نوفمبر 2026',
      verifiedPurchase: true,
    });
    setReviewComment('');
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
            ركن الصحة · الوصفات الآمنة والمساعد الذكي والمجتمع
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            مخصص لملف <span className="font-bold text-[#0F4C5C]">{activeProfile.name}</span>
            {activeProfile.allergies.length > 0
              ? ` · يتجنب: ${activeProfile.allergies.map(formatAllergyLabel).join('، ')}`
              : ''}
          </p>
        </div>

        <div className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 rounded-2xl bg-gradient-to-l from-[#FFF0DC] to-[#E6FBF3] border border-orange-200/80 p-1.5 self-start hm-shadow-card max-w-full">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('recipes');
            }}
            className={`relative inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'recipes'
                ? 'text-[#FF5E1A]'
                : 'text-slate-600 hover:text-[#0F4C5C]'
            }`}
          >
            {section === 'recipes' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white shadow-sm"
              />
            )}
            <ChefHat className="w-4 h-4 relative z-10" />
            <span className="relative z-10">وصفات آمنة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('assistant');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'assistant'
                ? 'text-[#FF5E1A]'
                : 'text-slate-600 hover:text-[#0F4C5C]'
            }`}
          >
            {section === 'assistant' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white shadow-sm"
              />
            )}
            <Bot className="w-4 h-4 relative z-10" />
            <span className="relative z-10">المساعد الذكي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('reviews');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'reviews'
                ? 'text-[#FF5E1A]'
                : 'text-slate-600 hover:text-[#0F4C5C]'
            }`}
          >
            {section === 'reviews' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white shadow-sm"
              />
            )}
            <MessageSquare className="w-4 h-4 relative z-10" />
            <span className="relative z-10">تقييمات المجتمع</span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
      {/* Safe Recipes */}
      {section === 'recipes' && (
        <motion.div
          key="wellness-recipes"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          {matchingRecipes.map(({ recipe, safeForUser }) => {
            const linkedProducts = PRODUCTS_CATALOG.filter((p) =>
              recipe.linkedProductIds.includes(p.id)
            );
            return (
              <article
                key={recipe.id}
                className="group rounded-3xl border border-orange-200/80 bg-white overflow-hidden flex flex-col justify-between hm-shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-orange-300 hover:hm-shadow-card-hover"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#FFF1DF] to-[#ECFDF5] overflow-hidden">
                    {recipe.image && (
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    )}
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#FF5E1A]" />
                        {recipe.prepMinutes} دقيقة · {recipe.servings} حصص
                      </span>
                      <span
                        className={`font-bold ${
                          safeForUser ? 'text-[#059669]' : 'text-amber-700'
                        }`}
                      >
                        {safeForUser ? 'آمنة 100% لملفك' : 'راجع المكونات'}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] leading-snug">
                      {recipe.title}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{recipe.summary}</p>

                    <div className="space-y-1.5 pt-2 border-t border-orange-100">
                      <p className="text-xs font-bold text-[#0F4C5C]">المكونات</p>
                      <ul className="space-y-1 text-xs text-slate-600 list-disc pr-4">
                        {recipe.ingredients.map((ing, i) => (
                          <li key={i}>{ing}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-orange-100">
                      <p className="text-xs font-bold text-[#0F4C5C]">طريقة التحضير</p>
                      <ol className="space-y-1 text-xs text-slate-600 list-decimal pr-4">
                        {recipe.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>

                {linkedProducts.length > 0 && (
                  <div className="px-5 pb-5 pt-3 border-t border-orange-100 space-y-3 bg-[#FFFCF7]">
                    <div className="flex items-center gap-3">
                      <ProductStudioImage product={linkedProducts[0]} variant="thumb" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#0F4C5C] truncate">
                          {linkedProducts[0].name}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {linkedProducts[0].brandName} · {linkedProducts[0].priceEgp} ج.م
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('success');
                        linkedProducts.forEach((p) => onAddToCart(p));
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[42px]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        اطلب مكونات الوصفة ({linkedProducts.reduce((s, p) => s + p.priceEgp, 0)} ج.م)
                      </span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </motion.div>
      )}

      {/* AI Health Assistant */}
      {section === 'assistant' && (
        <motion.div
          key="wellness-assistant"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-4 rounded-3xl border border-orange-200/80 bg-gradient-to-br from-[#FFEDD6] via-[#FFF9F0] to-[#DFF9EE] p-5 space-y-4 hm-shadow-card">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#FF5E1A]">
              <Bot className="w-5 h-5" />
              <span>سياق الملف الشخصي</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              تعتمد الإجابات تلقائياً على بيانات <strong>{activeProfile.name}</strong> ({activeProfile.age}{' '}
              سنة، {activeProfile.gender}) والحساسيات المختارة:{' '}
              {activeProfile.allergies.length > 0
                ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
                : 'لا توجد'}
              .
            </p>
            <div className="space-y-2 pt-2 border-t border-orange-200/70">
              <p className="text-xs font-bold text-[#0F4C5C]">أسئلة مقترحة</p>
              {SUGGESTED_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="w-full text-right rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs font-medium text-[#17252A] hover:border-[#FF5E1A] hover:bg-[#FFF8F0] transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-orange-200/80 bg-white flex flex-col h-[480px] sm:h-[520px] hm-shadow-card">
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                        : 'bg-[#F0FDFA] border border-teal-100 text-[#0F4C5C]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-end">
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-[#FFF5EA] px-4 py-3 text-xs text-[#0F4C5C]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF5E1A]" />
                    <span>جارٍ مراجعة دليل الحساسية والتغذية...</span>
                  </div>
                </div>
              )}
              {chatError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="border-t border-orange-100 p-4 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اسأل عن المكونات، البدائل الآمنة، أو توفر المنتجات..."
                className="flex-1 rounded-xl border border-orange-200 px-4 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-50 min-h-[44px]"
              >
                <Send className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </motion.div>
      )}

      {/* Community Reviews */}
      {section === 'reviews' && (
        <motion.div
          key="wellness-reviews"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setReviewFilterAllergy('all');
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold min-h-[38px] transition-all ${
                  reviewFilterAllergy === 'all'
                    ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                    : 'bg-[#FFF4E6] text-[#0F4C5C] hover:bg-orange-100'
                }`}
              >
                جميع التقييمات
              </button>
              {ALLERGY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setReviewFilterAllergy(cat.id);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold min-h-[38px] transition-all ${
                    reviewFilterAllergy === cat.id
                      ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                      : 'bg-[#FFF4E6] text-[#0F4C5C] hover:bg-orange-100'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {filteredReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-orange-200/70 bg-white p-5 space-y-2.5 hm-shadow-card transition-all hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-extrabold text-[#0F4C5C]">
                          {rev.authorName}
                        </h3>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            شراء موثق
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {rev.brandName} · {rev.productName} · {rev.dateLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[#FF8A00] text-xs font-bold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-slate-500">
                    الحساسية: {rev.allergies.map(formatAllergyLabel).join(' · ')}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 rounded-3xl border border-orange-200/80 bg-gradient-to-br from-[#FFEDD6] via-[#FFF9F0] to-[#DFF9EE] p-6 space-y-4 hm-shadow-card"
          >
            <h3 className="font-display text-lg font-extrabold text-[#0F4C5C]">
              شارك تجربتك مع المنتج
            </h3>
            <p className="text-xs text-slate-600">
              ساعد عائلات الإسكندرية والساحل في اختيار المنتجات الآمنة واحصل على +25 نقطة صحة.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1">اسمك</label>
              <input
                type="text"
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                required
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1">الشركة</label>
                <select
                  value={reviewBrand}
                  onChange={(e) => setReviewBrand(e.target.value)}
                  className="w-full rounded-xl border border-orange-200 bg-white px-3 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
                >
                  {BRANDS_DIRECTORY.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] mb-1">التقييم</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-orange-200 bg-white px-3 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} نجوم
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1">المنتج</label>
              <select
                value={reviewProduct}
                onChange={(e) => setReviewProduct(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-white px-3 py-2.5 text-sm min-h-[42px] focus:border-[#FF5E1A] focus:outline-none"
              >
                {PRODUCTS_CATALOG.slice(0, 7).map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1">
                رأيك وتجربتك
              </label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب تجربتك مع المكونات أو التوصيل من الفرع..."
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(255,94,26,0.45)] hover:from-[#E64D0D] hover:to-[#F57C00] active:scale-[0.97] transition-all min-h-[44px]"
            >
              نشر التقييم (+25 نقطة صحة)
            </button>
          </form>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
