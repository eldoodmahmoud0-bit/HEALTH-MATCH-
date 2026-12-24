export interface ManagementMember {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  roleBadge: string;
  responsibilities: string;
  tier: 'executive' | 'lead';
}

export interface GovernanceKeyValue {
  label: string;
  value: string;
  mono?: boolean;
}

export interface CompetitiveAdvantageItem {
  id: string;
  title: string;
  description: string;
}

export interface ApprovedAllergyGuideRow {
  number: number;
  category: string;
  targetAudience: string;
  sampleProducts: string;
}

export const OFFICIAL_GOVERNANCE_PDF_URL =
  '/assets/aistudio/HEALTH_MATCH_-_Comprehensive_Project_Technical___Business_Document_ba9ff843.pdf';

export const PROJECT_GOVERNANCE_META = {
  appName: 'HEALTH MATCH',
  subtitle: 'الملف الشامل وتوثيق النظام المنظومي لسلامة الحساسية',
  groupBadge: 'Group13 — 2027',
  officialNotice:
    'تنبيه رسمي: تم مراجعة واختبار هذا التطبيق والتحقق من دقته الطبية من قبل استشاريين ومراجع دولية لضمان سلامة المستخدمين وحمايتهم.',
  visionTitle: '1. نبذة عن المشروع والرؤية الأساسية',
  visionBody:
    'تطبيق HEALTH MATCH هو منصة ذكية مخصصة لمساعدة الأفراد الذين يعانون من مختلف أنواع الحساسية الغذائية والجلدية على اختيار المنتجات الآمنة بنسبة 100%. يقدم التطبيق حلاً شاملاً يربط بين تقنيات الفحص المباشر عبر الباركود والذكاء الاصطناعي وبين خدمات التوصيل الميداني عبر الفروع الجغرافية والخط الساخن الموحد.',
  footerCopyrightTitle: 'حقوق الطبع والتأليف المسجلة',
  footerCopyrightBody:
    'جميع الحقوق محفوظة لصالح SMARTSK W.W.W / MAHMOUD © 2027 Group13. تم إعداد وتوثيق هذه المخرجات لاستخدامها كوثيقة رسمية ومشروع تخرج متكامل.',
  documentRefLabel: 'HEALTH MATCH — المستند التنفيذي والتكتيكي',
};

export const BASIC_DOC_SPECS: GovernanceKeyValue[] = [
  { label: 'الإصدار', value: '2027.3.0', mono: true },
  { label: 'الشركات المالكة', value: 'SMARTSK W.W.W / MAHMOUD', mono: true },
  { label: 'الهوية البصرية', value: 'البرتقالي الملكي (#0891b2) والأبيض النقي' },
  { label: 'التأثيرات', value: 'اهتزاز تفاعلي وصوت ناعم (soft_click)' },
];

export const TECH_ENVIRONMENT_SPECS: GovernanceKeyValue[] = [
  { label: 'النواة', value: 'HTML5 / JSON System Core', mono: true },
  { label: 'تتبع الأكواد', value: 'WakaTime Configuration Integration', mono: true },
  { label: 'الأنظمة المدعومة', value: 'يدعم iOS والأندرويد من 15 إلى 27' },
  { label: 'الخط الساخن الموحد', value: '15260', mono: true },
  { label: 'عدد الفروع', value: '24 فرعاً مفاداً بالـ GPS' },
];

export const MANAGEMENT_FLOW_MEMBERS: ManagementMember[] = [
  {
    id: 'mgr-mahmoud',
    name: 'محمود محمد',
    email: 'mahmoud@healthmatch.eg',
    roleTitle: 'المدير التنفيذي (Executive Director)',
    roleBadge: 'المدير التنفيذي',
    responsibilities: 'الإشراف العام، اتخاذ القرارات التنفيذية وتوجيه فريق العمل.',
    tier: 'executive',
  },
  {
    id: 'mgr-shereen',
    name: 'شيرين عمران',
    email: 'shereen@healthmatch.eg',
    roleTitle: 'المطور الرئيسي (Developer)',
    roleBadge: 'تطوير الواجهات',
    responsibilities: 'تطوير الواجهات وتكامل ملفات HTML و JSON.',
    tier: 'lead',
  },
  {
    id: 'mgr-seif',
    name: 'سيف محمد',
    email: 'seif@healthmatch.eg',
    roleTitle: 'مسؤول التحديثات والترخيص',
    roleBadge: 'الترخيص والتحديث',
    responsibilities: 'إدارة منظومة الترخيص (Licensing System) والمحرك التنفيذي.',
    tier: 'lead',
  },
  {
    id: 'mgr-mohamed',
    name: 'محمد مسعد',
    email: 'mohamed@healthmatch.eg',
    roleTitle: 'مطور الأنيميشن وتجربة المستخدم',
    roleBadge: 'تجربة المستخدم',
    responsibilities: 'تصميم المؤثرات التفاعلية وتجربة المستخدم السلسة.',
    tier: 'lead',
  },
  {
    id: 'mgr-mona',
    name: 'منى خالد',
    email: 'mona@healthmatch.eg',
    roleTitle: 'مدير قواعد البيانات (Database)',
    roleBadge: 'البيانات والرعاة',
    responsibilities: 'إدارة بيانات المنتجات وقوائم الحساسيات والشركات الرعاة.',
    tier: 'lead',
  },
];

export const COMPETITIVE_ADVANTAGES: CompetitiveAdvantageItem[] = [
  {
    id: 'adv-local',
    title: 'التوطين وقواعد البيانات المحلية',
    description:
      'فحص الدقيق للمنتجات المحلية والإقليمية التي تفشل التطبيقات العالمية في التعرف عليها.',
  },
  {
    id: 'adv-branches',
    title: 'الخدمات الميدانية والتوصيل',
    description:
      'ربط مباشر بشبكة فروع حقيقية (فليمينج، استانلي، العجمي، إلخ) عبر الخط الساخن 15260.',
  },
  {
    id: 'adv-filter',
    title: 'نظام الفلترة الصارم (Strict Filtering)',
    description: 'إخفاء المنتجات الضارة تماماً لمنع الخطأ البشري في التسوق.',
  },
  {
    id: 'adv-skin',
    title: 'الشمولية الجلدية',
    description: 'توفير قسم مستقل لحساسية مستحضرات التجميل والعناية بالبشرة.',
  },
  {
    id: 'adv-dual',
    title: 'المحرك المزدوج (OCR + Barcode)',
    description:
      'قراءة المنتجات وتفنيد قائمة المكونات عبر Google ML Kit إذا لم يتوفر الباركود.',
  },
  {
    id: 'adv-sos',
    title: 'ميزات الطوارئ (SOS & Medical Passport)',
    description: 'كارت طوارئ ذكي وكود QR موجه للمطاعم باللغتين.',
  },
];

export const APPROVED_ALLERGY_GUIDE: ApprovedAllergyGuideRow[] = [
  {
    number: 1,
    category: 'خالي من الجلوتين',
    targetAudience: 'مرضى السيلياك وحساسية القمح',
    sampleProducts: 'دقيق الأرز البني، معكرونة الذرة، خبز الكينوا، شوفان GF، بسكويت الشوفان.',
  },
  {
    number: 2,
    category: 'خالي من اللاكتوز',
    targetAudience: 'حساسية سكر الحليب ومشتقاته',
    sampleProducts: 'حليب اللوز، حليب الشوفان الباريستا، جبنة شيدر Violife، زبادي جوز الهند.',
  },
  {
    number: 3,
    category: 'خالي من المكسرات',
    targetAudience: 'حساسية المكسرات والفول السوداني',
    sampleProducts: 'زبدة دوار الشمس، طحينة سمسم، بروتين بار الشيا، كوكيز بدون خطوط مكسرات.',
  },
  {
    number: 4,
    category: 'خالي من الأسماك',
    targetAudience: 'حساسية الأسماك والقشريات',
    sampleProducts: 'برجر دجاج نباتي، أوميجا 3 طحالب، تونة نباتية Unfish، صلصة سيزر بدون أنشوجة.',
  },
  {
    number: 5,
    category: 'خالي من البيض',
    targetAudience: 'حساسية البيض ومكونات الألبومين',
    sampleProducts: 'مايونيز Vegenaise، بديل البيض التابويكا، كيك فانيليا نباتي، بسكويت شاي سادة.',
  },
  {
    number: 6,
    category: 'خالي من الصويا',
    targetAudience: 'حساسية فول الصويا وزيوتها',
    sampleProducts: 'صلصة أمينو جوز الهند، زيت عباد الشمس الصافي، توفو الحمص، بروتين البازلاء.',
  },
  {
    number: 7,
    category: 'حساسية التجميل',
    targetAudience: 'البشرة الحساسة (بدون عطور / بارابين)',
    sampleProducts: 'غسول مهدئ، واقي شمس معدني، شامبو أطفال بدون سلفات، كريم Cica.',
  },
];
