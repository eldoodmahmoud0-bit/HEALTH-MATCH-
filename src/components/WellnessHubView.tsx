import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  Bot,
  CheckCircle2,
  CheckSquare,
  ChefHat,
  Clock,
  Leaf,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Square,
  Star,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  PRODUCTS_CATALOG,
  formatAllergyLabel,
} from '../data/catalog';
import type {
  AllergyKey,
  CommunityReview,
  FamilyProfile,
  Product,
  SafeRecipe,
  ShoppingListItem,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { ensureLocalRecipesSeed, logActivityEvent } from '../utils/offlineSync';
import { ProductStudioImage } from './ProductStudioImage';

interface WellnessHubViewProps {
  activeProfile: FamilyProfile;
  reviews: CommunityReview[];
  onAddReview: (review: CommunityReview) => void;
  onAddToCart: (product: Product) => void;
  shoppingList: ShoppingListItem[];
  completedRecipeIds: string[];
  onAddRecipeIngredientsToShoppingList: (recipe: SafeRecipe) => void;
  onAddManualShoppingItem: (name: string) => void;
  onToggleShoppingItem: (id: string) => void;
  onRemoveShoppingItem: (id: string) => void;
  onClearPurchasedShoppingItems: () => void;
  onCompleteSafeRecipe: (recipe: SafeRecipe) => void;
}

type WellnessSection = 'recipes' | 'shopping' | 'assistant' | 'reviews';

type RecipeFilterKey =
  | 'all'
  | 'profile_match'
  | 'dairy_free'
  | 'gluten_free'
  | 'vegetarian'
  | 'egg_free';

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
  shoppingList,
  completedRecipeIds,
  onAddRecipeIngredientsToShoppingList,
  onAddManualShoppingItem,
  onToggleShoppingItem,
  onRemoveShoppingItem,
  onClearPurchasedShoppingItems,
  onCompleteSafeRecipe,
}: WellnessHubViewProps) {
  const [section, setSection] = useState<WellnessSection>('recipes');
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilterKey>('all');
  const [expandedTipIds, setExpandedTipIds] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedRecipeIds, setAddedRecipeIds] = useState<Record<string, boolean>>({});
  const [manualItemInput, setManualItemInput] = useState('');

  const recipesCatalog = useMemo(() => ensureLocalRecipesSeed(), []);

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

  const enrichedRecipes = useMemo(() => {
    const userAllergies = activeProfile.allergies || [];
    return recipesCatalog.map((recipe) => {
      const conflicts = userAllergies.filter(
        (a) => recipe.contains.includes(a) || !recipe.freeFrom.includes(a)
      );
      const safeForUser = conflicts.length === 0;
      return { recipe, safeForUser, conflicts };
    });
  }, [recipesCatalog, activeProfile.allergies]);

  const profileSafeCount = useMemo(
    () => enrichedRecipes.filter((item) => item.safeForUser).length,
    [enrichedRecipes]
  );

  const filteredRecipes = useMemo(() => {
    return enrichedRecipes.filter(({ recipe, safeForUser }) => {
      switch (recipeFilter) {
        case 'profile_match':
          return safeForUser;
        case 'dairy_free':
          return recipe.freeFrom.includes('lactose') && !recipe.contains.includes('lactose');
        case 'gluten_free':
          return recipe.freeFrom.includes('gluten') && !recipe.contains.includes('gluten');
        case 'vegetarian':
          return recipe.isVegan === true;
        case 'egg_free':
          return recipe.freeFrom.includes('eggs') && !recipe.contains.includes('eggs');
        case 'all':
        default:
          return true;
      }
    });
  }, [enrichedRecipes, recipeFilter]);

  const recipeFilterOptions: Array<{ key: RecipeFilterKey; label: string; count: number }> =
    useMemo(
      () => [
        { key: 'all', label: 'الكل', count: enrichedRecipes.length },
        {
          key: 'profile_match',
          label:
            activeProfile.allergies.length > 0 ? 'مطابق لملف حساسيتي' : 'آمنة للجميع',
          count: profileSafeCount,
        },
        {
          key: 'dairy_free',
          label: 'خالٍ من الألبان',
          count: enrichedRecipes.filter(
            ({ recipe }) =>
              recipe.freeFrom.includes('lactose') && !recipe.contains.includes('lactose')
          ).length,
        },
        {
          key: 'gluten_free',
          label: 'خالٍ من الجلوتين',
          count: enrichedRecipes.filter(
            ({ recipe }) =>
              recipe.freeFrom.includes('gluten') && !recipe.contains.includes('gluten')
          ).length,
        },
        {
          key: 'vegetarian',
          label: 'مناسب للنباتيين',
          count: enrichedRecipes.filter(({ recipe }) => recipe.isVegan === true).length,
        },
        {
          key: 'egg_free',
          label: 'خالٍ من البيض',
          count: enrichedRecipes.filter(
            ({ recipe }) => recipe.freeFrom.includes('eggs') && !recipe.contains.includes('eggs')
          ).length,
        },
      ],
      [enrichedRecipes, activeProfile.allergies.length, profileSafeCount]
    );

  const toggleRecipeSafeTip = (recipeId: string, recipeTitle: string) => {
    playHapticFeedback('tap');
    setExpandedTipIds((prev) => {
      const nextOpen = !prev[recipeId];
      if (nextOpen) {
        logActivityEvent({
          actionType: 'recipe_tip_viewed',
          profileId: activeProfile.id,
          profileName: activeProfile.name,
          productName: recipeTitle,
          details: 'عرض نصيحة البديل الآمن في ركن الصحة',
        });
      }
      return { ...prev, [recipeId]: nextOpen };
    });
  };

  const filteredReviews = useMemo(() => {
    if (reviewFilterAllergy === 'all') return reviews;
    return reviews.filter((r) => r.allergies.includes(reviewFilterAllergy));
  }, [reviews, reviewFilterAllergy]);

  const shoppingStats = useMemo(() => {
    const total = shoppingList.length;
    const purchased = shoppingList.filter((i) => i.purchased).length;
    const alerts = shoppingList.filter((i) => !i.purchased && i.alertLevel !== 'safe').length;
    const safeRemaining = shoppingList.filter((i) => !i.purchased && i.alertLevel === 'safe').length;
    return { total, purchased, alerts, safeRemaining, remaining: total - purchased };
  }, [shoppingList]);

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
    <div dir="rtl" className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/70 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-50 text-balance">
            ركن الصحة · الوصفات المصرية الصحية والمساعد الذكي
          </h1>
          <p className="text-sm text-slate-600 dark:text-teal-200/80 mt-1">
            مخصص لملف <span className="font-bold text-[#0F4C5C] dark:text-white">{activeProfile.name}</span>
            {activeProfile.allergies.length > 0
              ? ` · يتجنب: ${activeProfile.allergies.map(formatAllergyLabel).join('، ')}`
              : ' · فحص عام للحساسية (متاح أوفلاين)'}
          </p>
        </div>

        <div className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 rounded-2xl bg-gradient-to-l from-[#FFF0DC] to-[#E6FBF3] dark:from-[#0C2933] dark:to-[#0A2229] border border-orange-200/80 dark:border-teal-800 p-1.5 self-start hm-shadow-card max-w-full">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('recipes');
            }}
            className={`relative inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'recipes'
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-teal-200 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {section === 'recipes' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#103844] shadow-sm"
              />
            )}
            <ChefHat className="w-4 h-4 relative z-10" />
            <span className="relative z-10">وصفات مصرية صحية</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('shopping');
            }}
            className={`relative inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'shopping'
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-teal-200 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {section === 'shopping' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#103844] shadow-sm"
              />
            )}
            <ShoppingCart className="w-4 h-4 relative z-10" />
            <span className="relative z-10">
              قائمة التسوق الآمنة{shoppingStats.remaining > 0 ? ` (${shoppingStats.remaining})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('assistant');
            }}
            className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'assistant'
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-teal-200 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {section === 'assistant' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#103844] shadow-sm"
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
                ? 'text-[#FF5E1A] dark:text-amber-300'
                : 'text-slate-600 dark:text-teal-200 hover:text-[#0F4C5C] dark:hover:text-white'
            }`}
          >
            {section === 'reviews' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#103844] shadow-sm"
              />
            )}
            <MessageSquare className="w-4 h-4 relative z-10" />
            <span className="relative z-10">تقييمات المجتمع</span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
      {/* Healthy Egyptian Recipes */}
      {section === 'recipes' && (
        <motion.div
          key="wellness-recipes"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Auto Profile Match Summary + Quick Allergy Filters */}
          <div className="rounded-3xl border border-teal-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 space-y-4 hm-shadow-card">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
                  <Sparkles className="w-4 h-4 text-[#137868] dark:text-emerald-400 shrink-0" />
                  <span>فلاتر الحساسيات والحالة الصحية (متاحة أوفلاين)</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed">
                  {activeProfile.allergies.length > 0 ? (
                    <>
                      تمت مطابقة الوصفات تلقائياً مع ملف{' '}
                      <strong className="text-[#0F4C5C] dark:text-white">{activeProfile.name}</strong> (
                      {activeProfile.allergies.map(formatAllergyLabel).join('، ')}) — تتوفر{' '}
                      <span className="font-bold text-[#059669] dark:text-emerald-300 tabular-nums">
                        {profileSafeCount} وصفات
                      </span>{' '}
                      مناسبة مباشرة، مع بدائل آمنة للبقية.
                    </>
                  ) : (
                    <>
                      يعرض القسم أكلات مصرية شهيرة بنسخة صحية خفيفة مع تنبيهات المكونات والبدائل الآمنة. يمكنك تحديد حساسياتك من «حسابي» لتفعيل التنبيه التلقائي.
                    </>
                  )}
                </p>
              </div>

              <div className="text-xs font-semibold text-slate-500 dark:text-teal-300/80 tabular-nums shrink-0">
                المعروض الآن: {filteredRecipes.length} من {enrichedRecipes.length} وصفة
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {recipeFilterOptions.map((opt) => {
                const active = recipeFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setRecipeFilter(opt.key);
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#137868] bg-gradient-to-l from-[#137868] to-[#0F4C5C] text-white shadow-sm'
                        : 'border-teal-200/80 dark:border-teal-800 bg-[#F8FDFC] dark:bg-[#0C2933] text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-emerald-200' : 'text-slate-500 dark:text-teal-300/80'
                      }`}
                    >
                      ({opt.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredRecipes.length === 0 ? (
            <div className="rounded-3xl border border-teal-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-8 text-center space-y-3 hm-shadow-card">
              <p className="text-sm font-bold text-[#0F4C5C] dark:text-teal-50">
                لا توجد وصفات مطابقة لهذا الفلتر حالياً.
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setRecipeFilter('all');
                }}
                className="inline-flex items-center justify-center rounded-xl bg-[#137868] px-5 py-2.5 text-xs font-bold text-white min-h-[44px]"
              >
                عرض جميع الوصفات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {filteredRecipes.map(({ recipe, safeForUser, conflicts }) => {
                const linkedProducts = PRODUCTS_CATALOG.filter((p) =>
                  recipe.linkedProductIds.includes(p.id)
                );
                const tipExpanded = Boolean(expandedTipIds[recipe.id]);
                const imageFailed = Boolean(failedImages[recipe.id]) || !recipe.image;

                return (
                  <article
                    key={recipe.id}
                    className="group rounded-3xl border border-orange-200/80 dark:border-teal-800/80 bg-white dark:bg-[#081F26] overflow-hidden flex flex-col justify-between hm-shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-teal-300 dark:hover:border-teal-600 hover:hm-shadow-card-hover"
                  >
                    <div>
                      <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#FFF1DF] to-[#ECFDF5] dark:from-[#0E2F39] dark:to-[#071C22] overflow-hidden">
                        {!imageFailed && recipe.image ? (
                          <img
                            src={recipe.image}
                            alt={recipe.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [recipe.id]: true }))
                            }
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="h-full w-full flex flex-col items-center justify-center gap-2 p-6 text-center text-[#0F4C5C] dark:text-teal-200">
                            <UtensilsCrossed className="w-8 h-8 opacity-75" />
                            <span className="text-xs font-bold">{recipe.title}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-3.5">
                        {/* Unboxed Single-Line Metadata */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-teal-300/85 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#FF5E1A] shrink-0" />
                            <span>
                              {recipe.prepMinutes} دقيقة · {recipe.servings} حصص
                              {recipe.caloriesEstimate ? ` · ${recipe.caloriesEstimate}` : ''}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              safeForUser
                                ? 'text-[#059669] dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {safeForUser ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>آمنة 100% لملفك</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  تحتوي: {conflicts.map(formatAllergyLabel).join('، ')}
                                </span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50 leading-snug text-balance">
                            {recipe.title}
                          </h2>
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#137868] dark:text-emerald-300">
                            <Leaf className="w-3.5 h-3.5 shrink-0" />
                            <span>مستوى الخفة الصحية: {recipe.lightnessLevel}</span>
                          </p>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-teal-100/80 leading-relaxed">
                          {recipe.summary}
                        </p>

                        {/* Allergen Alerts Block */}
                        <div className="pt-2.5 border-t border-slate-200/80 dark:border-teal-800/70 space-y-2">
                          <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                            بطاقات تنبيه الحساسيات
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {recipe.allergenNotices.map((notice, idx) => (
                              <div
                                key={`${recipe.id}-notice-${idx}`}
                                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                                  notice.tone === 'warning'
                                    ? 'border-rose-200 dark:border-rose-800/80 bg-rose-50/90 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                                    : 'border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                                }`}
                              >
                                {notice.tone === 'warning' ? (
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600 dark:text-rose-300" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
                                )}
                                <span className="truncate">{notice.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Key Ingredients */}
                        <div className="space-y-1.5 pt-2.5 border-t border-slate-200/80 dark:border-teal-800/70">
                          <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                            المكونات الأساسية
                          </p>
                          <ul className="space-y-1 text-xs text-slate-600 dark:text-teal-100/80 list-disc pr-4">
                            {recipe.ingredients.map((ing, i) => (
                              <li key={i}>{ing}</li>
                            ))}
                          </ul>
                        </div>

                        {/* Prep Steps */}
                        <div className="space-y-1.5 pt-2.5 border-t border-slate-200/80 dark:border-teal-800/70">
                          <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                            طريقة التحضير المختصرة
                          </p>
                          <ol className="space-y-1 text-xs text-slate-600 dark:text-teal-100/80 list-decimal pr-4">
                            {recipe.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>

                        {/* Smart Safe Shopping List + Complete Recipe Points Buttons */}
                        <div className="pt-2 border-t border-slate-200/80 dark:border-teal-800/70 space-y-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                playHapticFeedback('success');
                                onAddRecipeIngredientsToShoppingList(recipe);
                                setAddedRecipeIds((prev) => ({ ...prev, [recipe.id]: true }));
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-teal-300 dark:border-teal-600 bg-[#F0FDFA] dark:bg-[#0D2E38] px-3.5 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868] hover:bg-[#E1FAF4] dark:hover:bg-[#123D4A] transition-colors min-h-[44px]"
                            >
                              <ShoppingCart className="w-4 h-4 shrink-0 text-[#137868] dark:text-emerald-300" />
                              <span>أضف المكونات لقائمة التسوق</span>
                            </button>

                            {addedRecipeIds[recipe.id] && (
                              <button
                                type="button"
                                onClick={() => {
                                  playHapticFeedback('tap');
                                  setSection('shopping');
                                }}
                                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F4C5C] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#0B3A46] min-h-[44px] whitespace-nowrap shrink-0"
                              >
                                <ListChecks className="w-4 h-4" />
                                <span>عرض القائمة</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onCompleteSafeRecipe(recipe)}
                            disabled={completedRecipeIds.includes(recipe.id)}
                            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all min-h-[44px] ${
                              completedRecipeIds.includes(recipe.id)
                                ? 'border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-default'
                                : 'border border-orange-300 dark:border-amber-600/60 bg-gradient-to-l from-[#FFF3E3] to-[#FFF9EE] dark:from-amber-950/40 dark:to-[#0C2933] text-[#FF5E1A] dark:text-amber-300 hover:border-[#FF5E1A]'
                            }`}
                          >
                            <Award className="w-4 h-4 shrink-0" />
                            <span>
                              {completedRecipeIds.includes(recipe.id)
                                ? 'تم تحضير الوصفة وتسجيل +20 نقطة صحة'
                                : 'أتممت تحضير الوصفة الآمنة (+20 نقطة صحة)'}
                            </span>
                          </button>
                        </div>

                        {/* Interactive Safe Alternative / Health Tip Button */}
                        <div className="pt-2 border-t border-slate-200/80 dark:border-teal-800/70 space-y-2.5">
                          <button
                            type="button"
                            onClick={() => toggleRecipeSafeTip(recipe.id, recipe.title)}
                            aria-expanded={tipExpanded}
                            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition-colors min-h-[44px] ${
                              !safeForUser || tipExpanded
                                ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                                : 'border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2E38] text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868]'
                            }`}
                          >
                            <Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />
                            <span>
                              {tipExpanded
                                ? 'إخفاء البديل الآمن والنصيحة الصحية'
                                : 'بديل آمن · نصيحة صحية'}
                            </span>
                          </button>

                          {tipExpanded && (
                            <div className="rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-[#FFFBEB] dark:bg-amber-950/35 p-3.5 text-xs text-slate-700 dark:text-amber-100 leading-relaxed space-y-1">
                              <p className="font-extrabold text-[#0F4C5C] dark:text-amber-200">
                                إرشاد التعديل الآمن للحساسيات:
                              </p>
                              <p>{recipe.safeSwapTip}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {linkedProducts.length > 0 && (
                      <div className="px-5 pb-5 pt-3 border-t border-orange-100 dark:border-teal-800/70 space-y-3 bg-[#FFFCF7] dark:bg-[#0A252D]">
                        <div className="flex items-center gap-3">
                          <ProductStudioImage product={linkedProducts[0]} variant="thumb" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#0F4C5C] dark:text-teal-50 truncate">
                              {linkedProducts[0].name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-teal-300/80 tabular-nums">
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
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[44px]"
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span className="tabular-nums">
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
        </motion.div>
      )}

      {/* Smart Safe Shopping List */}
      {section === 'shopping' && (
        <motion.div
          key="wellness-shopping"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6"
        >
          {/* Stats & Controls Header */}
          <div className="rounded-3xl border border-teal-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 sm:p-6 space-y-5 hm-shadow-card">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
                  <ListChecks className="w-5 h-5 text-[#137868] dark:text-emerald-400 shrink-0" />
                  <span>قائمة التسوق الذكية المفحوصة ضد الحساسيات</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed">
                  يتم فحص كل مكون أو منتج تلقائياً أمام ملف{' '}
                  <strong className="text-[#0F4C5C] dark:text-white">{activeProfile.name}</strong> (
                  {activeProfile.allergies.length > 0
                    ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
                    : 'فحص عام للحساسية'}
                  ) حتى أثناء عدم الاتصال بالإنترنت.
                </p>
              </div>

              {shoppingStats.purchased > 0 && (
                <button
                  type="button"
                  onClick={onClearPurchasedShoppingItems}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] hover:text-[#FF5E1A] transition-colors min-h-[42px] whitespace-nowrap self-start"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف المشتراة ({shoppingStats.purchased})</span>
                </button>
              )}
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-orange-100 dark:border-teal-800 bg-[#FFFCF7] dark:bg-[#0B262F] p-3.5">
                <div className="text-[11px] font-bold text-slate-500 dark:text-teal-300/80">
                  إجمالي العناصر
                </div>
                <div className="font-display text-xl font-extrabold text-[#0F4C5C] dark:text-white tabular-nums mt-0.5">
                  {shoppingStats.total}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5">
                <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                  آمنة لملفك
                </div>
                <div className="font-display text-xl font-extrabold text-[#059669] dark:text-emerald-200 tabular-nums mt-0.5">
                  {shoppingStats.safeRemaining}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200/80 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 p-3.5">
                <div className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
                  تنبيهات حساسية
                </div>
                <div className="font-display text-xl font-extrabold text-rose-700 dark:text-rose-200 tabular-nums mt-0.5">
                  {shoppingStats.alerts}
                </div>
              </div>
              <div className="rounded-2xl border border-teal-200/80 dark:border-teal-800 bg-[#F0FDFA] dark:bg-[#0D2E38] p-3.5">
                <div className="text-[11px] font-bold text-[#0F4C5C] dark:text-teal-200">
                  تم شراؤها
                </div>
                <div className="font-display text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50 tabular-nums mt-0.5">
                  {shoppingStats.purchased}
                </div>
              </div>
            </div>

            {/* Manual Product Entry Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualItemInput.trim()) return;
                onAddManualShoppingItem(manualItemInput);
                setManualItemInput('');
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2"
            >
              <input
                type="text"
                value={manualItemInput}
                onChange={(e) => setManualItemInput(e.target.value)}
                placeholder="أضف منتجاً يدوياً (مثال: حليب لوز، زبادي، مكرونة حواء، كاجو...)"
                className="flex-1 rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-4 py-2.5 text-sm min-h-[46px] focus:border-[#FF5E1A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!manualItemInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-50 min-h-[46px] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>أضف مع فحص الحساسية</span>
              </button>
            </form>
          </div>

          {/* Checklist Items */}
          {shoppingList.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 dark:border-teal-700 bg-white dark:bg-[#081F26] p-8 sm:p-10 text-center space-y-3 hm-shadow-card">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3E3] dark:bg-[#0D2E38] text-[#FF5E1A]">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50">
                قائمة التسوق الآمنة فارغة حالياً
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-teal-200/80 max-w-md mx-auto leading-relaxed">
                اضغط على «أضف المكونات لقائمة التسوق» داخل أي وصفة في تبويب الوصفات، أو أضف أي منتج يدوياً بالأعلى لفحصه تلقائياً ضد حساسياتك.
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSection('recipes');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#137868] px-5 py-2.5 text-xs font-bold text-white min-h-[44px]"
              >
                <ChefHat className="w-4 h-4" />
                <span>تصفح الوصفات الصحية</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {shoppingList.map((item) => {
                const isRed = item.alertLevel === 'red';
                const isOrange = item.alertLevel === 'orange';
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hm-shadow-card ${
                      item.purchased
                        ? 'border-slate-200 dark:border-teal-900 bg-slate-50/80 dark:bg-[#07181E] opacity-75'
                        : isRed
                          ? 'border-rose-300 dark:border-rose-700/80 bg-rose-50/60 dark:bg-rose-950/30'
                          : isOrange
                            ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/60 dark:bg-amber-950/25'
                            : 'border-emerald-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleShoppingItem(item.id)}
                        aria-label={
                          item.purchased
                            ? `إلغاء تحديد ${item.name} كتم شراؤها`
                            : `تحديد ${item.name} كتم شراؤها`
                        }
                        className="mt-0.5 text-[#137868] dark:text-emerald-300 hover:scale-110 transition-transform shrink-0"
                      >
                        {item.purchased ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-400 dark:text-teal-400" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-extrabold ${
                              item.purchased
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-[#0F4C5C] dark:text-teal-50'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span className="rounded-lg border border-orange-200/70 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0C2933] px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-teal-200">
                            {item.sourceRecipeTitle
                              ? `وصفة: ${item.sourceRecipeTitle}`
                              : 'إضافة يدوية'}
                          </span>
                          {item.purchased && (
                            <span className="rounded-lg bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                              تم شراؤها
                            </span>
                          )}
                        </div>

                        {item.alertLevel === 'safe' ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>آمن ومناسب لملف {activeProfile.name}</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {item.matchedAllergens.map((match, idx) => (
                              <div
                                key={`${item.id}-m-${idx}`}
                                className={`flex items-start gap-1.5 text-xs font-bold ${
                                  isRed
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-amber-800 dark:text-amber-200'
                                }`}
                              >
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  تحذير ({match.allergen}): {match.explanation}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleShoppingItem(item.id)}
                        className={`rounded-xl px-3 py-2 text-xs font-bold transition-colors min-h-[38px] ${
                          item.purchased
                            ? 'border border-slate-200 dark:border-teal-700 bg-white dark:bg-[#0D2B35] text-slate-600 dark:text-teal-200'
                            : 'bg-[#ECFDF5] dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 text-[#059669] dark:text-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        {item.purchased ? 'تراجع' : 'تم شراؤها'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveShoppingItem(item.id)}
                        aria-label={`حذف ${item.name}`}
                        className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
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
          <div className="lg:col-span-4 rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-gradient-to-br from-[#FFEDD6] via-[#FFF9F0] to-[#DFF9EE] dark:from-[#0C2933] dark:via-[#081F26] dark:to-[#092825] p-5 space-y-4 hm-shadow-card">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#FF5E1A] dark:text-amber-300">
              <Bot className="w-5 h-5" />
              <span>سياق الملف الشخصي</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-teal-100 leading-relaxed">
              تعتمد الإجابات تلقائياً على بيانات <strong>{activeProfile.name}</strong> ({activeProfile.age}{' '}
              سنة، {activeProfile.gender}) والحساسيات المختارة:{' '}
              {activeProfile.allergies.length > 0
                ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
                : 'لا توجد'}
              .
            </p>
            <div className="space-y-2 pt-2 border-t border-orange-200/70 dark:border-teal-800">
              <p className="text-xs font-bold text-[#0F4C5C] dark:text-teal-50">أسئلة مقترحة</p>
              {SUGGESTED_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="w-full text-right rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] px-3.5 py-2.5 text-xs font-medium text-[#17252A] dark:text-teal-100 hover:border-[#FF5E1A] hover:bg-[#FFF8F0] dark:hover:bg-[#123946] transition-colors min-h-[44px]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] flex flex-col h-[480px] sm:h-[520px] hm-shadow-card">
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
                        : 'bg-[#F0FDFA] dark:bg-[#0D2D36] border border-teal-100 dark:border-teal-800 text-[#0F4C5C] dark:text-teal-50'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-end">
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-[#FFF5EA] dark:bg-[#0D2D36] px-4 py-3 text-xs text-[#0F4C5C] dark:text-teal-100">
                    <Loader2 className="w-4 h-4 animate-spin text-[#FF5E1A]" />
                    <span>جارٍ مراجعة دليل الحساسية والتغذية...</span>
                  </div>
                </div>
              )}
              {chatError && (
                <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-xs text-red-800 dark:text-red-200">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="border-t border-orange-100 dark:border-teal-800 p-4 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="اسأل عن المكونات، البدائل الآمنة، أو توفر المنتجات..."
                className="flex-1 rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-4 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0"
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
                className={`rounded-xl px-3.5 py-2 text-xs font-bold min-h-[44px] whitespace-nowrap shrink-0 transition-all ${
                  reviewFilterAllergy === 'all'
                    ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                    : 'bg-[#FFF4E6] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:bg-orange-100 dark:hover:bg-[#123946]'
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
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold min-h-[44px] whitespace-nowrap shrink-0 transition-all ${
                    reviewFilterAllergy === cat.id
                      ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                      : 'bg-[#FFF4E6] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:bg-orange-100 dark:hover:bg-[#123946]'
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
                  className="rounded-2xl border border-orange-200/70 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 space-y-2.5 hm-shadow-card transition-all hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
                          {rev.authorName}
                        </h3>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] dark:text-emerald-300">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            شراء موثق
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-teal-300/80 mt-0.5">
                        {rev.brandName} · {rev.productName} · {rev.dateLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[#FF8A00] text-xs font-bold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-teal-100/90 leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-slate-500 dark:text-teal-300/80">
                    الحساسية: {rev.allergies.map(formatAllergyLabel).join(' · ')}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-gradient-to-br from-[#FFEDD6] via-[#FFF9F0] to-[#DFF9EE] dark:from-[#0C2933] dark:via-[#081F26] dark:to-[#092825] p-6 space-y-4 hm-shadow-card"
          >
            <h3 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50">
              شارك تجربتك مع المنتج
            </h3>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">
              ساعد عائلات الإسكندرية والساحل في اختيار المنتجات الآمنة واحصل على +25 نقطة صحة.
            </p>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">اسمك</label>
              <input
                type="text"
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                required
                className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 px-3.5 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">الشركة</label>
                <select
                  value={reviewBrand}
                  onChange={(e) => setReviewBrand(e.target.value)}
                  className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 px-3 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
                >
                  {BRANDS_DIRECTORY.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">التقييم</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 px-3 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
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
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">المنتج</label>
              <select
                value={reviewProduct}
                onChange={(e) => setReviewProduct(e.target.value)}
                className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 px-3 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
              >
                {PRODUCTS_CATALOG.slice(0, 7).map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
                رأيك وتجربتك
              </label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب تجربتك مع المكونات أو التوصيل من الفرع..."
                className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-3.5 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none"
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
