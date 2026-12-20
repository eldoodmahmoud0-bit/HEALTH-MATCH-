import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  Bot,
  Check,
  CheckCircle2,
  CheckSquare,
  ChefHat,
  Clock,
  Copy,
  GitBranch,
  HandHeart,
  Info,
  Leaf,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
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
import { useI18n } from '../i18n/I18nContext';
import { translateAllergyLabel, translateGender } from '../i18n/translations';
import type {
  AllergyKey,
  CommunityReview,
  FamilyProfile,
  Product,
  SafeRecipe,
  ShoppingAllergenMatch,
  ShoppingListItem,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import {
  ALLERGY_SUBCLASSIFICATION_LABELS,
  analyzeShoppingIngredient,
  ensureLocalRecipesSeed,
  getCrossReactivityRulesForProfile,
  logActivityEvent,
} from '../utils/offlineSync';
import { GazaSupportBanner } from './GazaSupportBanner';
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

type WellnessSection = 'recipes' | 'shopping' | 'assistant' | 'reviews' | 'gaza';

type RecipeFilterKey =
  | 'all'
  | 'profile_match'
  | 'no_cross_reactivity'
  | 'dairy_free'
  | 'gluten_free'
  | 'vegetarian'
  | 'egg_free';

type ShoppingSubFilter = 'all' | 'safe' | 'direct' | 'cross_reactivity' | 'purchased';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const SUGGESTED_PROMPTS_AR = [
  'ما هي أفضل الوجبات الخفيفة الآمنة في فروعكم حسب حساسيتي؟',
  'ما الكلمات الخفية على ملصقات الطعام التي تدل على اللاكتوز أو الصويا؟',
  'اقترح لي فطوراً صحياً للأطفال بدون مكسرات أو جلوتين.',
];

const SUGGESTED_PROMPTS_EN = [
  'What are the safest snacks at your branches for my allergy profile?',
  'Which hidden food label words indicate lactose or soy?',
  'Suggest a healthy nut-free and gluten-free kids breakfast.',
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
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const [section, setSection] = useState<WellnessSection>('recipes');
  const [recipeFilter, setRecipeFilter] = useState<RecipeFilterKey>('all');
  const [shoppingFilter, setShoppingFilter] = useState<ShoppingSubFilter>('all');
  const [showCrossGuide, setShowCrossGuide] = useState(false);
  const [expandedTipIds, setExpandedTipIds] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedRecipeIds, setAddedRecipeIds] = useState<Record<string, boolean>>({});
  const [manualItemInput, setManualItemInput] = useState('');
  const [copiedShoppingSummary, setCopiedShoppingSummary] = useState(false);

  const handleCopyShoppingSummary = async () => {
    if (shoppingList.length === 0) return;
    playHapticFeedback('success');
    const lines = [
      `🛒 قائمة التسوق الذكية — HEALTH MATCH`,
      `الملف: ${activeProfile.name}`,
      '────────────────────',
      ...shoppingList.map((item) => {
        const check = item.purchased ? '☑️' : '⬜';
        const risk =
          item.alertLevel === 'red'
            ? ' [تحذير مباشر]'
            : item.alertLevel === 'orange'
              ? ' [آثار/متقاطعة]'
              : ' [آمن]';
        return `${check} ${item.name}${risk}`;
      }),
    ];
    const text = lines.join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedShoppingSummary(true);
    window.setTimeout(() => setCopiedShoppingSummary(false), 2200);
  };

  const recipesCatalog = useMemo(() => ensureLocalRecipesSeed(), []);
  const activeCrossRules = useMemo(
    () => getCrossReactivityRulesForProfile(activeProfile.allergies || []),
    [activeProfile.allergies]
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      role: 'model',
      text: isAr
        ? `أهلاً بك يا ${activeProfile.name}. أنا المساعد الصحي الذكي في HEALTH MATCH. يتابع ملفك النشط: ${
            activeProfile.allergies.length > 0
              ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
              : 'فحص عام للحساسية'
          }. اسألني عن المكونات الخفية، البدائل الآمنة، أو توفر المنتجات في فروع الإسكندرية والساحل.`
        : `Welcome ${activeProfile.name}. I am the HEALTH MATCH Smart Assistant tracking your profile (${
            activeProfile.allergies.length > 0
              ? activeProfile.allergies
                  .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                  .join(', ')
              : 'General Safety Scan'
          }). Ask me about hidden ingredients, safe swaps, or stock at our 24 branches.`,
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

      const ingredientAnalyses = recipe.ingredients.map((ing) => ({
        ingredient: ing,
        analysis: analyzeShoppingIngredient(ing, activeProfile),
      }));

      const crossReactivityMatches: ShoppingAllergenMatch[] = [];
      for (const entry of ingredientAnalyses) {
        for (const match of entry.analysis.matchedAllergens) {
          if (
            match.subClassification === 'cross_reactivity' &&
            !crossReactivityMatches.some(
              (existing) =>
                existing.sourceKeyword === match.sourceKeyword &&
                existing.crossReactiveWith === match.crossReactiveWith
            )
          ) {
            crossReactivityMatches.push(match);
          }
        }
      }

      return {
        recipe,
        safeForUser,
        conflicts,
        ingredientAnalyses,
        crossReactivityMatches,
      };
    });
  }, [recipesCatalog, activeProfile]);

  const profileSafeCount = useMemo(
    () => enrichedRecipes.filter((item) => item.safeForUser).length,
    [enrichedRecipes]
  );

  const noCrossCount = useMemo(
    () =>
      enrichedRecipes.filter(
        (item) => item.safeForUser && item.crossReactivityMatches.length === 0
      ).length,
    [enrichedRecipes]
  );

  const filteredRecipes = useMemo(() => {
    return enrichedRecipes.filter(({ recipe, safeForUser, crossReactivityMatches }) => {
      switch (recipeFilter) {
        case 'profile_match':
          return safeForUser;
        case 'no_cross_reactivity':
          return safeForUser && crossReactivityMatches.length === 0;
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
        { key: 'all', label: t.common.all, count: enrichedRecipes.length },
        {
          key: 'profile_match',
          label:
            activeProfile.allergies.length > 0
              ? isAr
                ? 'مطابق لملف حساسيتي'
                : 'Matches My Profile'
              : isAr
                ? 'آمنة للجميع'
                : 'Safe for All',
          count: profileSafeCount,
        },
        ...(activeCrossRules.length > 0
          ? [
              {
                key: 'no_cross_reactivity' as RecipeFilterKey,
                label: isAr ? 'خالٍ من الحساسية المتقاطعة' : 'No Cross-Reactivity',
                count: noCrossCount,
              },
            ]
          : []),
        {
          key: 'dairy_free',
          label: isAr ? 'خالٍ من الألبان' : 'Dairy-Free',
          count: enrichedRecipes.filter(
            ({ recipe }) =>
              recipe.freeFrom.includes('lactose') && !recipe.contains.includes('lactose')
          ).length,
        },
        {
          key: 'gluten_free',
          label: isAr ? 'خالٍ من الجلوتين' : 'Gluten-Free',
          count: enrichedRecipes.filter(
            ({ recipe }) =>
              recipe.freeFrom.includes('gluten') && !recipe.contains.includes('gluten')
          ).length,
        },
        {
          key: 'vegetarian',
          label: isAr ? 'مناسب للنباتيين' : 'Vegan / Plant-Based',
          count: enrichedRecipes.filter(({ recipe }) => recipe.isVegan === true).length,
        },
        {
          key: 'egg_free',
          label: isAr ? 'خالٍ من البيض' : 'Egg-Free',
          count: enrichedRecipes.filter(
            ({ recipe }) => recipe.freeFrom.includes('eggs') && !recipe.contains.includes('eggs')
          ).length,
        },
      ],
      [
        enrichedRecipes,
        activeProfile.allergies.length,
        profileSafeCount,
        activeCrossRules.length,
        noCrossCount,
        isAr,
        t.common.all,
      ]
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
    const directAlerts = shoppingList.filter((i) => !i.purchased && i.alertLevel === 'red').length;
    const crossAlerts = shoppingList.filter(
      (i) =>
        !i.purchased &&
        i.matchedAllergens.some((m) => m.subClassification === 'cross_reactivity')
    ).length;
    const alerts = shoppingList.filter((i) => !i.purchased && i.alertLevel !== 'safe').length;
    const safeRemaining = shoppingList.filter((i) => !i.purchased && i.alertLevel === 'safe').length;
    return {
      total,
      purchased,
      directAlerts,
      crossAlerts,
      alerts,
      safeRemaining,
      remaining: total - purchased,
    };
  }, [shoppingList]);

  const filteredShoppingList = useMemo(() => {
    return shoppingList.filter((item) => {
      switch (shoppingFilter) {
        case 'safe':
          return !item.purchased && item.alertLevel === 'safe';
        case 'direct':
          return !item.purchased && item.alertLevel === 'red';
        case 'cross_reactivity':
          return (
            !item.purchased &&
            item.matchedAllergens.some((m) => m.subClassification === 'cross_reactivity')
          );
        case 'purchased':
          return item.purchased;
        case 'all':
        default:
          return true;
      }
    });
  }, [shoppingList, shoppingFilter]);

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
    <div dir={dir} className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/70 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-50 text-balance">
            {t.wellness.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-teal-200/80 mt-1">
            {isAr ? 'مخصص لملف' : 'Tailored for'}{' '}
            <span className="font-bold text-[#0F4C5C] dark:text-white">{activeProfile.name}</span>
            {activeProfile.allergies.length > 0
              ? ` · ${isAr ? 'يتجنب:' : 'Avoiding:'} ${activeProfile.allergies
                  .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                  .join(isAr ? '، ' : ', ')}`
              : ` · ${t.wellness.subtitle}`}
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
            <span className="relative z-10">{t.wellness.recipesTab}</span>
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
              {t.wellness.shoppingTab}
              {shoppingStats.remaining > 0 ? ` (${shoppingStats.remaining})` : ''}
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
            <span className="relative z-10">{isAr ? 'المساعد الذكي' : 'Smart Assistant'}</span>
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
            <span className="relative z-10">{t.home.reviewsBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setSection('gaza');
            }}
            className={`relative inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              section === 'gaza'
                ? 'text-[#059669] dark:text-emerald-300'
                : 'text-slate-600 dark:text-teal-200 hover:text-[#059669] dark:hover:text-emerald-300'
            }`}
          >
            {section === 'gaza' && (
              <motion.span
                layoutId="wellness-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#103844] shadow-sm"
              />
            )}
            <HandHeart className="w-4 h-4 relative z-10" />
            <span className="relative z-10">{isAr ? 'دعم غزة وفلسطين' : 'Gaza & Palestine'}</span>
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
                  <span>
                    {isAr
                      ? 'فلاتر الحساسيات والحالة الصحية (متاحة أوفلاين)'
                      : 'Allergy & Health Filters (Offline Ready)'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed">
                  {activeProfile.allergies.length > 0 ? (
                    isAr ? (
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
                        Recipes auto-matched for{' '}
                        <strong className="text-[#0F4C5C] dark:text-white">{activeProfile.name}</strong> (
                        {activeProfile.allergies
                          .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                          .join(', ')}
                        ) —{' '}
                        <span className="font-bold text-[#059669] dark:text-emerald-300 tabular-nums">
                          {profileSafeCount} safe recipes
                        </span>{' '}
                        ready with safe swaps for others.
                      </>
                    )
                  ) : (
                    t.wellness.subtitle
                  )}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {activeCrossRules.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setShowCrossGuide((v) => !v);
                    }}
                    aria-expanded={showCrossGuide}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-extrabold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors min-h-[40px] whitespace-nowrap"
                  >
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {showCrossGuide
                        ? isAr
                          ? 'إخفاء دليل المتقاطعة'
                          : 'Hide Cross-Reactivity'
                        : `${t.wellness.crossAllergyTab} (${activeCrossRules.length})`}
                    </span>
                  </button>
                )}
                <div className="text-xs font-semibold text-slate-500 dark:text-teal-300/80 tabular-nums">
                  {isAr
                    ? `المعروض الآن: ${filteredRecipes.length} من ${enrichedRecipes.length} وصفة`
                    : `Showing ${filteredRecipes.length} of ${enrichedRecipes.length}`}
                </div>
              </div>
            </div>

            {showCrossGuide && activeCrossRules.length > 0 && (
              <div className="rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 dark:text-amber-200">
                  <GitBranch className="w-4 h-4 shrink-0" />
                  <span>خريطة التصنيف الفرعي والحساسية المتقاطعة (Cross-reactivity) لملف {activeProfile.name}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeCrossRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-xl border border-amber-200/70 dark:border-amber-800/60 bg-white dark:bg-[#081F26] p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0F4C5C] dark:text-teal-50">
                          {formatAllergyLabel(rule.primaryAllergy)}
                        </span>
                        <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          {rule.riskLevel === 'moderate' ? 'احتمال متوسط' : 'احتمال خفيف'}
                        </span>
                      </div>
                      <p className="font-bold text-amber-900 dark:text-amber-200">
                        {rule.triggerGroupLabel}
                      </p>
                      <p className="text-slate-600 dark:text-teal-200/80 leading-relaxed">
                        {rule.explanation}
                      </p>
                      <p className="text-[#059669] dark:text-emerald-300 font-semibold">
                        بديل آمن: {rule.safeAlternativeTip}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
              {filteredRecipes.map(
                ({
                  recipe,
                  safeForUser,
                  conflicts,
                  ingredientAnalyses,
                  crossReactivityMatches,
                }) => {
                  const linkedProducts = PRODUCTS_CATALOG.filter((p) =>
                    recipe.linkedProductIds.includes(p.id)
                  );
                  const tipExpanded = Boolean(expandedTipIds[recipe.id]);
                  const imageFailed = Boolean(failedImages[recipe.id]) || !recipe.image;
                  const hasCrossReactivity = crossReactivityMatches.length > 0;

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
                                !safeForUser
                                  ? 'text-rose-700 dark:text-rose-300'
                                  : hasCrossReactivity
                                    ? 'text-amber-800 dark:text-amber-300'
                                    : 'text-[#059669] dark:text-emerald-300'
                              }`}
                            >
                              {!safeForUser ? (
                                <>
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    تحتوي: {conflicts.map(formatAllergyLabel).join('، ')}
                                  </span>
                                </>
                              ) : hasCrossReactivity ? (
                                <>
                                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                                  <span>آمنة مباشرة · تنبيه متقاطع</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>آمنة 100% لملفك</span>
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

                            {hasCrossReactivity && (
                              <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/80 bg-amber-50/80 dark:bg-amber-950/35 p-3 space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200">
                                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    تنبيه حساسية متقاطعة (Cross-reactivity):{' '}
                                    {crossReactivityMatches
                                      .map((m) => m.sourceKeyword || m.allergen)
                                      .join('، ')}
                                  </span>
                                </div>
                                <p className="text-[11px] text-amber-900/90 dark:text-amber-100/90 leading-relaxed">
                                  {crossReactivityMatches[0].explanation}
                                </p>
                                {crossReactivityMatches[0].safeAlternativeTip && (
                                  <p className="text-[11px] font-bold text-[#0F4C5C] dark:text-teal-200">
                                    البديل الآمن: {crossReactivityMatches[0].safeAlternativeTip}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Key Ingredients */}
                          <div className="space-y-1.5 pt-2.5 border-t border-slate-200/80 dark:border-teal-800/70">
                            <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                              {t.wellness.ingredientsLabel}
                            </p>
                            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-teal-100/80 list-disc ps-4">
                              {ingredientAnalyses.map(({ ingredient, analysis }, i) => {
                                const topMatch = analysis.matchedAllergens[0];
                                return (
                                  <li key={i} className="leading-relaxed">
                                    <span>{ingredient}</span>
                                    {topMatch && (
                                      <span
                                        className={`ms-1.5 inline-flex items-center gap-1 text-[11px] font-bold ${
                                          analysis.alertLevel === 'red'
                                            ? 'text-rose-700 dark:text-rose-300'
                                            : 'text-amber-800 dark:text-amber-300'
                                        }`}
                                      >
                                        <span>
                                          (
                                          {topMatch.subClassificationLabel ||
                                            (topMatch.subClassification
                                              ? ALLERGY_SUBCLASSIFICATION_LABELS[
                                                  topMatch.subClassification
                                                ]
                                              : t.common.warning)}
                                          )
                                        </span>
                                      </span>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>

                        {/* Prep Steps */}
                        <div className="space-y-1.5 pt-2.5 border-t border-slate-200/80 dark:border-teal-800/70">
                          <p className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                            {t.wellness.stepsLabel}
                          </p>
                          <ol className="space-y-1 text-xs text-slate-600 dark:text-teal-100/80 list-decimal ps-4">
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
                              <span>
                                {isAr ? 'أضف المكونات لقائمة التسوق' : `Add ${t.wellness.ingredientsLabel} to List`}
                              </span>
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
                                <span>{t.wellness.shoppingTab}</span>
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
                                ? t.wellness.recipeCompletedBadge
                                : t.wellness.completeRecipeBtn}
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
                                ? isAr
                                  ? 'إخفاء البديل الآمن والنصيحة الصحية'
                                  : 'Hide Safe Swap & Health Tip'
                                : isAr
                                  ? 'بديل آمن · نصيحة صحية'
                                  : 'Safe Swap · Health Tip'}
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
                            <p className="text-[11px] text-slate-500 dark:text-teal-300/80">
                              {linkedProducts[0].brandName} · {linkedProducts[0].unit}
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
                          <span>
                            {isAr
                              ? `اطلب مكونات الوصفة (${linkedProducts.length} منتجات)`
                              : `Order Recipe Ingredients (${linkedProducts.length})`}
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

              <div className="flex flex-wrap items-center gap-2 self-start">
                {shoppingList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleCopyShoppingSummary()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2B35] px-4 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] transition-colors min-h-[42px] whitespace-nowrap"
                  >
                    {copiedShoppingSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-300">تم نسخ القائمة</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#FF5E1A]" />
                        <span>نسخ ملخص القائمة</span>
                      </>
                    )}
                  </button>
                )}

                {shoppingStats.purchased > 0 && (
                  <button
                    type="button"
                    onClick={onClearPurchasedShoppingItems}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] hover:text-[#FF5E1A] transition-colors min-h-[42px] whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {t.wellness.clearChecked} ({shoppingStats.purchased})
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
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
                  مسببات مباشرة
                </div>
                <div className="font-display text-xl font-extrabold text-rose-700 dark:text-rose-200 tabular-nums mt-0.5">
                  {shoppingStats.directAlerts}
                </div>
              </div>
              <div className="rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-3.5">
                <div className="text-[11px] font-bold text-amber-900 dark:text-amber-300">
                  حساسية متقاطعة
                </div>
                <div className="font-display text-xl font-extrabold text-amber-800 dark:text-amber-200 tabular-nums mt-0.5">
                  {shoppingStats.crossAlerts}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-2xl border border-teal-200/80 dark:border-teal-800 bg-[#F0FDFA] dark:bg-[#0D2E38] p-3.5">
                <div className="text-[11px] font-bold text-[#0F4C5C] dark:text-teal-200">
                  تم شراؤها
                </div>
                <div className="font-display text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50 tabular-nums mt-0.5">
                  {shoppingStats.purchased}
                </div>
              </div>
            </div>

            {/* Sub-classification Filter Controls */}
            {shoppingList.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(
                  [
                    { key: 'all', label: `الكل (${shoppingStats.total})` },
                    { key: 'safe', label: `الآمنة (${shoppingStats.safeRemaining})` },
                    { key: 'direct', label: `مسببات مباشرة (${shoppingStats.directAlerts})` },
                    {
                      key: 'cross_reactivity',
                      label: `حساسية متقاطعة (${shoppingStats.crossAlerts})`,
                    },
                    { key: 'purchased', label: `المشتراة (${shoppingStats.purchased})` },
                  ] as const
                ).map((tab) => {
                  const active = shoppingFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setShoppingFilter(tab.key);
                      }}
                      className={`inline-flex items-center rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                        active
                          ? 'border-[#137868] bg-[#137868] text-white shadow-sm'
                          : 'border-teal-200/80 dark:border-teal-800 bg-[#F8FDFC] dark:bg-[#0C2933] text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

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
                placeholder={t.wellness.addIngredientPlaceholder}
                className="flex-1 rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-4 py-2.5 text-sm min-h-[46px] focus:border-[#FF5E1A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!manualItemInput.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-50 min-h-[46px] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.wellness.addBtn}</span>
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
                اضغط على «أضف المكونات لقائمة التسوق» داخل أي وصفة في تبويب الوصفات، أو أضف أي منتج يدوياً بالأعلى لفحصه تلقائياً ضد الحساسيات المباشرة والمتقاطعة.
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
          ) : filteredShoppingList.length === 0 ? (
            <div className="rounded-3xl border border-teal-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-8 text-center space-y-3 hm-shadow-card">
              <p className="text-sm font-bold text-[#0F4C5C] dark:text-teal-50">
                لا توجد عناصر في هذا التصنيف حالياً.
              </p>
              <button
                type="button"
                onClick={() => setShoppingFilter('all')}
                className="inline-flex items-center justify-center rounded-xl bg-[#137868] px-4 py-2 text-xs font-bold text-white min-h-[40px]"
              >
                عرض جميع العناصر
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredShoppingList.map((item) => {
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

                      <div className="min-w-0 flex-1 space-y-2">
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
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-teal-300/80">
                            ·{' '}
                            {item.sourceRecipeTitle
                              ? `وصفة: ${item.sourceRecipeTitle}`
                              : 'إضافة يدوية'}
                          </span>
                          {item.purchased && (
                            <span className="text-[11px] font-bold text-[#059669] dark:text-emerald-300">
                              · تم شراؤها
                            </span>
                          )}
                        </div>

                        {item.alertLevel === 'safe' ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>آمن ومناسب لملف {activeProfile.name} (خالي من المباشرة والمتقاطعة)</span>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {item.matchedAllergens.map((match, idx) => {
                              const subClass = match.subClassification || 'direct_allergen';
                              const subLabel =
                                match.subClassificationLabel ||
                                ALLERGY_SUBCLASSIFICATION_LABELS[subClass];
                              const isCross = subClass === 'cross_reactivity';
                              const isDirectOrHidden =
                                subClass === 'direct_allergen' || subClass === 'hidden_derivative';

                              return (
                                <div
                                  key={`${item.id}-m-${idx}`}
                                  className={`rounded-xl border px-3 py-2 text-xs space-y-1 ${
                                    isDirectOrHidden
                                      ? 'border-rose-200/80 dark:border-rose-800/70 bg-white/80 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                                      : 'border-amber-200/90 dark:border-amber-800/70 bg-white/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center gap-1.5 font-extrabold">
                                    {isCross ? (
                                      <GitBranch className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                                    ) : isDirectOrHidden ? (
                                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-600 dark:text-rose-300" />
                                    ) : (
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                                    )}
                                    <span>
                                      {subLabel} · {match.allergen}
                                    </span>
                                  </div>
                                  <p className="text-[11px] leading-relaxed opacity-95">
                                    {match.explanation}
                                  </p>
                                  {match.safeAlternativeTip && (
                                    <p className="inline-flex items-start gap-1 text-[11px] font-bold text-[#059669] dark:text-emerald-300">
                                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                      <span>البديل الآمن: {match.safeAlternativeTip}</span>
                                    </p>
                                  )}
                                </div>
                              );
                            })}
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
              <span>{isAr ? 'سياق الملف الشخصي' : 'Active Profile Context'}</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-teal-100 leading-relaxed">
              {isAr ? (
                <>
                  تعتمد الإجابات تلقائياً على بيانات <strong>{activeProfile.name}</strong> ({activeProfile.age}{' '}
                  سنة، {activeProfile.gender}) والحساسيات المختارة:{' '}
                  {activeProfile.allergies.length > 0
                    ? activeProfile.allergies.map(formatAllergyLabel).join('، ')
                    : 'لا توجد'}
                  .
                </>
              ) : (
                <>
                  Responses automatically adapt to <strong>{activeProfile.name}</strong> ({activeProfile.age} yrs,{' '}
                  {translateGender(activeProfile.gender, language)}) · Allergies:{' '}
                  {activeProfile.allergies.length > 0
                    ? activeProfile.allergies
                        .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                        .join(', ')
                    : 'None'}
                  .
                </>
              )}
            </p>
            <div className="space-y-2 pt-2 border-t border-orange-200/70 dark:border-teal-800">
              <p className="text-xs font-bold text-[#0F4C5C] dark:text-teal-50">
                {isAr ? 'أسئلة مقترحة' : 'Suggested Prompts'}
              </p>
              {(isAr ? SUGGESTED_PROMPTS_AR : SUGGESTED_PROMPTS_EN).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="w-full text-start rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] px-3.5 py-2.5 text-xs font-medium text-[#17252A] dark:text-teal-100 hover:border-[#FF5E1A] hover:bg-[#FFF8F0] dark:hover:bg-[#123946] transition-colors min-h-[44px]"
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
                    <span>{t.scanner.analyzing}</span>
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
                placeholder={t.scanner.askAssistantPlaceholder}
                className="flex-1 rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-4 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{isAr ? 'إرسال' : 'Send'}</span>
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
                {t.common.all}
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
                  {translateAllergyLabel(cat.id, language, cat.shortLabel)}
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
                            {isAr ? 'شراء موثق' : 'Verified Purchase'}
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
                    {t.home.allergensLabel}{' '}
                    {rev.allergies
                      .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                      .join(' · ')}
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
              {isAr ? 'شارك تجربتك مع المنتج' : 'Share Your Product Experience'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">
              {isAr
                ? 'ساعد عائلات الإسكندرية والساحل في اختيار المنتجات الآمنة واحصل على +25 نقطة صحة.'
                : 'Help other allergy families choose safe products and earn +25 health points.'}
            </p>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
                {t.onboarding.nameLabel}
              </label>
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
                <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
                  {isAr ? 'الشركة' : 'Brand'}
                </label>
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
                <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
                  {isAr ? 'التقييم' : 'Rating'}
                </label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 px-3 py-2.5 text-sm min-h-[44px] focus:border-[#FF5E1A] focus:outline-none"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} ★
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
                {isAr ? 'المنتج' : 'Product'}
              </label>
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
                {isAr ? 'رأيك وتجربتك' : 'Your Review'}
              </label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب تجربتك مع المكونات أو التوصيل من الفرع...'
                    : 'Share your thoughts on ingredients, safety, or branch delivery...'
                }
                className="w-full rounded-xl border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] text-slate-900 dark:text-teal-50 placeholder:text-slate-400 dark:placeholder:text-teal-300/60 px-3.5 py-2.5 text-sm focus:border-[#FF5E1A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(255,94,26,0.45)] hover:from-[#E64D0D] hover:to-[#F57C00] active:scale-[0.97] transition-all min-h-[44px]"
            >
              {isAr ? 'نشر التقييم (+25 نقطة صحة)' : 'Publish Review (+25 pts)'}
            </button>
          </form>
        </motion.div>
      )}

      {/* Gaza & Palestine Humanitarian Support Tab */}
      {section === 'gaza' && (
        <motion.div
          key="wellness-gaza"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <GazaSupportBanner />
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
