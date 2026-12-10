import type {
  AllergyKey,
  Product,
  SeasonalOffer,
  SeasonalOfferType,
} from '../types/healthMatch';

export interface SeasonalCategoryOption {
  id: string;
  label: string;
}

export const RAMADAN_CATEGORIES: SeasonalCategoryOption[] = [
  { id: 'all', label: 'الكل' },
  { id: 'dates', label: 'التمور' },
  { id: 'yamish', label: 'ياميش رمضان' },
  { id: 'juices', label: 'العصائر الطبيعية' },
  { id: 'suhoor_dairy', label: 'منتجات الألبان والسحور' },
  { id: 'gluten_sugar_free', label: 'البدائل الخالية من الجلوتين والسكر' },
  { id: 'healthy_basket', label: 'كرتونة رمضان الصحية' },
];

export const NEW_YEAR_CATEGORIES: SeasonalCategoryOption[] = [
  { id: 'all', label: 'الكل' },
  { id: 'chocolates_sweets', label: 'الحلويات والشوكولاتة' },
  { id: 'bakery_cakes', label: 'الكيك والمخبوزات' },
  { id: 'nuts_snacks', label: 'المكسرات والتسالي' },
  { id: 'hot_drinks', label: 'المشروبات الساخنة' },
  { id: 'gluten_sugar_free', label: 'بدائل بدون جلوتين ولاكتوز وسكر' },
  { id: 'healthy_box', label: 'بوكس احتفالات رأس السنة الصحي' },
];

export const SEASONAL_CATEGORY_LABELS: Record<string, string> = {
  dates: 'التمور',
  yamish: 'ياميش رمضان',
  juices: 'العصائر الطبيعية',
  suhoor_dairy: 'منتجات الألبان والسحور',
  gluten_sugar_free: 'بدائل بدون جلوتين ولاكتوز وسكر',
  healthy_basket: 'كرتونة رمضان الصحية',
  chocolates_sweets: 'الحلويات والشوكولاتة',
  bakery_cakes: 'الكيك والمخبوزات',
  nuts_snacks: 'المكسرات والتسالي',
  hot_drinks: 'المشروبات الساخنة',
  healthy_box: 'بوكس احتفالات رأس السنة الصحي',
};

export const SEASONAL_IMAGE_PRESETS: Record<
  SeasonalOfferType,
  Array<{ label: string; url: string }>
> = {
  ramadan: [
    {
      label: 'التمور والياميش الفاخر',
      url: '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg',
    },
    {
      label: 'عصائر رمضان الطبيعية',
      url: '/src/assets/images/ramadan_juices_natural_1796939318296.jpg',
    },
    {
      label: 'منتجات السحور والألبان',
      url: '/src/assets/images/ramadan_suhoor_dairy_1796939318995.jpg',
    },
    {
      label: 'حلويات بدون جلوتين وسكر',
      url: '/src/assets/images/ramadan_glutenfree_sweets_1796939319381.jpg',
    },
    {
      label: 'كرتونة رمضان الصحية',
      url: '/src/assets/images/ramadan_healthy_basket_1796939320334.jpg',
    },
  ],
  new_year: [
    {
      label: 'شوكولاتة وحلويات رأس السنة',
      url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    },
    {
      label: 'المشروبات الساخنة والمكسرات',
      url: '/src/assets/images/newyear_hot_drinks_nuts_1796939339430.jpg',
    },
    {
      label: 'بوكس احتفالات رأس السنة الصحي',
      url: '/src/assets/images/newyear_healthy_box_1796939339298.jpg',
    },
    {
      label: 'مائدة احتفالات الشتاء الصحية',
      url: '/src/assets/images/newyear_hero_festive_1796939338563.jpg',
    },
  ],
};

export const SEASON_HERO_IMAGES: Record<SeasonalOfferType, string> = {
  ramadan: '/src/assets/images/ramadan_hero_feast_1796939317755.jpg',
  new_year: '/src/assets/images/newyear_hero_festive_1796939338563.jpg',
};

export const DEFAULT_SEASONAL_OFFERS: SeasonalOffer[] = [
  // ---- عروض رمضان (ramadan) ----
  {
    id: 'ram-dates-medjool',
    season_type: 'ramadan',
    title: 'تمر مجدول سيوة فاخر خالٍ من الإضافات (1 كجم)',
    description:
      'تمور سيوة الطبيعية المنتقاة بعناية بدون سكر مضاف أو مواد حافظة، خالية تماماً من مسببات الحساسية الشائعة.',
    category: 'dates',
    category_label: 'التمور',
    original_price: 195,
    discounted_price: 145,
    discount_percent: 26,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع سيدي جابر (مِني)', 'فرع الرحاب'],
    image_url: '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg',
    is_bundle: false,
    unit: 'عبوة 1 كجم',
    active: true,
    created_at: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'ram-yamish-nuts',
    season_type: 'ramadan',
    title: 'تشكيلة ياميش رمضان ومكسرات محمصة بدون ملح (500 جم)',
    description:
      'لوز وبندق وعين جمل وتين مجفف ومشمشية طبيعية لتحضير الخشاف والحلويات الرمضانية.',
    category: 'yamish',
    category_label: 'ياميش رمضان',
    original_price: 280,
    discounted_price: 210,
    discount_percent: 25,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: false,
    available_branches: ['فرع فلمنج', 'فرع ستانلي', 'فرع طنطا'],
    image_url: '/src/assets/images/ramadan_dates_yamish_1796939317785.jpg',
    is_bundle: false,
    unit: 'عبوة 500 جم',
    active: true,
    created_at: '2026-12-01T09:50:00.000Z',
  },
  {
    id: 'ram-hibiscus-carob',
    season_type: 'ramadan',
    title: 'باقة عصائر رمضان الطبيعية (كركديه + خروب بدون سكر مضاف)',
    description:
      'مشروبات رمضانية منعشة محضرة من خلاصة الكركديه الأسواني والخروب الطبيعي بدون سكر أبيض أو ألوان صناعية.',
    category: 'juices',
    category_label: 'العصائر الطبيعية',
    original_price: 140,
    discounted_price: 99,
    discount_percent: 29,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/ramadan_juices_natural_1796939318296.jpg',
    is_bundle: false,
    unit: '2 زجاجة × 1 لتر',
    active: true,
    created_at: '2026-12-01T09:40:00.000Z',
  },
  {
    id: 'ram-suhoor-lactose-free',
    season_type: 'ramadan',
    title: 'باقة السحور الخفيف (حليب شوفان + زبادي خالي من اللاكتوز)',
    description:
      'سحور متكامل لطيف على المعدة وخالٍ تماماً من سكر اللاكتوز والجلوتين والمكسرات لضمان راحة الصيام.',
    category: 'suhoor_dairy',
    category_label: 'منتجات الألبان والسحور',
    original_price: 165,
    discounted_price: 125,
    discount_percent: 24,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع الإبراهيمية', 'فرع سيتي سكوير'],
    image_url: '/src/assets/images/ramadan_suhoor_dairy_1796939318995.jpg',
    is_bundle: false,
    unit: 'باقة سحور عائلية',
    active: true,
    created_at: '2026-12-01T09:30:00.000Z',
  },
  {
    id: 'ram-suhoor-white-cheese',
    season_type: 'ramadan',
    title: 'طبق سحور جبنة فيتا طبيعية بالزيتون وزيت الزيتون',
    description:
      'جبنة بيضاء قليلة الملح غنية بالكالسيوم (تحتوي على ألبان طبيعية وبروتين الحليب).',
    category: 'suhoor_dairy',
    category_label: 'منتجات الألبان والسحور',
    original_price: 130,
    discounted_price: 95,
    discount_percent: 27,
    allergens: ['lactose'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع العجمي ستار', 'فرع الهانوفيل', 'فرع دمنهور (الأندلس)'],
    image_url: '/src/assets/images/ramadan_suhoor_dairy_1796939318995.jpg',
    is_bundle: false,
    unit: 'عبوة 500 جم',
    active: true,
    created_at: '2026-12-01T09:20:00.000Z',
  },
  {
    id: 'ram-gf-sweets',
    season_type: 'ramadan',
    title: 'حلوى كرات التمر واللوز الخالية من الجلوتين والسكر',
    description:
      'بديل صحي لحلويات رمضان محضر بدون دقيق قمح أو سكر مكرر — يحتوي على اللوز والفستق.',
    category: 'gluten_sugar_free',
    category_label: 'البدائل الخالية من الجلوتين والسكر',
    original_price: 220,
    discounted_price: 165,
    discount_percent: 25,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع ستانلي', 'فرع الرحاب'],
    image_url: '/src/assets/images/ramadan_glutenfree_sweets_1796939319381.jpg',
    is_bundle: false,
    unit: 'علبة 400 جم',
    active: true,
    created_at: '2026-12-01T09:10:00.000Z',
  },
  {
    id: 'ram-healthy-basket',
    season_type: 'ramadan',
    title: 'كرتونة رمضان الصحية المعتمدة (آمنة للحساسية والسكري)',
    description:
      'كرتونة متكاملة منتقاة بعناية لتكون خالية من الجلوتين واللاكتوز والمكسرات والصويا والبيض والسكر المضاف.',
    category: 'healthy_basket',
    category_label: 'كرتونة رمضان الصحية',
    original_price: 690,
    discounted_price: 499,
    discount_percent: 28,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/ramadan_healthy_basket_1796939320334.jpg',
    is_bundle: true,
    bundle_items: [
      'تمر سيوة طبيعي فاخر خالٍ من المواد الحافظة (750 جم)',
      'شوفان عضوي معتمد خالٍ من الجلوتين (500 جم)',
      'زيت زيتون بكر ممتاز معصور على البارد (250 مل)',
      'أعشاب رمضانية وكركديه طبيعي بدون سكر مضاف',
      'مربى فواكه دايت مناسبة لمرضى السكري والحساسية',
    ],
    unit: 'كرتونة 5 أصناف صحية',
    active: true,
    created_at: '2026-12-01T09:00:00.000Z',
  },

  // ---- عروض رأس السنة والكريسماس (new_year) ----
  {
    id: 'ny-dark-chocolate-sf',
    season_type: 'new_year',
    title: 'ترافل شوكولاتة داكنة 75% كاكاو خالية من السكر واللاكتوز',
    description:
      'شوكولاتة داكنة فاخرة للاحتفال برأس السنة بدون حليب أو جلوتين أو سكر مضاف.',
    category: 'chocolates_sweets',
    category_label: 'الحلويات والشوكولاتة',
    original_price: 240,
    discounted_price: 175,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع سيتي سكوير', 'فرع الرحاب'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 300 جم',
    active: true,
    created_at: '2026-12-01T08:50:00.000Z',
  },
  {
    id: 'ny-praline-milk-nuts',
    season_type: 'new_year',
    title: 'علبة برالين الكريسماس بالشوكولاتة والحليب والبندق',
    description:
      'تشكيلة شوكولاتة احتفالية تقليدية غنية بحشوة البندق المحمص وكريمة الحليب.',
    category: 'chocolates_sweets',
    category_label: 'الحلويات والشوكولاتة',
    original_price: 290,
    discounted_price: 215,
    discount_percent: 26,
    allergens: ['lactose', 'nuts'],
    sugar_free: false,
    diabetic_friendly: false,
    available_branches: ['فرع فلمنج', 'فرع ستانلي', 'فرع بدر'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 350 جم',
    active: true,
    created_at: '2026-12-01T08:40:00.000Z',
  },
  {
    id: 'ny-gf-gingerbread',
    season_type: 'new_year',
    title: 'كوكيز الزنجبيل الشتوي الخالي من الجلوتين والبيض والسكر',
    description:
      'بسكويت احتفالي متبل بالقرفة والزنجبيل بدقيق الأرز والشوفان المعتمد خالياً من الجلوتين واللاكتوز.',
    category: 'bakery_cakes',
    category_label: 'الكيك والمخبوزات',
    original_price: 185,
    discounted_price: 135,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع النصر', 'فرع طوسون'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'علبة 250 جم',
    active: true,
    created_at: '2026-12-01T08:30:00.000Z',
  },
  {
    id: 'ny-classic-winter-cake',
    season_type: 'new_year',
    title: 'كيك الفواكه الشتوي الكلاسيكي بالزبدة والقمح والبيض',
    description:
      'كيك احتفالي تقليدي بالزبيب والتوابل الشتوية محضر بدقيق القمح الفاخر والبيض والزبدة.',
    category: 'bakery_cakes',
    category_label: 'الكيك والمخبوزات',
    original_price: 260,
    discounted_price: 195,
    discount_percent: 25,
    allergens: ['gluten', 'lactose', 'eggs'],
    sugar_free: false,
    diabetic_friendly: false,
    available_branches: ['فرع الإبراهيمية', 'فرع طنطا', 'فرع دمياط'],
    image_url: '/src/assets/images/newyear_chocolate_sweets_1796939339216.jpg',
    is_bundle: false,
    unit: 'قالب 600 جم',
    active: true,
    created_at: '2026-12-01T08:20:00.000Z',
  },
  {
    id: 'ny-hot-cocoa-oat',
    season_type: 'new_year',
    title: 'هوت شوكليت دافئ بالشوفان والقرفة بدون سكر + بذور قرع',
    description:
      'مشروب شتوي دافئ خالٍ من اللاكتوز والمكسرات والجلوتين، مثالي لليالي رأس السنة.',
    category: 'hot_drinks',
    category_label: 'المشروبات الساخنة',
    original_price: 160,
    discounted_price: 115,
    discount_percent: 28,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/newyear_hot_drinks_nuts_1796939339430.jpg',
    is_bundle: false,
    unit: 'عبوة 350 جم + بذور',
    active: true,
    created_at: '2026-12-01T08:10:00.000Z',
  },
  {
    id: 'ny-roasted-nuts-mix',
    season_type: 'new_year',
    title: 'ميكس مكسرات رأس السنة المحمصة (لوز وعين جمل وبندق)',
    description:
      'مكسرات طبيعية غير مملحة مناسبة للضيافة والتسالي الشتوية (تحتوي على مكسرات شجرية).',
    category: 'nuts_snacks',
    category_label: 'المكسرات والتسالي',
    original_price: 310,
    discounted_price: 235,
    discount_percent: 24,
    allergens: ['nuts'],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['فرع سموحة', 'فرع أمواج', 'فرع مرسى مطروح'],
    image_url: '/src/assets/images/newyear_hot_drinks_nuts_1796939339430.jpg',
    is_bundle: false,
    unit: 'عبوة 450 جم',
    active: true,
    created_at: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'ny-healthy-box',
    season_type: 'new_year',
    title: 'بوكس احتفالات رأس السنة الصحي (خالي من المكسرات والجلوتين واللاكتوز)',
    description:
      'صندوق هدايا شتوي فاخر آمن لمرضى الحساسية والسكري ببدائل احتفالية مختارة بعناية.',
    category: 'healthy_box',
    category_label: 'بوكس احتفالات رأس السنة الصحي',
    original_price: 640,
    discounted_price: 465,
    discount_percent: 27,
    allergens: [],
    sugar_free: true,
    diabetic_friendly: true,
    available_branches: ['جميع الفروع الـ 24'],
    image_url: '/src/assets/images/newyear_healthy_box_1796939339298.jpg',
    is_bundle: true,
    bundle_items: [
      'بسكويت احتفالي خالٍ من الجلوتين والبيض والمكسرات',
      'ألواح شوكولاتة داكنة 70% كاكاو خالية من اللاكتوز والسكر',
      'علبة شاي أعشاب شتوي دافئ بالقرفة والنعناع',
      'برطمانات بذور قرع ودوّار شمس وشيا بديل آمن للمكسرات',
    ],
    unit: 'بوكس 4 أصناف احتفالية',
    active: true,
    created_at: '2026-12-01T07:50:00.000Z',
  },
];

const ALL_ALLERGY_KEYS: AllergyKey[] = [
  'lactose',
  'gluten',
  'nuts',
  'seafood',
  'soy',
  'eggs',
  'skin_allergies',
];

export function evaluateOfferSafetyForProfile(
  offer: SeasonalOffer,
  userAllergies: AllergyKey[]
): { isSafe: boolean; matchedAllergens: AllergyKey[] } {
  const matched = offer.allergens.filter((allergen) => userAllergies.includes(allergen));
  return {
    isSafe: matched.length === 0,
    matchedAllergens: matched,
  };
}

export function seasonalOfferToCartProduct(offer: SeasonalOffer): Product {
  const freeFrom = ALL_ALLERGY_KEYS.filter((k) => !offer.allergens.includes(k));
  return {
    id: `seasonal-${offer.id}`,
    barcode: `HMS-${offer.id.toUpperCase().slice(0, 10)}`,
    name: offer.title,
    brandId: 'health-match-seasonal',
    brandName:
      offer.season_type === 'ramadan'
        ? 'HEALTH MATCH · عروض رمضان الصحية'
        : 'HEALTH MATCH · عروض رأس السنة الصحية',
    category: 'all',
    priceEgp: offer.discounted_price,
    unit: offer.unit || offer.category_label,
    freeFrom,
    contains: offer.allergens,
    ingredients:
      offer.bundle_items && offer.bundle_items.length > 0
        ? offer.bundle_items
        : [offer.description],
    benefits: [
      offer.sugar_free ? 'خالي من السكر المضاف' : 'مكونات موسمية مختارة',
      `توفير ${offer.discount_percent}% (السعر الأصلي ${offer.original_price} ج.م)`,
      offer.available_branches.join(' · '),
    ],
    image: offer.image_url,
    availableBranches: offer.available_branches,
    isEgyptian: true,
  };
}
