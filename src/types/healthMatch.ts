export type AllergyKey =
  | 'lactose'
  | 'gluten'
  | 'nuts'
  | 'seafood'
  | 'soy'
  | 'eggs'
  | 'skin_allergies';

export type AllergySubClassification =
  | 'direct_allergen'
  | 'hidden_derivative'
  | 'trace_contamination'
  | 'cross_reactivity';

export interface CrossReactivityRule {
  id: string;
  primaryAllergy: AllergyKey;
  triggerGroupLabel: string;
  keywords: string[];
  riskLevel: 'moderate' | 'low';
  explanation: string;
  safeAlternativeTip: string;
}

export interface ShoppingAllergenMatch {
  allergen: string;
  subClassification?: AllergySubClassification;
  subClassificationLabel?: string;
  sourceKeyword?: string;
  crossReactiveWith?: AllergyKey;
  explanation: string;
  safeAlternativeTip?: string;
}

export type GenderOption = 'أنثى' | 'ذكر' | 'أفضل عدم التحديد';

export interface FamilyProfile {
  id: string;
  name: string;
  age: string;
  gender: GenderOption;
  relation: string;
  phone?: string;
  emergencyPhone?: string;
  governorate?: string;
  preferredBranch?: string;
  allergies: AllergyKey[];
  emergencyNote?: string;
}

export interface AllergyCategory {
  id: AllergyKey;
  label: string;
  shortLabel: string;
  description: string;
  image?: string;
  avoidKeywords: string[];
  accentTint: string;
  crossReactivityNotes?: string[];
}

export interface PartnerAd {
  id: string;
  companyName: string;
  sponsorTag: string;
  headline: string;
  offerText: string;
  promoCode: string;
  discountPercent?: number;
  voiceScript?: string;
  brandId: string;
  targetAllergies: AllergyKey[];
  image: string;
  ctaText: string;
}

export interface CategoryFixedAd {
  categoryId: AllergyKey;
  companyName: string;
  sponsorTag: string;
  headline: string;
  offerText: string;
  promoCode: string;
  image: string;
  brandId: string;
  voiceScript: string;
}

export interface CategoryBrandAd {
  id: string;
  categoryId: AllergyKey;
  brandId: string;
  companyName: string;
  sponsorTag: string;
  headline: string;
  offerText: string;
  promoCode: string;
  image: string;
  voiceScript: string;
}

export interface SeasonalBannerSlide {
  id: string;
  sponsorLabel: string;
  seasonLabel: string;
  headline: string;
  subtext: string;
  promoCode: string;
  discountPercent?: number;
  voiceScript?: string;
  ctaLabel: string;
  brandId: string;
  targetTab: AppTab;
  safeForAllergies: AllergyKey[];
  image: string;
  videoUrl?: string;
  alt: string;
  active?: boolean;
  createdAt?: string;
}

export interface PushOfferNotification {
  id: string;
  promotionId: string;
  title: string;
  body: string;
  discountPercent: number;
  promoCode: string;
  brandId: string;
  image?: string;
  createdAt: string;
}


export interface Product {
  id: string;
  barcode: string;
  name: string;
  brandId: string;
  brandName: string;
  category: AllergyKey | 'all';
  priceEgp: number;
  unit: string;
  freeFrom: AllergyKey[];
  contains: AllergyKey[];
  mayContain?: AllergyKey[];
  ingredients: string[];
  benefits: string[];
  image?: string;
  availableBranches: string[];
  isEgyptian?: boolean;
  lastUpdated?: string;
  productionDate?: string;
  expiryDate?: string;
}

export interface Brand {
  id: string;
  name: string;
  origin: string;
  specialty: string;
  certifications: AllergyKey[];
  rating: number;
  reviewCount: number;
  isEgyptian?: boolean;
}

export interface RecipeAllergenNotice {
  label: string;
  tone: 'safe' | 'warning';
}

export interface SafeRecipe {
  id: string;
  title: string;
  prepMinutes: number;
  servings: number;
  lightnessLevel: string;
  caloriesEstimate?: string;
  isVegetarian?: boolean;
  isVegan?: boolean;
  freeFrom: AllergyKey[];
  contains: AllergyKey[];
  allergenNotices: RecipeAllergenNotice[];
  safeSwapTip: string;
  image?: string;
  summary: string;
  ingredients: string[];
  steps: string[];
  linkedProductIds: string[];
}

export type BranchRegion =
  | 'شرق الإسكندرية'
  | 'غرب الإسكندرية والساحل'
  | 'الدلتا والقاهرة';

export interface BranchGalleryPhoto {
  url: string;
  caption: string;
}

export interface BranchSeed {
  id: string;
  name: string;
  region: BranchRegion;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  searchQuery: string;
  deliveryEta: string;
  services: string[];
  heroImage?: string;
  images?: string[];
  gallery?: BranchGalleryPhoto[];
}

export interface ResolvedBranch extends BranchSeed {
  placeId?: string;
  formattedAddress: string;
  location: { lat: number; lng: number } | null;
  rating?: number;
  isOpenNow?: boolean;
  loading: boolean;
  error?: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  sourceRecipeId?: string;
  sourceRecipeTitle?: string;
  purchased: boolean;
  alertLevel: 'safe' | 'red' | 'orange';
  matchedAllergens: ShoppingAllergenMatch[];
  createdAt: string;
}

export interface CommunityReview {
  id: string;
  authorName: string;
  brandName: string;
  productName: string;
  allergies: AllergyKey[];
  rating: number;
  comment: string;
  dateLabel: string;
  verifiedPurchase: boolean;
}

export interface ScanResult {
  productName: string;
  brand: string;
  alertLevel: 'red' | 'orange' | 'safe';
  alertHeadline: string;
  detectedIngredients: string[];
  matchedAllergens: Array<{
    allergen: string;
    ingredientSource: string;
    severity: 'red' | 'orange';
    subClassification?: AllergySubClassification;
    crossReactiveWith?: AllergyKey;
    explanation: string;
  }>;
  benefits: string[];
  summary: string;
  externalImageUrl?: string;
  externalFallbackImageUrl?: string;
  externalSvgFallbackUrl?: string;
  externalSource?: string;
  domain?: 'food' | 'cosmetics';
  regionLabel?: string;
  adviceNote?: string;
  productionDate?: string;
  expiryDate?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  pointsCost: number;
  discountEgp: number;
  description: string;
}

export interface DeliveryOrder {
  id: string;
  createdAt: string;
  branchName: string;
  fulfillmentType: 'delivery' | 'pickup';
  customerName: string;
  customerPhone: string;
  area: string;
  address: string;
  landmark?: string;
  deliverySlot: 'instant' | 'scheduled';
  paymentMethod: 'cod' | 'card';
  notes?: string;
  itemsCount: number;
  itemsSummary: string[];
  subtotalEgp: number;
  deliveryFeeEgp: number;
  discountEgp: number;
  totalEgp: number;
  eta: string;
  stageIndex: number; // 0: استلام الطلب, 1: تجهيز وفحص الحساسية, 2: مع المندوب, 3: تم التسليم
}

export type AppTab =
  | 'home'
  | 'scanner'
  | 'points'
  | 'branches'
  | 'wellness'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'delivery';

export interface RegisteredUserRecord {
  id: string;
  name: string;
  phone?: string;
  emergencyPhone?: string;
  age: string;
  gender: GenderOption | string;
  relation: string;
  governorate?: string;
  preferredBranch?: string;
  allergies: AllergyKey[];
  emergencyNote?: string;
  loyaltyId?: string;
  medicalId?: string;
  points: number;
  registeredAt: string;
  updatedAt: string;
}

export interface ProductErrorReport {
  id: string;
  itemName: string;
  barcode?: string;
  reason: string;
  details: string;
  createdAt: string;
}

export interface OwnerOverviewData {
  registrations: RegisteredUserRecord[];
  orders: DeliveryOrder[];
  reports: ProductErrorReport[];
  promotions: SeasonalBannerSlide[];
  subscriberCount: number;
  summary: {
    totalRegistrations: number;
    totalOrders: number;
    totalRevenueEgp: number;
    activePromotions: number;
    totalPromotions: number;
    totalReports: number;
    totalPointsIssued: number;
  };
}

export type SeasonalOfferType = 'ramadan' | 'new_year';

export interface SeasonalOffer {
  id: string;
  season_type: SeasonalOfferType;
  title: string;
  description: string;
  category: string;
  category_label: string;
  original_price: number;
  discounted_price: number;
  discount_percent: number;
  allergens: AllergyKey[];
  sugar_free?: boolean;
  diabetic_friendly?: boolean;
  available_branches: string[];
  image_url: string;
  is_bundle?: boolean;
  bundle_items?: string[];
  unit?: string;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BackgroundMusicTrack {
  id: string;
  title: string;
  url: string;
}

export interface VideoAd {
  id: string;
  title: string;
  sponsorName: string;
  description: string;
  videoUrl: string;
  posterUrl?: string;
  promoCode?: string;
  brandId?: string;
  safeForAllergies: AllergyKey[];
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AppMaintenanceSettings {
  id: number;
  is_maintenance: boolean;
  maintenance_message: string;
  default_language?: string;
  bg_music_enabled?: boolean;
  bg_music_volume?: number;
  bg_music_active_id?: string;
  bg_music_tracks?: BackgroundMusicTrack[];
  ramadan_section_enabled?: boolean;
  new_year_section_enabled?: boolean;
  welcome_audio_url?: string;
  logo_url?: string;
  brand_name?: string;
  app_slogan_ar?: string;
  app_slogan_en?: string;
  storageSource?: 'supabase' | 'local';
  supabaseConfigured?: boolean;
  missingMusicTrackIds?: string[];
  updatedAt?: string;
}

export interface ActivityLogPayload {
  id?: string;
  actionType:
    | 'product_scan'
    | 'ocr_scan'
    | 'sos_card_opened'
    | 'alternative_selected'
    | 'theme_changed'
    | 'recipe_tip_viewed'
    | 'shopping_list_added'
    | 'recipe_completed'
    | 'points_earned'
    | 'reward_redeemed';
  profileId?: string;
  profileName?: string;
  productName?: string;
  alertLevel?: 'safe' | 'orange' | 'red';
  details?: string;
  createdAt?: string;
}
