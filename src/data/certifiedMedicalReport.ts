export interface SampleProductMatchRow {
  id: string;
  productAr: string;
  productEn: string;
  ingredientsAr: string;
  ingredientsEn: string;
  allergensAr: string;
  allergensEn: string;
  safetyStatusAr: string;
  safetyStatusEn: string;
  safetyLevel: 'danger' | 'safe';
  safeAlternativeAr: string;
  safeAlternativeEn: string;
}

export interface StandardAllergenItem {
  id: string;
  textAr: string;
  textEn: string;
}

export const CERTIFIED_MEDICAL_REPORT_PDF_URL =
  '/assets/aistudio/_____________________________________________________8ae3741b.pdf';

export const CERTIFIED_MEDICAL_REPORT_META = {
  kickerAr: 'منظومة HEALTH MATCH — التوثيق الأكاديمي والفني ( مستشفي الفا )',
  kickerEn: 'HEALTH MATCH System — Academic & Technical Documentation (Alpha Hospital)',
  titleAr: 'تقرير فحص ومطابقة المنتجات الغذائية لمسببات الحساسية',
  titleEn: 'Food Products Inspection & Allergen Matching Report',
  projectLabelAr: 'المشروع:',
  projectLabelEn: 'Project:',
  projectValueAr: 'منظومة HEALTH MATCH لفحص المنتجات ومسببات الحساسية الغذائية',
  projectValueEn: 'HEALTH MATCH System for Food Product & Allergen Screening',
  dateLabelAr: 'التاريخ:',
  dateLabelEn: 'Date:',
  dateValueAr: '9 ديسمبر 2026',
  dateValueEn: 'December 9, 2026',
  natureLabelAr: 'طبيعة المستند:',
  natureLabelEn: 'Document Nature:',
  natureValueAr: 'نموذج توضيحي إرشادي للعرض الأكاديمي (رسمي)',
  natureValueEn: 'Illustrative Guidance Model for Academic Presentation (Official)',
  refLabelAr: 'المرجع المقترح:',
  refLabelEn: 'Recommended Reference:',
  refValueAr: 'قسم التغذية العلاجية والحساسية ( د/ احمد عرابي )',
  refValueEn: 'Clinical Nutrition & Allergy Dept. (Dr. Ahmed Araby)',
  section1TitleAr: '1. جدول عينات المنتجات الغذائية ومطابقتها مع مسببات الحساسية',
  section1TitleEn: '1. Food Product Samples & Allergen Matching Table',
  section1IntroAr:
    'يوضح الجدول التالي نتائج محاكاة فحص عينة من المنتجات الغذائية المتداولة ومطابقة مكوناتها مع ملفات الحساسية، مع تحديد حالة الأمان والبديل الآمن المقترح داخل التطبيق:',
  section1IntroEn:
    'The following table shows simulated screening results for common food products matched against user allergy profiles, including safety status and suggested safe alternatives inside the app:',
  section2TitleAr: '2. التصنيف القياسي لمسببات الحساسية المعتمدة في فحص المنتجات',
  section2TitleEn: '2. Standard Classification of Certified Allergens in Product Screening',
  section2IntroAr:
    'يعتمد محرك المطابقة في التطبيق على رصد المسببات الغذائية الأساسية الشائعة في ملصقات المنتجات وفق القائمة القياسية التالية:',
  section2IntroEn:
    'The matching engine in the app detects major common food allergens on product labels according to the following standard list:',
  section3TitleAr: '3. ملاحظات فنية وطبية على نتائج الفحص',
  section3TitleEn: '3. Technical & Medical Notes on Screening Results',
  crossContaminationTitleAr: 'التلوث الخلطي (Cross-Contamination):',
  crossContaminationTitleEn: 'Cross-Contamination:',
  crossContaminationBodyAr:
    'بعض المنتجات لا تحتوي على مسبب الحساسية كمكون مباشر لكن يُكتب على عبوتها «قد يحتوي على آثار من المكسرات أو الحليب»، ويتم إدراجها ضمن فئة التنبيه الاحترازي لحماية الحالات شديدة الحساسية.',
  crossContaminationBodyEn:
    'Some products do not contain an allergen as a direct ingredient, yet carry "May contain traces of nuts or milk" on the label. These are flagged under precautionary warnings to protect severe allergy cases.',
  disclaimerTitleAr: 'إخلاء مسؤولية وتوضيح:',
  disclaimerTitleEn: 'Disclaimer & Clarification:',
  disclaimerBodyAr:
    'هذا النموذج مُعد لأغراض التوثيق الأكاديمي والعرض التقديمي لمشروع التخرج فقط، ولا يُعد تقريراً طبياً رسمياً صادراً عن جهة علاجية، ولا يُغني عن مراجعة الملصق الفعلي للمنتج أو استشارة الطبيب المختص.',
  disclaimerBodyEn:
    'This document is prepared for academic documentation and graduation project presentation purposes only. It is not an official medical report issued by a healthcare facility and does not replace checking actual product labels or consulting a specialist physician.',
  downloadPdfAr: 'عرض / تحميل التقرير الرسمي PDF',
  downloadPdfEn: 'View / Download Official Report PDF',
};

export const SAMPLE_PRODUCT_MATCH_ROWS: SampleProductMatchRow[] = [
  {
    id: 'row-choco-biscuit',
    productAr: 'بسكويت محشو بالشوكولاتة والبندق',
    productEn: 'Chocolate & Hazelnut Filled Biscuits',
    ingredientsAr: 'دقيق قمح، حليب مجفف، بندق، ليسيثين الصويا',
    ingredientsEn: 'Wheat flour, powdered milk, hazelnut, soy lecithin',
    allergensAr: 'الجلوتين، الألبان، المكسرات، الصويا',
    allergensEn: 'Gluten, Dairy, Tree Nuts, Soy',
    safetyStatusAr: 'غير آمن (تحذير مرتفع)',
    safetyStatusEn: 'Unsafe (High Alert)',
    safetyLevel: 'danger',
    safeAlternativeAr: 'بسكويت شوفان خالٍ من الجلوتين والمكسرات',
    safeAlternativeEn: 'Gluten-free & nut-free oat biscuits',
  },
  {
    id: 'row-peanut-butter',
    productAr: 'زبدة فول سوداني كريمي',
    productEn: 'Creamy Peanut Butter',
    ingredientsAr: 'فول سوداني محمص، زيوت نباتية',
    ingredientsEn: 'Roasted peanuts, vegetable oils',
    allergensAr: 'الفول السوداني',
    allergensEn: 'Peanuts',
    safetyStatusAr: 'غير آمن لمرضى حساسية الفول السوداني',
    safetyStatusEn: 'Unsafe for Peanut Allergy',
    safetyLevel: 'danger',
    safeAlternativeAr: 'زبدة بذور دوار الشمس أو الطحينة الطبيعية',
    safeAlternativeEn: 'Sunflower seed butter or natural tahini',
  },
  {
    id: 'row-white-cheese',
    productAr: 'جبن أبيض طبيعي مبستر',
    productEn: 'Natural Pasteurized White Cheese',
    ingredientsAr: 'حليب بقري مبستر، منفحة، ملح',
    ingredientsEn: 'Pasteurized cow milk, rennet, salt',
    allergensAr: 'بروتين الحليب / اللاكتوز',
    allergensEn: 'Milk Protein / Lactose',
    safetyStatusAr: 'غير آمن لمرضى حساسية الألبان',
    safetyStatusEn: 'Unsafe for Dairy Allergy',
    safetyLevel: 'danger',
    safeAlternativeAr: 'جبن نباتي خالٍ من الألبان (مبني على جوز الهند)',
    safeAlternativeEn: 'Dairy-free plant-based cheese (coconut-based)',
  },
  {
    id: 'row-wheat-pasta',
    productAr: 'مكرونة قمح تقليدية',
    productEn: 'Traditional Wheat Pasta',
    ingredientsAr: 'سميد القمح القاسي',
    ingredientsEn: 'Durum wheat semolina',
    allergensAr: 'الجلوتين (القمح)',
    allergensEn: 'Gluten (Wheat)',
    safetyStatusAr: 'غير آمن لمرضى السيلياك وحساسية القمح',
    safetyStatusEn: 'Unsafe for Celiac & Wheat Allergy',
    safetyLevel: 'danger',
    safeAlternativeAr: 'مكرونة مصنوعة من دقيق الذرة أو الأرز البني',
    safeAlternativeEn: 'Corn flour or brown rice pasta',
  },
  {
    id: 'row-halawa',
    productAr: 'حلاوة طحينية سادة',
    productEn: 'Plain Sesame Halawa',
    ingredientsAr: 'سمسم مطحون (طحينة)، سكر',
    ingredientsEn: 'Ground sesame (tahini), sugar',
    allergensAr: 'السمسم',
    allergensEn: 'Sesame',
    safetyStatusAr: 'غير آمن لمرضى حساسية السمسم',
    safetyStatusEn: 'Unsafe for Sesame Allergy',
    safetyLevel: 'danger',
    safeAlternativeAr: 'مربى فواكه طبيعية 100% خالية من المكسرات والسمسم',
    safeAlternativeEn: '100% natural fruit jam free from nuts and sesame',
  },
  {
    id: 'row-whole-oats',
    productAr: 'شوفان كامل الحبة (معتمد)',
    productEn: 'Whole Grain Oats (Certified)',
    ingredientsAr: 'حبوب شوفان نقية خالية من التلوث الخلطي',
    ingredientsEn: 'Pure oat grains free from cross-contamination',
    allergensAr: 'لا يوجد (خالٍ من مسببات الحساسية الشائعة)',
    allergensEn: 'None (Free from common allergens)',
    safetyStatusAr: 'آمن (بعد مطابقة الملف الشخصي)',
    safetyStatusEn: 'Safe (After profile matching)',
    safetyLevel: 'safe',
    safeAlternativeAr: 'منتج أساسي موصى به',
    safeAlternativeEn: 'Recommended core product',
  },
];

export const STANDARD_ALLERGEN_CATEGORIES: StandardAllergenItem[] = [
  {
    id: 'alg-gluten',
    textAr: 'الحبوب المحتوية على الجلوتين: القمح، الشعير، الجاودار.',
    textEn: 'Gluten-containing cereals: Wheat, barley, rye.',
  },
  {
    id: 'alg-dairy',
    textAr: 'الحليب ومشتقاته: بروتينات الحليب واللاكتوز.',
    textEn: 'Milk and derivatives: Milk proteins and lactose.',
  },
  {
    id: 'alg-nuts',
    textAr: 'المكسرات والفول السوداني: البندق، اللوز، الفستق، الجوز، والفول السوداني.',
    textEn: 'Tree nuts and peanuts: Hazelnuts, almonds, pistachios, walnuts, and peanuts.',
  },
  {
    id: 'alg-egg',
    textAr: 'البيض ومنتجاته.',
    textEn: 'Eggs and egg products.',
  },
  {
    id: 'alg-soy',
    textAr: 'فول الصويا ومشتقاته: مثل ليسيثين الصويا وبروتين الصويا.',
    textEn: 'Soybeans and derivatives: Such as soy lecithin and soy protein.',
  },
  {
    id: 'alg-sesame',
    textAr: 'السمسم وبذوره: بما في ذلك الطحينة ومشتقات السمسم.',
    textEn: 'Sesame and seeds: Including tahini and sesame derivatives.',
  },
  {
    id: 'alg-seafood',
    textAr: 'الأسماك والقشريات البحرية.',
    textEn: 'Fish and shellfish.',
  },
];
