import type { AllergyKey, LoyaltyReward } from '../types/healthMatch';
import { getLanguageMeta } from './languages';

export interface TranslationDictionary {
  meta: {
    appTitle: string;
    appSubtitle: string;
    slogan: string;
  };
  nav: {
    home: string;
    scanner: string;
    wellness: string;
    points: string;
    branches: string;
    delivery: string;
    profile: string;
    settings: string;
    admin: string;
  };
  header: {
    safetyTitle: string;
    activeMemberPrefix: string;
    offlineBadge: string;
    notificationsBtn: string;
    notificationsTitle: string;
    clearNotifications: string;
    noNotifications: string;
    themeDark: string;
    themeLight: string;
    ownerBtn: string;
    hotlineAria: string;
    hotlineFast: string;
    cartBtn: string;
    sosBtn: string;
    languageQuickBtn: string;
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    scanCta: string;
    browseCta: string;
    branchesStat: string;
    productsStat: string;
    safetyStat: string;
  };
  language: {
    sectionTitle: string;
    sectionBadge: string;
    sectionDesc: string;
    quickArabic: string;
    quickEnglish: string;
    searchPlaceholder: string;
    regionAll: string;
    regionMiddleEastAfrica: string;
    regionEurope: string;
    regionAmericas: string;
    regionAsiaPacific: string;
    currentLanguageLabel: string;
    directionRtl: string;
    directionLtr: string;
    noLanguagesFound: string;
    resetToDefault: string;
    appDefaultLabel: string;
    worldCountLabel: string;
    nativeTranslationBadge: string;
    internationalFallbackBadge: string;
    savedToast: string;
  };
  settings: {
    kickerPrefix: string;
    title: string;
    subtitle: string;
    ownerManageBtn: string;
    sosBtn: string;
    visualThemeLabel: string;
    darkModeActive: string;
    lightModeActive: string;
    themeDesc: string;
    switchToLight: string;
    switchToDark: string;
    hapticsLabel: string;
    hapticsOn: string;
    hapticsOff: string;
    hapticsDesc: string;
    muteHaptics: string;
    enableHaptics: string;
    alertsLabel: string;
    alertsHeading: string;
    alertsDeniedDesc: string;
    alertsDefaultDesc: string;
    disablePush: string;
    enablePush: string;
    historyBtn: string;
    updatesPrivacyLabel: string;
    updatesPrivacyHeading: string;
    latestVersionNotePrefix: string;
    latestVersionNoteSuffix: string;
    checkUpdatesBtn: string;
    reopenOnboardingBtn: string;
    clearDataBtn: string;
    confirmClearQuestion: string;
    confirmClearYes: string;
    cancel: string;
  };
  admin: {
    portalTitle: string;
    portalSubtitle: string;
    passcodeLabel: string;
    passcodePlaceholder: string;
    enterDashboardBtn: string;
    checkingBtn: string;
    backToAppBtn: string;
    headerKicker: string;
    headerTitle: string;
    headerDesc: string;
    copyOwnerLink: string;
    copiedLink: string;
    refreshData: string;
    exportExcel: string;
    logout: string;
    backToStore: string;
    appSettingsTitle: string;
    appSettingsBadge: string;
    appStatusActive: string;
    appStatusMaintenance: string;
    appStatusActiveDesc: string;
    appStatusMaintenanceDesc: string;
    maintenanceMessageLabel: string;
    maintenancePlaceholder: string;
    defaultLanguageLabel: string;
    defaultLanguageHint: string;
    applyDefaultNow: string;
    saveAppSettingsBtn: string;
    savingAppSettingsBtn: string;
    activateMaintenanceBtn: string;
    deactivateMaintenanceBtn: string;
    tabRegistrations: string;
    tabOrders: string;
    tabPromotions: string;
    tabReports: string;
    tabGovernance: string;
    kpiRegistrations: string;
    kpiOrders: string;
    kpiPromotions: string;
    kpiReports: string;
    searchRegistrationsPlaceholder: string;
    exportSheetBtn: string;
    advanceStageBtn: string;
    deleteBtn: string;
    notifyAllBtn: string;
    addPromoTitle: string;
    savePromoBtn: string;
    noRecords: string;
  };
  onboarding: {
    badge: string;
    title: string;
    subtitle: string;
    languageQuickHint: string;
    nameLabel: string;
    namePlaceholder: string;
    ageLabel: string;
    genderLabel: string;
    relationLabel: string;
    allergiesTitle: string;
    allergiesHint: string;
    emergencyNoteLabel: string;
    emergencyNotePlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
    errorMissingName: string;
  };
  maintenance: {
    badge: string;
    title: string;
    subtitle: string;
    refreshBtn: string;
    checkingBtn: string;
    ownerLoginLink: string;
    hotlineNote: string;
  };
  common: {
    close: string;
    save: string;
    cancel: string;
    confirm: string;
    delete: string;
    edit: string;
    search: string;
    all: string;
    safe: string;
    warning: string;
    danger: string;
    egp: string;
    points: string;
    addToCart: string;
    addedToCart: string;
    scanNow: string;
    viewAll: string;
    call15260: string;
    loading: string;
    offlineReady: string;
    back: string;
    next: string;
    copy: string;
    copied: string;
    branchCountLabel: string;
  };
  home: {
    searchPlaceholder: string;
    allCategories: string;
    safeOnlyToggle: string;
    showingSafeFor: string;
    productsHeading: string;
    noProductsFound: string;
    featuredCompanies: string;
    allCompanies: string;
    quickSafetyCheck: string;
    reviewsBtn: string;
    allergensLabel: string;
    crossReactivityLabel: string;
    branchFilterTitle: string;
  };
  scanner: {
    title: string;
    subtitle: string;
    cameraTab: string;
    textTab: string;
    barcodeTab: string;
    startCamera: string;
    stopCamera: string;
    captureAnalyze: string;
    uploadImage: string;
    analyzing: string;
    ingredientsPlaceholder: string;
    analyzeTextBtn: string;
    barcodePlaceholder: string;
    searchBarcodeBtn: string;
    safeResultTitle: string;
    warningResultTitle: string;
    dangerResultTitle: string;
    recentScans: string;
    clearHistory: string;
    askAssistantTitle: string;
    askAssistantPlaceholder: string;
    askAssistantBtn: string;
  };
  branches: {
    title: string;
    subtitle: string;
    gpsLocateBtn: string;
    locatingBtn: string;
    nearestBadge: string;
    allRegions: string;
    openHours: string;
    callBranch: string;
    directionsBtn: string;
    selectForDelivery: string;
    selectedForDelivery: string;
    mapFallbackNote: string;
    distanceAway: string;
  };
  wellness: {
    title: string;
    subtitle: string;
    recipesTab: string;
    shoppingTab: string;
    crossAllergyTab: string;
    addIngredientPlaceholder: string;
    addBtn: string;
    clearChecked: string;
    completeRecipeBtn: string;
    recipeCompletedBadge: string;
    ingredientsLabel: string;
    stepsLabel: string;
    prepTimeLabel: string;
  };
  loyalty: {
    title: string;
    subtitle: string;
    currentPoints: string;
    spinWheelTitle: string;
    spinBtn: string;
    spinningBtn: string;
    rewardsTitle: string;
    redeemBtn: string;
    redeemedBtn: string;
    historyTitle: string;
    barcodeCardTitle: string;
    noHistory: string;
  };
  delivery: {
    title: string;
    subtitle: string;
    selectedBranchLabel: string;
    changeBranch: string;
    addressLabel: string;
    addressPlaceholder: string;
    phoneLabel: string;
    notesLabel: string;
    submitOrderBtn: string;
    activeOrdersTitle: string;
    noOrders: string;
    hotlineBanner: string;
  };
  profile: {
    title: string;
    subtitle: string;
    addMemberBtn: string;
    activeBadge: string;
    switchActiveBtn: string;
    allergiesHeading: string;
    emergencyHeading: string;
    saveChangesBtn: string;
    sosCardBtn: string;
    savedToast: string;
  };
  cart: {
    title: string;
    emptyTitle: string;
    emptySubtitle: string;
    subtotal: string;
    discount: string;
    total: string;
    checkoutBtn: string;
    clearCart: string;
  };
  footer: {
    tagline: string;
    branchesStat: string;
    productsStat: string;
    hotlineStat: string;
    rights: string;
  };
}

const AR_DICT: TranslationDictionary = {
  meta: {
    appTitle: 'HEALTH MATCH — دليلك الآمن للحساسية والتوصيل السريع 15260',
    appSubtitle: 'فحص المكونات بالذكاء الاصطناعي وتوصيل آمن لمرضى الحساسية',
    slogan: 'أمان عيلتك في كل لقمة ومنتج',
  },
  nav: {
    home: 'الرئيسية',
    scanner: 'الماسح الذكي',
    wellness: 'ركن الصحة',
    points: 'نقاطي',
    branches: 'الفروع',
    delivery: 'التوصيل',
    profile: 'ملفي',
    settings: 'الإعدادات',
    admin: 'الإدارة',
  },
  header: {
    safetyTitle: 'ملف الحماية النشط',
    activeMemberPrefix: 'العضو النشط',
    offlineBadge: 'وضع الأوفلاين نشط',
    notificationsBtn: 'التنبيهات',
    notificationsTitle: 'سجل تنبيهات العروض والتحديثات',
    clearNotifications: 'مسح الكل',
    noNotifications: 'لا توجد تنبيهات حالياً.',
    themeDark: 'الوضع الليلي',
    themeLight: 'الوضع النهاري',
    ownerBtn: 'إدارة المالك',
    hotlineAria: 'الخط الساخن 15260',
    hotlineFast: 'توصيل فوري',
    cartBtn: 'السلة',
    sosBtn: 'طوارئ SOS',
    languageQuickBtn: 'اللغة',
  },
  hero: {
    kicker: 'الدرع الذكي لحساسية الطعام والبشرة · الإصدار 3.0',
    title: 'تسوّق واطلب بثقة كاملة حسب ملف حساسيتك',
    subtitle: 'فحص فوري للمكونات والباركود بالذكاء الاصطناعي، تصفية ذكية للمنتجات، وتوصيل سريع من 24 فرعاً عبر الخط الساخن 15260.',
    scanCta: 'افحص منتجك الآن',
    browseCta: 'تصفح المنتجات الآمنة',
    branchesStat: '24 فرعاً متاحاً',
    productsStat: '140+ منتج معتمد',
    safetyStat: 'حماية أونلاين وأوفلاين',
  },
  language: {
    sectionTitle: 'إعدادات اللغة ولغات العالم (i18n)',
    sectionBadge: 'دعم أكثر من 55 لغة عالمية',
    sectionDesc: 'بدّل فوراً بين اللغة العربية وجميع لغات العالم مع ضبط اتجاه الواجهة (RTL / LTR) تلقائياً وبدون الحاجة لاتصال بالإنترنت.',
    quickArabic: 'العربية (RTL)',
    quickEnglish: 'English (LTR)',
    searchPlaceholder: 'ابحث باسم اللغة بالعربية أو الإنجليزية أو الكود (مثال: French, عربي, ES)...',
    regionAll: 'كل لغات العالم',
    regionMiddleEastAfrica: 'الشرق الأوسط وأفريقيا',
    regionEurope: 'أوروبا',
    regionAmericas: 'الأمريكتان',
    regionAsiaPacific: 'آسيا والمحيط الهادئ',
    currentLanguageLabel: 'اللغة النشطة حالياً',
    directionRtl: 'اتجاه من اليمين لليسار (RTL)',
    directionLtr: 'اتجاه من اليسار لليمين (LTR)',
    noLanguagesFound: 'لم يتم العثور على لغة مطابقة لبحثك.',
    resetToDefault: 'استعادة لغة التطبيق الافتراضية',
    appDefaultLabel: 'لغة التطبيق الافتراضية',
    worldCountLabel: 'لغة عالمية مدعومة',
    nativeTranslationBadge: 'ترجمة كاملة مدمجة',
    internationalFallbackBadge: 'واجهة دولية موحدة',
    savedToast: 'تم تغيير لغة التطبيق إلى',
  },
  settings: {
    kickerPrefix: 'إعدادات التطبيق والنظام',
    title: 'الإعدادات واللغة والهيكل الإداري',
    subtitle: 'تحكم في لغة التطبيق العالمية، المظهر، المؤثرات الصوتية، التنبيهات، التحديثات، واطّلع على الملف التنفيذي والهيكل الإداري الكامل لمنظومة HEALTH MATCH.',
    ownerManageBtn: 'إدارة التطبيق (للمالك)',
    sosBtn: 'بطاقة الطوارئ SOS',
    visualThemeLabel: 'المظهر البصري',
    darkModeActive: 'الوضع الليلي مفعّل',
    lightModeActive: 'الوضع النهاري مفعّل',
    themeDesc: 'بدّل بين الخلفية البيضاء النقية والوضع الليلي المريح للعين.',
    switchToLight: 'التبديل للوضع النهاري',
    switchToDark: 'التبديل للوضع الليلي',
    hapticsLabel: 'التأثيرات (soft_click)',
    hapticsOn: 'الاهتزاز والصوت الناعم مفعلان',
    hapticsOff: 'صوت اللمس مكتوم',
    hapticsDesc: 'استجابة لمسية وصوت ناعم عند الفحص والضغط على الأزرار.',
    muteHaptics: 'كتم الصوت والاهتزاز',
    enableHaptics: 'تفعيل الصوت والاهتزاز',
    alertsLabel: 'التنبيهات والتحديثات',
    alertsHeading: 'إشعارات العروض وفحص النسخة',
    alertsDeniedDesc: 'تم حظر إشعارات المتصفح — يمكنك استعراض السجل من هنا.',
    alertsDefaultDesc: 'تابع العروض المعتمدة وأحدث تحديثات التطبيق.',
    disablePush: 'إيقاف الدفع',
    enablePush: 'تفعيل الدفع',
    historyBtn: 'السجل',
    updatesPrivacyLabel: 'التحديثات والخصوصية المحلية',
    updatesPrivacyHeading: 'بياناتك محفوظة محلياً على جهازك وتعمل أونلاين وأوفلاين',
    latestVersionNotePrefix: 'أنت تستخدم أحدث إصدار متاح',
    latestVersionNoteSuffix: '— النظام محدّث.',
    checkUpdatesBtn: 'فحص التحديثات',
    reopenOnboardingBtn: 'شاشة التسجيل الأولية',
    clearDataBtn: 'مسح بياناتي',
    confirmClearQuestion: 'تأكيد المسح؟',
    confirmClearYes: 'نعم، امسح',
    cancel: 'إلغاء',
  },
  admin: {
    portalTitle: 'بوابة المالك وإدارة HEALTH MATCH',
    portalSubtitle: 'أدخل رمز مرور المالك للوصول إلى إدارة التطبيق، اللغة الافتراضية، الأعضاء، الطلبات، والعروض.',
    passcodeLabel: 'رمز مرور المالك',
    passcodePlaceholder: 'أدخل رمز المرور...',
    enterDashboardBtn: 'دخول لوحة الإدارة',
    checkingBtn: 'جاري التحقق...',
    backToAppBtn: 'العودة للتطبيق',
    headerKicker: 'لوحة تحكم المالك والإدارة العليا',
    headerTitle: 'إدارة التطبيق والبيانات الحية',
    headerDesc: 'مراقبة الأعضاء، الطلبات، إعلانات الشركات، التقارير، إعدادات اللغة الافتراضية ووضع الصيانة.',
    copyOwnerLink: 'نسخ رابط الإدارة المباشر',
    copiedLink: 'تم نسخ الرابط',
    refreshData: 'تحديث البيانات',
    exportExcel: 'تصدير Excel شامل',
    logout: 'تسجيل خروج',
    backToStore: 'العودة للمتجر',
    appSettingsTitle: 'إعدادات التطبيق وحالة الصيانة واللغة',
    appSettingsBadge: 'مربوط مع app_settings',
    appStatusActive: 'التطبيق يعمل الآن لجميع المستخدمين',
    appStatusMaintenance: 'التطبيق في وضع الصيانة والتحديث',
    appStatusActiveDesc: 'جميع الخدمات والماسح والطلبات متاحة بشكل طبيعي.',
    appStatusMaintenanceDesc: 'تظهر شاشة الصيانة للزوار لحين إيقاف وضع الصيانة.',
    maintenanceMessageLabel: 'رسالة شاشة التحديث والصيانة',
    maintenancePlaceholder: 'اكتب الرسالة التي تظهر للمستخدمين أثناء الصيانة...',
    defaultLanguageLabel: 'لغة التطبيق الافتراضية (تطبيق فوري وللنظام)',
    defaultLanguageHint: 'اختر اللغة الافتراضية للتطبيق من بين العربية ولغات العالم. يتم حفظها في إعدادات التطبيق.',
    applyDefaultNow: 'تطبيق هذه اللغة على شاشتي الآن',
    saveAppSettingsBtn: 'حفظ إعدادات التطبيق',
    savingAppSettingsBtn: 'جاري الحفظ...',
    activateMaintenanceBtn: 'تفعيل وضع الصيانة',
    deactivateMaintenanceBtn: 'تشغيل التطبيق الآن',
    tabRegistrations: 'الأعضاء المسجلون',
    tabOrders: 'الطلبات الحية',
    tabPromotions: 'إعلانات الشركات',
    tabReports: 'بلاغات الأخطاء',
    tabGovernance: 'الهيكل والوثيقة',
    kpiRegistrations: 'الأعضاء المسجلون',
    kpiOrders: 'إجمالي الطلبات',
    kpiPromotions: 'العروض النشطة',
    kpiReports: 'البلاغات الواردة',
    searchRegistrationsPlaceholder: 'ابحث بالاسم أو الهاتف أو المحافظة...',
    exportSheetBtn: 'تصدير CSV',
    advanceStageBtn: 'ترقية المرحلة',
    deleteBtn: 'حذف',
    notifyAllBtn: 'إرسال إشعار للجميع',
    addPromoTitle: 'إضافة عرض أو إعلان شركة معتمد',
    savePromoBtn: 'حفظ ونشر العرض',
    noRecords: 'لا توجد سجلات مطابقة حالياً.',
  },
  onboarding: {
    badge: 'التسجيل السريع الآمن · HEALTH MATCH',
    title: 'أنشئ ملف الحماية الشخصي لعائلتك',
    subtitle: 'تساعدنا بياناتك في تنبيهك فوراً من أي مكون قد يسبب حساسية أو حساسية متقاطعة أثناء التسوق والفحص.',
    languageQuickHint: 'اختر لغتك المفضلة في أي وقت:',
    nameLabel: 'الاسم الكامل',
    namePlaceholder: 'مثال: مريم عادل',
    ageLabel: 'العمر',
    genderLabel: 'النوع',
    relationLabel: 'صلة القرابة',
    allergiesTitle: 'حدد أنواع الحساسية لديك:',
    allergiesHint: 'يمكنك اختيار أكثر من حساسية أو تعديلها لاحقاً من ملفك الشخصي.',
    emergencyNoteLabel: 'ملاحظات طبية / طوارئ (اختياري)',
    emergencyNotePlaceholder: 'مثال: يحمل قلم إبينفرين أو تحذير من تلامس الأسطح...',
    submitBtn: 'حفظ الملف والبدء الآن',
    submittingBtn: 'جاري الحفظ...',
    errorMissingName: 'يرجى كتابة الاسم أولاً للمتابعة.',
  },
  maintenance: {
    badge: 'وضع التحديث والصيانة المجدول',
    title: 'نعمل حالياً على ترقية وتحديث HEALTH MATCH',
    subtitle: 'نعتذر عن التوقف المؤقت — فريقنا الهندسي يحدّث قاعدة بيانات المكونات والخدمات لضمان أعلى دقة وأمان.',
    refreshBtn: 'إعادة فحص حالة التطبيق',
    checkingBtn: 'جاري التحقق...',
    ownerLoginLink: 'دخول المالك والإدارة',
    hotlineNote: 'للطلبات العاجلة أو الاستفسارات الطبية اتصل على 15260',
  },
  common: {
    close: 'إغلاق',
    save: 'حفظ',
    cancel: 'إلغاء',
    confirm: 'تأكيد',
    delete: 'حذف',
    edit: 'تعديل',
    search: 'بحث',
    all: 'الكل',
    safe: 'آمن لملفك',
    warning: 'تحذير متقاطع',
    danger: 'خطر حساسية',
    egp: 'ج.م',
    points: 'نقطة',
    addToCart: 'أضف للسلة',
    addedToCart: 'تمت الإضافة',
    scanNow: 'افحص المكونات',
    viewAll: 'عرض الكل',
    call15260: 'اتصل بـ 15260',
    loading: 'جاري التحميل...',
    offlineReady: 'يعمل بدون إنترنت',
    back: 'رجوع',
    next: 'التالي',
    copy: 'نسخ',
    copied: 'تم النسخ',
    branchCountLabel: '24 فرعاً معتمداً',
  },
  home: {
    searchPlaceholder: 'ابحث عن منتج، شركة، أو مكون...',
    allCategories: 'كل الأقسام',
    safeOnlyToggle: 'الآمنة لملفي فقط',
    showingSafeFor: 'مفلتر تلقائياً لملف:',
    productsHeading: 'المنتجات المعتمدة والبدائل الآمنة',
    noProductsFound: 'لا توجد منتجات مطابقة لخيارات البحث الحالية.',
    featuredCompanies: 'الشركات والعلامات التجارية المعتمدة',
    allCompanies: 'كل الشركات',
    quickSafetyCheck: 'فحص التوافق مع ملفك',
    reviewsBtn: 'التقييمات',
    allergensLabel: 'مسببات الحساسية:',
    crossReactivityLabel: 'حساسية متقاطعة محتملة:',
    branchFilterTitle: 'الفرع المختار للتوصيل',
  },
  scanner: {
    title: 'الماسح الذكي للمكونات والباركود',
    subtitle: 'صوّر غلاف المنتج، الصق قائمة المكونات، أو أدخل الباركود لفحص فوري ضد ملف حساسيتك والحساسية المتقاطعة.',
    cameraTab: 'الكاميرا الذكية',
    textTab: 'تحليل النص',
    barcodeTab: 'الباركود',
    startCamera: 'تشغيل الكاميرا',
    stopCamera: 'إيقاف الكاميرا',
    captureAnalyze: 'التقاط وفحص الآن',
    uploadImage: 'رفع صورة منتج',
    analyzing: 'جاري الفحص والتحليل...',
    ingredientsPlaceholder: 'الصق مكونات المنتج هنا بالعربية أو الإنجليزية...',
    analyzeTextBtn: 'تحليل المكونات الآن',
    barcodePlaceholder: 'أدخل رقم الباركود (مثال: 622100000001)...',
    searchBarcodeBtn: 'فحص الباركود',
    safeResultTitle: 'المنتج آمن لملفك الصحي',
    warningResultTitle: 'تنبيه حساسية متقاطعة أو آثار محتملة',
    dangerResultTitle: 'تحذير: يحتوي على مسبب حساسية مباشر!',
    recentScans: 'سجل الفحوصات الأخيرة (يعمل أوفلاين)',
    clearHistory: 'مسح السجل',
    askAssistantTitle: 'استشارة فورية حول المكون',
    askAssistantPlaceholder: 'اسأل عن أي مكون أو بديل آمن...',
    askAssistantBtn: 'تحليل السؤال',
  },
  branches: {
    title: 'شبكة فروع HEALTH MATCH المعتمدة (24 فرعاً)',
    subtitle: 'استكشف أقرب فرع في الإسكندرية والساحل الشمالي والدلتا والقاهرة عبر GPS واختر فرعك للتوصيل السريع.',
    gpsLocateBtn: 'تحديد أقرب فرع عبر GPS',
    locatingBtn: 'جاري تحديد موقعك...',
    nearestBadge: 'الأقرب لموقعك',
    allRegions: 'كل المناطق',
    openHours: 'مواعيد العمل',
    callBranch: 'اتصال بالفرع',
    directionsBtn: 'الاتجاهات على الخريطة',
    selectForDelivery: 'اختيار للتوصيل',
    selectedForDelivery: 'الفرع المختار للتوصيل',
    mapFallbackNote: 'خريطة تفاعلية محلية تعمل بكفاءة حتى مع ضعف الشبكة.',
    distanceAway: 'كم تقريباً',
  },
  wellness: {
    title: 'ركن الصحة والوصفات وقائمة التسوق الذكية',
    subtitle: 'وصفات خالية من مسببات الحساسية، تحليل تلقائي لقائمة مشترياتك بما يشمل الحساسية المتقاطعة.',
    recipesTab: 'وصفات آمنة',
    shoppingTab: 'قائمة التسوق الذكية',
    crossAllergyTab: 'دليل الحساسية المتقاطعة',
    addIngredientPlaceholder: 'أضف مكوناً أو منتجاً (سيتم فحصه فوراً)...',
    addBtn: 'فحص وإضافة',
    clearChecked: 'مسح المكتمل',
    completeRecipeBtn: 'أتممت تحضير الوصفة (+15 نقطة)',
    recipeCompletedBadge: 'تم التحضير بنجاح',
    ingredientsLabel: 'المكونات',
    stepsLabel: 'خطوات التحضير',
    prepTimeLabel: 'وقت التحضير',
  },
  loyalty: {
    title: 'نقاط الصحة والمكافآت وعجلة الحظ الملكية',
    subtitle: 'اجمع النقاط مع كل فحص منتج، وصفة صحية، أو طلب توصيل، وأدر عجلة الحظ للفوز بجوائز فورية.',
    currentPoints: 'رصيد نقاطك الحالي',
    spinWheelTitle: 'عجلة الحظ الملكية — HEALTH MATCH',
    spinBtn: 'أدر العجلة الآن',
    spinningBtn: 'العجلة تدور...',
    rewardsTitle: 'مكافآت وكوبونات قابلة للاستبدال',
    redeemBtn: 'استبدال المكافأة',
    redeemedBtn: 'مفعّلة الآن',
    historyTitle: 'سجل النقاط والمكافآت',
    barcodeCardTitle: 'بطاقة الولاء الرقمية للفرع',
    noHistory: 'لا توجد حركات نقاط مسجلة حتى الآن.',
  },
  delivery: {
    title: 'التوصيل السريع والتتبع الحي · 15260',
    subtitle: 'توصيل مبرد ومعزول لضمان خلو المنتجات من التلوث المتبادل، مع تتبع مباشر لكل مرحلة.',
    selectedBranchLabel: 'فرع الانطلاق المختار',
    changeBranch: 'تغيير الفرع',
    addressLabel: 'عنوان التوصيل بالتفصيل',
    addressPlaceholder: 'الحي، الشارع، رقم العمارة والشقة...',
    phoneLabel: 'رقم الهاتف للتواصل',
    notesLabel: 'ملاحظات الحساسية للمندوب',
    submitOrderBtn: 'تأكيد إرسال الطلب الآن',
    activeOrdersTitle: 'تتبع الطلبات الحية',
    noOrders: 'لم تقم بإرسال أي طلب توصيل حتى الآن.',
    hotlineBanner: 'الخط الساخن الموحد 15260 متاح لطلبات الطوارئ والاستبدال الفوري.',
  },
  profile: {
    title: 'ملفات العائلة والبطاقة الطبية للطوارئ',
    subtitle: 'أدر ملفات جميع أفراد العائلة، حدد أنواع الحساسية الدقيقة، واعرض بطاقة الطوارئ SOS بضغطة واحدة.',
    addMemberBtn: 'إضافة فرد عائلة',
    activeBadge: 'الملف النشط حالياً',
    switchActiveBtn: 'تفعيل هذا الملف',
    allergiesHeading: 'الحساسيات المسجلة لهذا العضو',
    emergencyHeading: 'ملاحظات الطوارئ الطبية',
    saveChangesBtn: 'حفظ تعديلات الملف',
    sosCardBtn: 'فتح بطاقة الطوارئ SOS',
    savedToast: 'تم تحديث بيانات الملف الشخصي بنجاح.',
  },
  cart: {
    title: 'سلة المشتريات الآمنة',
    emptyTitle: 'السلة فارغة حالياً',
    emptySubtitle: 'أضف منتجات معتمدة متوافقة مع ملف حساسيتك للبدء.',
    subtotal: 'المجموع الفرعي',
    discount: 'خصم المكافأة',
    total: 'الإجمالي النهائي',
    checkoutBtn: 'المتابعة لإتمام الطلب والتوصيل',
    clearCart: 'إفراغ السلة',
  },
  footer: {
    tagline: 'منظومة HEALTH MATCH الذكية لحماية مرضى حساسية الطعام والبشرة أونلاين وأوفلاين.',
    branchesStat: '24 فرعاً مغطى بالـ GPS',
    productsStat: '140+ منتج معتمد طبياً',
    hotlineStat: 'الخط الساخن: 15260',
    rights: '© 2027 HEALTH MATCH — Group13. جميع الحقوق محفوظة.',
  },
};

const EN_DICT: TranslationDictionary = {
  meta: {
    appTitle: 'HEALTH MATCH — Safe Allergy Companion & Express Delivery 15260',
    appSubtitle: 'Smart ingredient scanning and allergy-safe express delivery',
    slogan: 'Protecting your family in every bite and product',
  },
  nav: {
    home: 'Home',
    scanner: 'Smart Scan',
    wellness: 'Wellness Hub',
    points: 'Rewards',
    branches: 'Branches',
    delivery: 'Delivery',
    profile: 'Profile',
    settings: 'Settings',
    admin: 'Admin',
  },
  header: {
    safetyTitle: 'Active Safety Shield',
    activeMemberPrefix: 'Active Member',
    offlineBadge: 'Offline Mode Active',
    notificationsBtn: 'Alerts',
    notificationsTitle: 'Offers & System Alerts History',
    clearNotifications: 'Clear All',
    noNotifications: 'No alerts at the moment.',
    themeDark: 'Dark Mode',
    themeLight: 'Light Mode',
    ownerBtn: 'Owner Panel',
    hotlineAria: 'Hotline 15260',
    hotlineFast: 'Express',
    cartBtn: 'Cart',
    sosBtn: 'SOS Card',
    languageQuickBtn: 'Language',
  },
  hero: {
    kicker: 'Smart Food & Skin Allergy Shield · Version 3.0',
    title: 'Shop & Order with Full Confidence for Your Allergy Profile',
    subtitle: 'Instant smart ingredient & barcode checking, personalized product safety filtering, and express delivery from 24 GPS-enabled branches via hotline 15260.',
    scanCta: 'Scan Product Now',
    browseCta: 'Browse Safe Products',
    branchesStat: '24 Branches Ready',
    productsStat: '140+ Certified Items',
    safetyStat: 'Online & Offline Protection',
  },
  language: {
    sectionTitle: 'Language & World Languages (i18n)',
    sectionBadge: '55+ World Languages Supported',
    sectionDesc: 'Switch instantly between Arabic and all world languages with automatic RTL/LTR layout adaptation and full offline support.',
    quickArabic: 'العربية (RTL)',
    quickEnglish: 'English (LTR)',
    searchPlaceholder: 'Search language by name or code (e.g. Arabic, French, ES, JA)...',
    regionAll: 'All World Languages',
    regionMiddleEastAfrica: 'Middle East & Africa',
    regionEurope: 'Europe',
    regionAmericas: 'Americas',
    regionAsiaPacific: 'Asia & Pacific',
    currentLanguageLabel: 'Currently Active Language',
    directionRtl: 'Right-to-Left (RTL)',
    directionLtr: 'Left-to-Right (LTR)',
    noLanguagesFound: 'No matching language found for your search.',
    resetToDefault: 'Reset to App Default Language',
    appDefaultLabel: 'App Default Language',
    worldCountLabel: 'Supported World Languages',
    nativeTranslationBadge: 'Full Built-In Pack',
    internationalFallbackBadge: 'International UI Mode',
    savedToast: 'App language switched to',
  },
  settings: {
    kickerPrefix: 'App & System Settings',
    title: 'Settings, World Languages & Governance',
    subtitle: 'Control global app language, visual theme, tactile audio feedback, notifications, updates, and view the full HEALTH MATCH executive specification.',
    ownerManageBtn: 'Manage App (Owner)',
    sosBtn: 'Emergency SOS Card',
    visualThemeLabel: 'Visual Theme',
    darkModeActive: 'Dark Mode Enabled',
    lightModeActive: 'Light Mode Enabled',
    themeDesc: 'Switch between crisp daylight clarity and eye-friendly night mode.',
    switchToLight: 'Switch to Light Mode',
    switchToDark: 'Switch to Dark Mode',
    hapticsLabel: 'Tactile Feedback (soft_click)',
    hapticsOn: 'Haptics & Soft Click Enabled',
    hapticsOff: 'Tactile Sound Muted',
    hapticsDesc: 'Subtle vibration and audio feedback during scans and interactions.',
    muteHaptics: 'Mute Sound & Haptics',
    enableHaptics: 'Enable Sound & Haptics',
    alertsLabel: 'Alerts & Updates',
    alertsHeading: 'Offer Push Alerts & Version Check',
    alertsDeniedDesc: 'Browser notifications are blocked — inspect recent alerts here.',
    alertsDefaultDesc: 'Stay updated on verified brand offers and new app releases.',
    disablePush: 'Disable Push',
    enablePush: 'Enable Push',
    historyBtn: 'History',
    updatesPrivacyLabel: 'Updates & Local Privacy',
    updatesPrivacyHeading: 'Your data stays safely on your device and works online & offline',
    latestVersionNotePrefix: 'You are on the latest release',
    latestVersionNoteSuffix: '— system is up to date.',
    checkUpdatesBtn: 'Check Updates',
    reopenOnboardingBtn: 'Reopen Setup Wizard',
    clearDataBtn: 'Clear My Data',
    confirmClearQuestion: 'Confirm wipe?',
    confirmClearYes: 'Yes, Clear',
    cancel: 'Cancel',
  },
  admin: {
    portalTitle: 'HEALTH MATCH Owner & Admin Portal',
    portalSubtitle: 'Enter your owner passcode to manage app status, default language, members, live orders, and promotions.',
    passcodeLabel: 'Owner Passcode',
    passcodePlaceholder: 'Enter passcode...',
    enterDashboardBtn: 'Open Admin Dashboard',
    checkingBtn: 'Verifying...',
    backToAppBtn: 'Back to App',
    headerKicker: 'Executive Control & Operations Center',
    headerTitle: 'App Management & Live Operations',
    headerDesc: 'Monitor members, live orders, brand promotions, error reports, default language, and maintenance mode.',
    copyOwnerLink: 'Copy Direct Admin Link',
    copiedLink: 'Link Copied',
    refreshData: 'Refresh Data',
    exportExcel: 'Export Full Excel',
    logout: 'Sign Out',
    backToStore: 'Back to Store',
    appSettingsTitle: 'App Settings, Maintenance & Default Language',
    appSettingsBadge: 'Synced with app_settings',
    appStatusActive: 'App is LIVE for all users',
    appStatusMaintenance: 'App is in Maintenance & Update Mode',
    appStatusActiveDesc: 'All features, scanner, and delivery services are operating normally.',
    appStatusMaintenanceDesc: 'Visitors see the maintenance screen until you turn it back on.',
    maintenanceMessageLabel: 'Maintenance Screen Message',
    maintenancePlaceholder: 'Enter the message shown to users during updates...',
    defaultLanguageLabel: 'Default App Language (Global & Instant)',
    defaultLanguageHint: 'Select the default language from Arabic and all world languages. Saved in app settings.',
    applyDefaultNow: 'Apply to my screen right now',
    saveAppSettingsBtn: 'Save App Settings',
    savingAppSettingsBtn: 'Saving...',
    activateMaintenanceBtn: 'Enable Maintenance Mode',
    deactivateMaintenanceBtn: 'Bring App Online',
    tabRegistrations: 'Members',
    tabOrders: 'Live Orders',
    tabPromotions: 'Brand Ads',
    tabReports: 'Error Reports',
    tabGovernance: 'Org & Docs',
    kpiRegistrations: 'Registered Members',
    kpiOrders: 'Total Orders',
    kpiPromotions: 'Active Promotions',
    kpiReports: 'Submitted Reports',
    searchRegistrationsPlaceholder: 'Search by name, phone, or governorate...',
    exportSheetBtn: 'Export CSV',
    advanceStageBtn: 'Advance Stage',
    deleteBtn: 'Delete',
    notifyAllBtn: 'Notify All Users',
    addPromoTitle: 'Add Certified Brand Promotion',
    savePromoBtn: 'Publish Promotion',
    noRecords: 'No matching records found.',
  },
  onboarding: {
    badge: 'Safe Quick Setup · HEALTH MATCH',
    title: 'Create Your Family Allergy Protection Profile',
    subtitle: 'Your profile helps us warn you immediately about any allergen or cross-reactive ingredient while shopping or scanning.',
    languageQuickHint: 'Choose your preferred language anytime:',
    nameLabel: 'Full Name',
    namePlaceholder: 'e.g. Mariam Adel',
    ageLabel: 'Age',
    genderLabel: 'Gender',
    relationLabel: 'Relationship',
    allergiesTitle: 'Select your allergies:',
    allergiesHint: 'You can pick multiple allergies and update them anytime in your profile.',
    emergencyNoteLabel: 'Medical / Emergency Notes (Optional)',
    emergencyNotePlaceholder: 'e.g. Carries epinephrine auto-injector or cross-contact warning...',
    submitBtn: 'Save Profile & Start',
    submittingBtn: 'Saving...',
    errorMissingName: 'Please enter your name first to continue.',
  },
  maintenance: {
    badge: 'Scheduled System Upgrade',
    title: 'We Are Upgrading HEALTH MATCH',
    subtitle: 'Thanks for your patience — our engineering team is updating ingredient safety databases for peak accuracy.',
    refreshBtn: 'Re-check App Status',
    checkingBtn: 'Checking...',
    ownerLoginLink: 'Owner & Admin Login',
    hotlineNote: 'For urgent orders or medical support call 15260',
  },
  common: {
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    search: 'Search',
    all: 'All',
    safe: 'Safe for You',
    warning: 'Cross-Reactivity Warning',
    danger: 'Allergen Alert',
    egp: 'EGP',
    points: 'pts',
    addToCart: 'Add to Cart',
    addedToCart: 'Added',
    scanNow: 'Scan Ingredients',
    viewAll: 'View All',
    call15260: 'Call 15260',
    loading: 'Loading...',
    offlineReady: 'Works Offline',
    back: 'Back',
    next: 'Next',
    copy: 'Copy',
    copied: 'Copied',
    branchCountLabel: '24 Verified Branches',
  },
  home: {
    searchPlaceholder: 'Search products, brands, or ingredients...',
    allCategories: 'All Categories',
    safeOnlyToggle: 'Safe for My Profile Only',
    showingSafeFor: 'Filtered automatically for:',
    productsHeading: 'Certified Products & Safe Alternatives',
    noProductsFound: 'No products match your current filter selection.',
    featuredCompanies: 'Certified Brands & Partners',
    allCompanies: 'All Brands',
    quickSafetyCheck: 'Safety Match Check',
    reviewsBtn: 'Reviews',
    allergensLabel: 'Allergens:',
    crossReactivityLabel: 'Possible Cross-Reactivity:',
    branchFilterTitle: 'Selected Delivery Branch',
  },
  scanner: {
    title: 'Smart Ingredient & Barcode Scanner',
    subtitle: 'Snap a label, paste ingredients, or enter a barcode for instant analysis against your allergies and cross-reactivity risks.',
    cameraTab: 'Smart Camera',
    textTab: 'Ingredient Text',
    barcodeTab: 'Barcode',
    startCamera: 'Start Camera',
    stopCamera: 'Stop Camera',
    captureAnalyze: 'Capture & Analyze',
    uploadImage: 'Upload Product Photo',
    analyzing: 'Analyzing ingredients...',
    ingredientsPlaceholder: 'Paste product ingredients here (Arabic or English)...',
    analyzeTextBtn: 'Analyze Ingredients Now',
    barcodePlaceholder: 'Enter barcode number (e.g. 622100000001)...',
    searchBarcodeBtn: 'Check Barcode',
    safeResultTitle: 'Product is Safe for Your Profile',
    warningResultTitle: 'Cross-Reactivity or Trace Warning',
    dangerResultTitle: 'Danger: Contains Direct Allergen!',
    recentScans: 'Recent Scan History (Offline Ready)',
    clearHistory: 'Clear History',
    askAssistantTitle: 'Instant Ingredient Guidance',
    askAssistantPlaceholder: 'Ask about an ingredient or safe alternative...',
    askAssistantBtn: 'Check Question',
  },
  branches: {
    title: 'HEALTH MATCH Certified Branch Network (24 Branches)',
    subtitle: 'Find the closest branch across Alexandria, North Coast, Delta & Cairo via GPS and choose it for fast delivery.',
    gpsLocateBtn: 'Find Nearest Branch via GPS',
    locatingBtn: 'Locating you...',
    nearestBadge: 'Nearest to You',
    allRegions: 'All Regions',
    openHours: 'Opening Hours',
    callBranch: 'Call Branch',
    directionsBtn: 'Get Directions',
    selectForDelivery: 'Select for Delivery',
    selectedForDelivery: 'Selected Delivery Branch',
    mapFallbackNote: 'Interactive local branch view works smoothly even on weak networks.',
    distanceAway: 'km away',
  },
  wellness: {
    title: 'Wellness Hub, Safe Recipes & Smart Shopping List',
    subtitle: 'Allergen-free recipes and automatic shopping ingredient checks including cross-reactivity risks.',
    recipesTab: 'Safe Recipes',
    shoppingTab: 'Smart Shopping List',
    crossAllergyTab: 'Cross-Reactivity Guide',
    addIngredientPlaceholder: 'Add an ingredient or product (auto-checked)...',
    addBtn: 'Check & Add',
    clearChecked: 'Clear Checked',
    completeRecipeBtn: 'Mark Recipe Completed (+15 pts)',
    recipeCompletedBadge: 'Completed',
    ingredientsLabel: 'Ingredients',
    stepsLabel: 'Preparation Steps',
    prepTimeLabel: 'Prep Time',
  },
  loyalty: {
    title: 'Health Points, Rewards & Royal Spin Wheel',
    subtitle: 'Earn points from scans, safe recipes, and deliveries — spin the luxury wheel for instant perks.',
    currentPoints: 'Current Points Balance',
    spinWheelTitle: 'Royal Lucky Wheel — HEALTH MATCH',
    spinBtn: 'Spin the Wheel',
    spinningBtn: 'Spinning...',
    rewardsTitle: 'Redeemable Rewards & Vouchers',
    redeemBtn: 'Redeem Reward',
    redeemedBtn: 'Active Now',
    historyTitle: 'Points & Rewards Ledger',
    barcodeCardTitle: 'Digital Branch Loyalty Pass',
    noHistory: 'No points activity recorded yet.',
  },
  delivery: {
    title: 'Express Delivery & Live Tracking · 15260',
    subtitle: 'Chilled, allergen-isolated delivery with real-time stage tracking from branch to doorstep.',
    selectedBranchLabel: 'Dispatch Branch',
    changeBranch: 'Change Branch',
    addressLabel: 'Detailed Delivery Address',
    addressPlaceholder: 'District, street, building & apartment number...',
    phoneLabel: 'Contact Phone Number',
    notesLabel: 'Courier Allergy Safety Notes',
    submitOrderBtn: 'Confirm & Place Order',
    activeOrdersTitle: 'Live Order Tracking',
    noOrders: 'You have not placed any delivery orders yet.',
    hotlineBanner: 'Unified hotline 15260 is available for urgent orders and instant swaps.',
  },
  profile: {
    title: 'Family Profiles & Emergency SOS Medical Card',
    subtitle: 'Manage allergy profiles for every family member and display the SOS medical card with one tap.',
    addMemberBtn: 'Add Family Member',
    activeBadge: 'Currently Active',
    switchActiveBtn: 'Set Active Profile',
    allergiesHeading: 'Registered Allergies for Member',
    emergencyHeading: 'Emergency Medical Instructions',
    saveChangesBtn: 'Save Profile Changes',
    sosCardBtn: 'Open Emergency SOS Card',
    savedToast: 'Profile updated successfully.',
  },
  cart: {
    title: 'Safe Shopping Cart',
    emptyTitle: 'Your Cart is Empty',
    emptySubtitle: 'Add verified products matched to your allergy profile to begin.',
    subtotal: 'Subtotal',
    discount: 'Reward Discount',
    total: 'Final Total',
    checkoutBtn: 'Proceed to Delivery Checkout',
    clearCart: 'Clear Cart',
  },
  footer: {
    tagline: 'HEALTH MATCH intelligent ecosystem protecting food & skin allergy patients online and offline.',
    branchesStat: '24 GPS-Enabled Branches',
    productsStat: '140+ Medically Verified Products',
    hotlineStat: 'Hotline: 15260',
    rights: '© 2027 HEALTH MATCH — Group13. All rights reserved.',
  },
};

type PartialTranslation = {
  [K in keyof TranslationDictionary]?: Partial<TranslationDictionary[K]>;
};

const WORLD_NATIVE_PACKS: Record<string, PartialTranslation> = {
  fr: {
    meta: { appTitle: 'HEALTH MATCH — Guide Allergies & Livraison 15260', appSubtitle: 'Analyse intelligente des ingrédients et livraison sécurisée', slogan: 'La sécurité de votre famille à chaque choix' },
    nav: { home: 'Accueil', scanner: 'Scanner', wellness: 'Bien-être', points: 'Points', branches: 'Agences', delivery: 'Livraison', profile: 'Profil', settings: 'Paramètres', admin: 'Admin' },
    header: { safetyTitle: 'Bouclier Actif', activeMemberPrefix: 'Membre actif', offlineBadge: 'Mode hors ligne', notificationsBtn: 'Alertes', themeDark: 'Mode sombre', themeLight: 'Mode clair', ownerBtn: 'Administration', cartBtn: 'Panier', sosBtn: 'Carte SOS', languageQuickBtn: 'Langue' },
    hero: { kicker: 'Bouclier Intelligent Allergies · v3.0', title: 'Achetez et commandez en toute confiance selon vos allergies', subtitle: 'Analyse instantanée des ingrédients et livraison rapide depuis 24 agences via le 15260.', scanCta: 'Scanner un produit', browseCta: 'Produits sûrs', branchesStat: '24 Agences', productsStat: '140+ Produits certifiés', safetyStat: 'En ligne & Hors ligne' },
    settings: { title: 'Paramètres, Langues & Gouvernance', ownerManageBtn: 'Gestion (Propriétaire)', sosBtn: 'Carte SOS', visualThemeLabel: 'Thème visuel', switchToDark: 'Passer en mode sombre', switchToLight: 'Passer en mode clair', checkUpdatesBtn: 'Vérifier les mises à jour', clearDataBtn: 'Effacer mes données', cancel: 'Annuler' },
    language: { sectionTitle: 'Paramètres de langue & Langues du monde (i18n)', searchPlaceholder: 'Rechercher une langue (ex. Arabe, Français, Anglais)...', regionAll: 'Toutes les langues', currentLanguageLabel: 'Langue active', savedToast: 'Langue changée en' },
    common: { safe: 'Sûr pour vous', warning: 'Alerte croisée', danger: 'Danger allergène', addToCart: 'Ajouter', close: 'Fermer', save: 'Enregistrer', cancel: 'Annuler' },
  },
  es: {
    meta: { appTitle: 'HEALTH MATCH — Guía Segura de Alergias 15260', appSubtitle: 'Escaneo inteligente de ingredientes y entrega segura', slogan: 'Cuidando a tu familia en cada bocado' },
    nav: { home: 'Inicio', scanner: 'Escáner', wellness: 'Bienestar', points: 'Puntos', branches: 'Sucursales', delivery: 'Envío', profile: 'Perfil', settings: 'Ajustes', admin: 'Admin' },
    header: { safetyTitle: 'Escudo Activo', activeMemberPrefix: 'Miembro activo', offlineBadge: 'Modo sin conexión', notificationsBtn: 'Alertas', themeDark: 'Modo oscuro', themeLight: 'Modo claro', ownerBtn: 'Propietario', cartBtn: 'Carrito', sosBtn: 'Tarjeta SOS', languageQuickBtn: 'Idioma' },
    hero: { kicker: 'Escudo Inteligente de Alergias · v3.0', title: 'Compra y pide con total confianza según tu perfil', subtitle: 'Análisis instantáneo de ingredientes y entrega exprés desde 24 sucursales vía 15260.', scanCta: 'Escanear ahora', browseCta: 'Ver productos seguros', branchesStat: '24 Sucursales', productsStat: '140+ Productos', safetyStat: 'Online y Offline' },
    settings: { title: 'Ajustes, Idiomas y Gobernanza', ownerManageBtn: 'Gestión (Propietario)', sosBtn: 'Tarjeta SOS', visualThemeLabel: 'Tema visual', switchToDark: 'Modo oscuro', switchToLight: 'Modo claro', checkUpdatesBtn: 'Buscar actualizaciones', clearDataBtn: 'Borrar mis datos', cancel: 'Cancelar' },
    language: { sectionTitle: 'Idioma e Idiomas del Mundo (i18n)', searchPlaceholder: 'Buscar idioma (ej. Español, Árabe, Inglés)...', regionAll: 'Todos los idiomas', currentLanguageLabel: 'Idioma actual', savedToast: 'Idioma cambiado a' },
    common: { safe: 'Seguro para ti', warning: 'Riesgo cruzado', danger: 'Alerta de alérgeno', addToCart: 'Añadir', close: 'Cerrar', save: 'Guardar', cancel: 'Cancelar' },
  },
  de: {
    meta: { appTitle: 'HEALTH MATCH — Allergie-Schutz & Lieferung 15260', appSubtitle: 'Intelligenter Zutaten-Check & sichere Lieferung', slogan: 'Sicherheit für Ihre Familie bei jedem Produkt' },
    nav: { home: 'Start', scanner: 'Scanner', wellness: 'Gesundheit', points: 'Punkte', branches: 'Filialen', delivery: 'Lieferung', profile: 'Profil', settings: 'Einstellungen', admin: 'Admin' },
    header: { safetyTitle: 'Aktiver Schutz', activeMemberPrefix: 'Aktives Mitglied', offlineBadge: 'Offline-Modus', notificationsBtn: 'Mitteilungen', themeDark: 'Dunkelmodus', themeLight: 'Hellmodus', ownerBtn: 'Inhaber', cartBtn: 'Warenkorb', sosBtn: 'SOS-Karte', languageQuickBtn: 'Sprache' },
    hero: { kicker: 'Intelligenter Allergie-Schutz · v3.0', title: 'Sicher einkaufen passend zu Ihrem Allergieprofil', subtitle: 'Sofortige Inhaltsstoffprüfung und Expresslieferung aus 24 Filialen über 15260.', scanCta: 'Jetzt scannen', browseCta: 'Sichere Produkte', branchesStat: '24 Filialen', productsStat: '140+ Produkte', safetyStat: 'Online & Offline' },
    settings: { title: 'Einstellungen, Sprachen & Struktur', ownerManageBtn: 'App-Verwaltung', sosBtn: 'SOS-Notfallkarte', visualThemeLabel: 'Darstellung', switchToDark: 'Dunkelmodus aktivieren', switchToLight: 'Hellmodus aktivieren', checkUpdatesBtn: 'Updates prüfen', clearDataBtn: 'Daten löschen', cancel: 'Abbrechen' },
    language: { sectionTitle: 'Sprache & Weltsprachen (i18n)', searchPlaceholder: 'Sprache suchen (z. B. Deutsch, Arabisch)...', regionAll: 'Alle Weltsprachen', currentLanguageLabel: 'Aktive Sprache', savedToast: 'Sprache geändert zu' },
    common: { safe: 'Sicher für Sie', warning: 'Kreuzallergie-Hinweis', danger: 'Allergen-Warnung', addToCart: 'In den Warenkorb', close: 'Schließen', save: 'Speichern', cancel: 'Abbrechen' },
  },
  tr: {
    meta: { appTitle: 'HEALTH MATCH — Güvenli Alerji Rehberi 15260', appSubtitle: 'Akıllı içerik tarama ve hızlı teslimat', slogan: 'Aileniz için her üründe güvenli seçim' },
    nav: { home: 'Ana Sayfa', scanner: 'Tarayıcı', wellness: 'Sağlık', points: 'Puanlar', branches: 'Şubeler', delivery: 'Teslimat', profile: 'Profil', settings: 'Ayarlar', admin: 'Yönetim' },
    header: { safetyTitle: 'Aktif Koruma', activeMemberPrefix: 'Aktif Üye', offlineBadge: 'Çevrimdışı Mod', notificationsBtn: 'Bildirimler', themeDark: 'Koyu Mod', themeLight: 'Açık Mod', ownerBtn: 'Yönetici', cartBtn: 'Sepet', sosBtn: 'SOS Kartı', languageQuickBtn: 'Dil' },
    hero: { kicker: 'Akıllı Alerji Kalkanı · v3.0', title: 'Alerji profilinize uygun güvenle alışveriş yapın', subtitle: 'Anlık içerik analizi ve 24 şubeden 15260 üzerinden hızlı teslimat.', scanCta: 'Ürünü Tara', browseCta: 'Güvenli Ürünler', branchesStat: '24 Şube', productsStat: '140+ Onaylı Ürün', safetyStat: 'Çevrimiçi & Çevrimdışı' },
    settings: { title: 'Ayarlar, Dil ve Yönetim Yapısı', ownerManageBtn: 'Uygulama Yönetimi', sosBtn: 'Acil SOS Kartı', visualThemeLabel: 'Görünüm', switchToDark: 'Koyu Moda Geç', switchToLight: 'Açık Moda Geç', checkUpdatesBtn: 'Güncellemeleri Kontrol Et', clearDataBtn: 'Verilerimi Sil', cancel: 'İptal' },
    language: { sectionTitle: 'Dil ve Dünya Dilleri (i18n)', searchPlaceholder: 'Dil ara (örn. Türkçe, Arapça, İngilizce)...', regionAll: 'Tüm Diller', currentLanguageLabel: 'Etkin Dil', savedToast: 'Uygulama dili değiştirildi:' },
    common: { safe: 'Sizin için güvenli', warning: 'Çapraz Alerji Uyarısı', danger: 'Alerjen Tehlikesi', addToCart: 'Sepete Ekle', close: 'Kapat', save: 'Kaydet', cancel: 'İptal' },
  },
  it: {
    nav: { home: 'Home', scanner: 'Scanner', wellness: 'Benessere', points: 'Punti', branches: 'Filiali', delivery: 'Consegna', profile: 'Profilo', settings: 'Impostazioni', admin: 'Admin' },
    header: { languageQuickBtn: 'Lingua', cartBtn: 'Carrello', sosBtn: 'Carta SOS', ownerBtn: 'Proprietario' },
    language: { sectionTitle: 'Lingua e Lingue del Mondo (i18n)', regionAll: 'Tutte le lingue', savedToast: 'Lingua impostata su' },
    common: { safe: 'Sicuro per te', addToCart: 'Aggiungi', close: 'Chiudi', save: 'Salva', cancel: 'Annulla' },
  },
  pt: {
    nav: { home: 'Início', scanner: 'Scanner', wellness: 'Saúde', points: 'Pontos', branches: 'Filiais', delivery: 'Entrega', profile: 'Perfil', settings: 'Ajustes', admin: 'Admin' },
    header: { languageQuickBtn: 'Idioma', cartBtn: 'Carrinho', sosBtn: 'Cartão SOS', ownerBtn: 'Gestão' },
    language: { sectionTitle: 'Idioma e Idiomas do Mundo (i18n)', regionAll: 'Todos os idiomas', savedToast: 'Idioma alterado para' },
    common: { safe: 'Seguro para você', addToCart: 'Adicionar', close: 'Fechar', save: 'Salvar', cancel: 'Cancelar' },
  },
  ru: {
    nav: { home: 'Главная', scanner: 'Сканер', wellness: 'Здоровье', points: 'Баллы', branches: 'Филиалы', delivery: 'Доставка', profile: 'Профиль', settings: 'Настройки', admin: 'Админ' },
    header: { languageQuickBtn: 'Язык', cartBtn: 'Корзина', sosBtn: 'SOS Карта', ownerBtn: 'Владелец' },
    language: { sectionTitle: 'Язык и языки мира (i18n)', regionAll: 'Все языки', savedToast: 'Язык изменен на' },
    common: { safe: 'Безопасно для вас', addToCart: 'В корзину', close: 'Закрыть', save: 'Сохранить', cancel: 'Отмена' },
  },
  zh: {
    nav: { home: '首页', scanner: '智能扫描', wellness: '健康角', points: '积分', branches: '门店', delivery: '配送', profile: '个人档案', settings: '设置', admin: '管理' },
    header: { languageQuickBtn: '语言', cartBtn: '购物车', sosBtn: 'SOS急救卡', ownerBtn: '管理员' },
    language: { sectionTitle: '语言与全球语言切换 (i18n)', regionAll: '所有语言', savedToast: '应用语言已切换为' },
    common: { safe: '适合您的安全产品', addToCart: '加入购物车', close: '关闭', save: '保存', cancel: '取消' },
  },
  ja: {
    nav: { home: 'ホーム', scanner: 'スキャン', wellness: '健康ハブ', points: 'ポイント', branches: '店舗', delivery: '配送', profile: 'プロフィール', settings: '設定', admin: '管理' },
    header: { languageQuickBtn: '言語', cartBtn: 'カート', sosBtn: 'SOSカード', ownerBtn: '管理者' },
    language: { sectionTitle: '言語と世界の言語設定 (i18n)', regionAll: 'すべての言語', savedToast: '言語を変更しました:' },
    common: { safe: '安全です', addToCart: 'カートに追加', close: '閉じる', save: '保存', cancel: 'キャンセル' },
  },
  ko: {
    nav: { home: '홈', scanner: '스마트 스캔', wellness: '건강 허브', points: '포인트', branches: '지점', delivery: '배달', profile: '프로필', settings: '설정', admin: '관리자' },
    header: { languageQuickBtn: '언어', cartBtn: '장바구니', sosBtn: 'SOS 카드', ownerBtn: '관리자' },
    language: { sectionTitle: '언어 및 세계 언어 설정 (i18n)', regionAll: '모든 언어', savedToast: '언어가 변경되었습니다:' },
    common: { safe: '안전함', addToCart: '장바구니 담기', close: '닫기', save: '저장', cancel: '취소' },
  },
  hi: {
    nav: { home: 'होम', scanner: 'स्मार्ट स्कैन', wellness: 'स्वास्थ्य', points: 'अंक', branches: 'शाखाएं', delivery: 'डिलीवरी', profile: 'प्रोफ़ाइल', settings: 'सेटिंग्स', admin: 'एडमिन' },
    header: { languageQuickBtn: 'भाषा', cartBtn: 'कार्ट', sosBtn: 'SOS कार्ड', ownerBtn: 'प्रबंधक' },
    language: { sectionTitle: 'भाषा और विश्व भाषाएं (i18n)', regionAll: 'सभी भाषाएं', savedToast: 'ऐप भाषा बदली गई:' },
    common: { safe: 'आपके लिए सुरक्षित', addToCart: 'कार्ट में जोड़ें', close: 'बंद करें', save: 'सहेजें', cancel: 'रद्द करें' },
  },
  ur: {
    nav: { home: 'مرکز', scanner: 'سمارٹ اسکین', wellness: 'صحت کارنر', points: 'پوائنٹس', branches: 'شاخیں', delivery: 'ڈیلیوری', profile: 'پروفائل', settings: 'ترتیبات', admin: 'انتظامیہ' },
    header: { languageQuickBtn: 'زبان', cartBtn: 'کارٹ', sosBtn: 'ہنگامی کارڈ', ownerBtn: 'مالک پینل' },
    language: { sectionTitle: 'زبان اور عالمی زبانیں (i18n)', regionAll: 'تمام زبانیں', savedToast: 'ایپ کی زبان تبدیل کر دی گئی:' },
    common: { safe: 'آپ کے لیے محفوظ', addToCart: 'کارٹ میں شامل کریں', close: 'بند کریں', save: 'محفوظ کریں', cancel: 'منسوخ' },
  },
  fa: {
    nav: { home: 'خانه', scanner: 'اسکن هوشمند', wellness: 'سلامت', points: 'امتیازها', branches: 'شعبه‌ها', delivery: 'ارسال', profile: 'پروفایل', settings: 'تنظیمات', admin: 'مدیریت' },
    header: { languageQuickBtn: 'زبان', cartBtn: 'سبد خرید', sosBtn: 'کارت اضطراری', ownerBtn: 'پنل مالک' },
    language: { sectionTitle: 'تنظیمات زبان و زبان‌های دنیا (i18n)', regionAll: 'همه زبان‌ها', savedToast: 'زبان برنامه تغییر یافت به' },
    common: { safe: 'ایمن برای شما', addToCart: 'افزودن به سبد', close: 'بستن', save: 'ذخیره', cancel: 'لغو' },
  },
  id: {
    nav: { home: 'Beranda', scanner: 'Pindai', wellness: 'Kesehatan', points: 'Poin', branches: 'Cabang', delivery: 'Pengiriman', profile: 'Profil', settings: 'Pengaturan', admin: 'Admin' },
    header: { languageQuickBtn: 'Bahasa', cartBtn: 'Keranjang', sosBtn: 'Kartu SOS', ownerBtn: 'Pemilik' },
    language: { sectionTitle: 'Bahasa & Bahasa Dunia (i18n)', regionAll: 'Semua Bahasa', savedToast: 'Bahasa aplikasi diubah ke' },
    common: { safe: 'Aman untuk Anda', addToCart: 'Tambah ke Keranjang', close: 'Tutup', save: 'Simpan', cancel: 'Batal' },
  },
};

export function hasNativeTranslationPack(code: string): boolean {
  const base = getLanguageMeta(code).code.split('-')[0].toLowerCase();
  return base === 'ar' || base === 'en' || Boolean(WORLD_NATIVE_PACKS[base]);
}

function mergeDict(base: TranslationDictionary, override?: PartialTranslation): TranslationDictionary {
  if (!override) return base;
  return {
    meta: { ...base.meta, ...override.meta },
    nav: { ...base.nav, ...override.nav },
    header: { ...base.header, ...override.header },
    hero: { ...base.hero, ...override.hero },
    language: { ...base.language, ...override.language },
    settings: { ...base.settings, ...override.settings },
    admin: { ...base.admin, ...override.admin },
    onboarding: { ...base.onboarding, ...override.onboarding },
    maintenance: { ...base.maintenance, ...override.maintenance },
    common: { ...base.common, ...override.common },
    home: { ...base.home, ...override.home },
    scanner: { ...base.scanner, ...override.scanner },
    branches: { ...base.branches, ...override.branches },
    wellness: { ...base.wellness, ...override.wellness },
    loyalty: { ...base.loyalty, ...override.loyalty },
    delivery: { ...base.delivery, ...override.delivery },
    profile: { ...base.profile, ...override.profile },
    cart: { ...base.cart, ...override.cart },
    footer: { ...base.footer, ...override.footer },
  };
}

export function getTranslationForLanguage(code: string): TranslationDictionary {
  const meta = getLanguageMeta(code);
  const exactCode = meta.code;
  const baseCode = meta.code.split('-')[0].toLowerCase();
  if (baseCode === 'ar') return AR_DICT;
  if (baseCode === 'en') return EN_DICT;
  const pack = WORLD_NATIVE_PACKS[exactCode] || WORLD_NATIVE_PACKS[baseCode];
  return mergeDict(EN_DICT, pack);
}

const ALLERGY_LABELS_EN: Record<AllergyKey, string> = {
  lactose: 'Lactose / Dairy',
  gluten: 'Gluten / Wheat',
  nuts: 'Tree Nuts & Peanuts',
  seafood: 'Seafood & Shellfish',
  soy: 'Soy & Soy Lecithin',
  eggs: 'Eggs & Egg Derivatives',
  skin_allergies: 'Skin & Cosmetic Allergies',
};

const ALLERGY_DESCRIPTIONS_EN: Record<AllergyKey, string> = {
  lactose: 'Milk, whey, casein, butter, and dairy cheese derivatives.',
  gluten: 'Wheat, barley, rye, malt, and standard gluten flours.',
  nuts: 'Peanuts, almonds, hazelnuts, cashews, walnuts, and nut oils.',
  seafood: 'Shrimp, crab, fish protein, marine collagen, and shellfish.',
  soy: 'Soybeans, tofu, soy protein isolate, and soy lecithin.',
  eggs: 'Egg albumin, mayonnaise, baked glazes, and egg lecithin.',
  skin_allergies: 'Fragrances, parabens, sulfates (SLS), lanolin, and harsh alcohols.',
};

export function translateAllergyLabel(key: AllergyKey, lang: string, arFallback: string): string {
  if (lang === 'ar') return arFallback;
  return ALLERGY_LABELS_EN[key] || arFallback;
}

export function translateAllergyDesc(key: AllergyKey, lang: string, arFallback: string): string {
  if (lang === 'ar') return arFallback;
  return ALLERGY_DESCRIPTIONS_EN[key] || arFallback;
}

const BRANCH_REGIONS_EN: Record<string, string> = {
  'شرق الإسكندرية': 'East Alexandria',
  'غرب الإسكندرية والساحل': 'West Alexandria & North Coast',
  'الدلتا والقاهرة': 'Delta & Greater Cairo',
};

export function translateBranchRegion(regionAr: string, lang: string): string {
  if (lang === 'ar') return regionAr;
  return BRANCH_REGIONS_EN[regionAr] || regionAr;
}

const ORDER_STAGES_EN = [
  'Order Received',
  'Allergy Check & Prep',
  'Out for Delivery',
  'Delivered',
];

export function translateOrderStage(index: number, lang: string, arLabel: string): string {
  if (lang === 'ar') return arLabel;
  return ORDER_STAGES_EN[index] || arLabel;
}

export function translateGender(gender: string, lang: string): string {
  if (lang === 'ar') return gender;
  if (gender === 'أنثى') return 'Female';
  if (gender === 'ذكر') return 'Male';
  if (gender === 'أفضل عدم التحديد') return 'Prefer not to say';
  return gender;
}

export function translateRelation(relation: string, lang: string): string {
  if (lang === 'ar') return relation;
  const map: Record<string, string> = {
    'العضو الرئيسي': 'Primary Member',
    'الابن': 'Son',
    'الابنة': 'Daughter',
    'الزوج': 'Spouse',
    'الزوجة': 'Spouse',
    'الأم': 'Mother',
    'الأب': 'Father',
    'أخرى': 'Family Member',
  };
  return map[relation] || relation;
}

export function translateLoyaltyReward(
  reward: LoyaltyReward,
  lang: string
): { title: string; description: string } {
  if (lang === 'ar') {
    return { title: reward.title, description: reward.description };
  }
  const map: Record<string, { title: string; description: string }> = {
    'rew-delivery': {
      title: 'Free Express Delivery via 15260',
      description:
        'Waives delivery fees from any of our 24 verified branches across Alexandria, North Coast, Delta & Cairo.',
    },
    'rew-pantry': {
      title: 'Allergy-Safe Groceries Reward',
      description:
        'Instant reward for Schär, Alpro, Abu Auf, and Imtenan allergy-safe pantry products.',
    },
    'rew-skin': {
      title: 'Sensitive Skin Care Voucher',
      description:
        'Applies to La Roche-Posay and Bioderma fragrance-free dermatological essentials.',
    },
  };
  return map[reward.id] || { title: reward.title, description: reward.description };
}

