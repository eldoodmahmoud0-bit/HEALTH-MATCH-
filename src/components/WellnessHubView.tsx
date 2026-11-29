import { useMemo, useState } from 'react';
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
    const nextHistory = [...messages, { role: 'user' as const, text: prompt }];
    setMessages(nextHistory);
    if (!textOverride) setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: messages,
          profile: {
            name: activeProfile.name,
            age: activeProfile.age,
            gender: activeProfile.gender,
            allergies: activeProfile.allergies,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر الرد في الوقت الحالي.');
      }
      setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
      playHapticFeedback('success');
    } catch (err) {
      playHapticFeedback('alert');
      setChatError(err instanceof Error ? err.message : 'تعذر الاتصال بالمساعد الصحي.');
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-neutral-900">
            ركن الصحة · الوصفات الآمنة والمساعد الذكي والمجتمع
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            مخصص لملف <span className="font-bold text-neutral-900">{activeProfile.name}</span>
            {activeProfile.allergies.length > 0
              ? ` · يتجنب: ${activeProfile.allergies.map(formatAllergyLabel).join('، ')}`
              : ''}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl bg-neutral-100 p-1 self-start">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('recipes');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              section === 'recipes'
                ? 'bg-white text-[#E04F00] shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <ChefHat className="w-4 h-4" />
            <span>وصفات آمنة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('assistant');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              section === 'assistant'
                ? 'bg-white text-[#E04F00] shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>المساعد الذكي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('reviews');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
              section === 'reviews'
                ? 'bg-white text-[#E04F00] shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>تقييمات المجتمع</span>
          </button>
        </div>
      </div>

      {/* Safe Recipes */}
      {section === 'recipes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {matchingRecipes.map(({ recipe, safeForUser }) => {
            const linkedProducts = PRODUCTS_CATALOG.filter((p) =>
              recipe.linkedProductIds.includes(p.id)
            );
            return (
              <article
                key={recipe.id}
                className="rounded-2xl border border-neutral-200 bg-white overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-neutral-100 overflow-hidden">
                    {recipe.image && (
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-neutral-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {recipe.prepMinutes} دقيقة · {recipe.servings} حصص
                      </span>
                      <span
                        className={`font-bold ${
                          safeForUser ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {safeForUser ? 'آمنة 100% لملفك' : 'راجع المكونات'}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-neutral-900 leading-snug">
                      {recipe.title}
                    </h2>
                    <p className="text-xs text-neutral-600 leading-relaxed">{recipe.summary}</p>

                    <div className="space-y-1.5 pt-2 border-t border-neutral-100">
                      <p className="text-xs font-bold text-neutral-800">المكونات</p>
                      <ul className="space-y-1 text-xs text-neutral-600 list-disc pr-4">
                        {recipe.ingredients.map((ing, i) => (
                          <li key={i}>{ing}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-neutral-100">
                      <p className="text-xs font-bold text-neutral-800">طريقة التحضير</p>
                      <ol className="space-y-1 text-xs text-neutral-600 list-decimal pr-4">
                        {recipe.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>

                {linkedProducts.length > 0 && (
                  <div className="px-5 pb-5 pt-3 border-t border-neutral-100 space-y-3">
                    <div className="flex items-center gap-3">
                      <ProductStudioImage product={linkedProducts[0]} variant="thumb" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-neutral-900 truncate">
                          {linkedProducts[0].name}
                        </p>
                        <p className="text-[11px] text-neutral-500 tabular-nums">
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
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E04F00] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#C44400] transition-colors min-h-[42px]"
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
        </div>
      )}

      {/* AI Health Assistant */}
      {section === 'assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-2xl border border-neutral-200 bg-[#FFF7F2] p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#E04F00]">
              <Bot className="w-5 h-5" />
              <span>سياق الملف الشخصي</span>
            </div>
            <p className="text-xs text-neutral-700 leading-relaxed">
              تعتمد الإجابات تلقائياً على بيانات <strong>{activeProfile.name}</strong> ({activeProfile.age}{' '}
              سنة، {activeProfile.gender}) والحساسيات المختارة:{' '}
              {activeProfile.allergies.length > 0
                ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
                : 'لا توجد'}
              .
            </p>
            <div className="space-y-2 pt-2 border-t border-orange-200/70">
              <p className="text-xs font-bold text-neutral-800">أسئلة مقترحة</p>
              {SUGGESTED_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="w-full text-right rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-800 hover:border-[#E04F00] transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-neutral-200 bg-white flex flex-col h-[520px]">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#E04F00] text-white'
                        : 'bg-neutral-100 text-neutral-900'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-end">
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-xs text-neutral-600">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E04F00]" />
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
              className="border-t border-neutral-200 p-4 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اسأل عن المكونات، البدائل الآمنة، أو توفر المنتجات..."
                className="flex-1 rounded-xl border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#E04F00] focus:outline-none min-h-[44px]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E04F00] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C44400] disabled:opacity-50 min-h-[44px]"
              >
                <Send className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Community Reviews */}
      {section === 'reviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setReviewFilterAllergy('all');
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                  reviewFilterAllergy === 'all'
                    ? 'bg-[#E04F00] text-white'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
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
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                    reviewFilterAllergy === cat.id
                      ? 'bg-[#E04F00] text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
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
                  className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-neutral-900">
                          {rev.authorName}
                        </h3>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            شراء موثق
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {rev.brandName} · {rev.productName} · {rev.dateLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[#E04F00] text-xs font-bold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-neutral-500">
                    الحساسية: {rev.allergies.map(formatAllergyLabel).join(' · ')}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 rounded-2xl border border-neutral-200 bg-[#FFF7F2] p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-neutral-900">
              شارك تجربتك مع المنتج
            </h3>
            <p className="text-xs text-neutral-600">
              ساعد عائلات الإسكندرية والساحل في اختيار المنتجات الآمنة واحصل على +25 نقطة صحة.
            </p>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">اسمك</label>
              <input
                type="text"
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                required
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm min-h-[42px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">الشركة</label>
                <select
                  value={reviewBrand}
                  onChange={(e) => setReviewBrand(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm min-h-[42px]"
                >
                  {BRANDS_DIRECTORY.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">التقييم</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm min-h-[42px]"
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
              <label className="block text-xs font-semibold text-neutral-700 mb-1">المنتج</label>
              <select
                value={reviewProduct}
                onChange={(e) => setReviewProduct(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm min-h-[42px]"
              >
                {PRODUCTS_CATALOG.slice(0, 7).map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                رأيك وتجربتك
              </label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب تجربتك مع المكونات أو التوصيل من الفرع..."
                className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#E04F00] px-5 py-3 text-sm font-bold text-white hover:bg-[#C44400] transition-colors min-h-[44px]"
            >
              نشر التقييم (+25 نقطة صحة)
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
