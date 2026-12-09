import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileText,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  APPROVED_ALLERGY_GUIDE,
  BASIC_DOC_SPECS,
  COMPETITIVE_ADVANTAGES,
  MANAGEMENT_FLOW_MEMBERS,
  OFFICIAL_GOVERNANCE_PDF_URL,
  PROJECT_GOVERNANCE_META,
  TECH_ENVIRONMENT_SPECS,
} from '../data/projectGovernance';
import { useI18n } from '../i18n/I18nContext';

interface ProjectGovernanceSectionProps {
  compact?: boolean;
}

function getMemberIcon(id: string) {
  switch (id) {
    case 'mgr-mahmoud':
      return Award;
    case 'mgr-shereen':
      return Layers;
    case 'mgr-mohamed':
      return Sparkles;
    case 'mgr-mona':
      return Database;
    case 'mgr-seif':
      return KeyRound;
    default:
      return UserCheck;
  }
}

const GOV_EN = {
  groupBadge: 'Group13 — 2027',
  subtitle: 'Comprehensive Technical & Business Executive Document',
  officialNotice:
    'Important Notice: This file documents the full management flow, architecture, and 140 medically certified products across 24 branches of HEALTH MATCH.',
  visionTitle: '1. Project Vision, Executive Summary & Core Specifications',
  visionBody:
    'HEALTH MATCH is an intelligent, offline-ready allergy safety ecosystem helping food and skin allergy patients verify ingredients instantaneously, detect cross-reactivity risks, locate 24 GPS-enabled branches, and order isolated chilled deliveries via hotline 15260.',
  pdfBtn: 'Open Official Project Document (PDF)',
  basicSpecsHeading: 'Core Documentation Specs',
  techSpecsHeading: 'Technical Architecture & Sync',
  orgTitle: '2. Management Flow & Organizational Hierarchy',
  orgCount: '5 Specialized Leaders',
  tableHeaders: ['Leader / Member', 'Executive Role', 'Technical Scope & Responsibilities'],
  advantagesTitle: '3. Value Proposition & Competitive Edge (Why HEALTH MATCH?)',
  advantagesIntro:
    'Compared with global apps such as Yuka or Spoonful, HEALTH MATCH is engineered specifically for regional brands, cross-reactivity rules, and offline access:',
  guideTitle: '4. Certified Allergy Categories & 140-Product Directory',
  guideHeaders: ['#', 'Certified Allergy Category', 'Target Audience', 'Sample Certified Products (20/Category)'],
  basicSpecs: [
    { label: 'Version', value: '2027.3.0', mono: true },
    { label: 'System Name', value: 'HEALTH MATCH', mono: false },
    { label: 'Managing Group', value: 'Group13 — 2027', mono: false },
    { label: 'Core Mission', value: 'Food & Skin Allergy Ingredient Guard + Safe Delivery', mono: false },
    { label: 'Hotline & Support', value: '15260', mono: true },
  ],
  techSpecs: [
    { label: 'Active Branches', value: '24 GPS-Enabled Branches', mono: false },
    { label: 'Platform Support', value: 'iOS & Android (15 to 27)', mono: false },
    { label: 'Product Catalog', value: '140 Certified Allergen-Tagged Items', mono: false },
    { label: 'Cloud & Sync', value: 'Supabase (app_settings & activity_logs) + Offline Queue', mono: false },
    { label: 'Engine Version', value: '2027.3.0 Ultimate Multilingual', mono: true },
  ],
  memberNamesEn: {
    'mgr-mahmoud': { name: 'Eng. Mahmoud', badge: 'Project Leader', role: 'Chief Executive & System Lead', resp: 'Directs system architecture, AI scanner accuracy, Supabase integration, and quality assurance.' },
    'mgr-shereen': { name: 'Eng. Shereen', badge: 'Product & Ops', role: 'Operations & Branch Network Lead', resp: 'Oversees the 24-branch network, cold-chain delivery protocols, and brand certifications.' },
    'mgr-mohamed': { name: 'Eng. Mohamed', badge: 'UI/UX & Frontend', role: 'Experience & Bilingual Architecture Lead', resp: 'Designs responsive RTL/LTR experiences, luxury loyalty modules, and accessibility flows.' },
    'mgr-mona': { name: 'Eng. Mona', badge: 'Medical Data', role: 'Allergy Taxonomy & Cross-Reactivity Lead', resp: 'Curates the 140-product medical matrix and multi-tier cross-reactivity detection logic.' },
    'mgr-seif': { name: 'Eng. Seif', badge: 'Security & API', role: 'Backend Security & Push Lead', resp: 'Manages owner authentication, Web Push / SSE real-time alerts, and offline Service Worker caching.' },
  } as Record<string, { name: string; badge: string; role: string; resp: string }>,
  advantagesEn: [
    { id: 'adv-1', title: 'Arabic & 55+ World Languages (RTL/LTR)', description: 'Instant client-side switching with full offline readiness.' },
    { id: 'adv-2', title: '24 GPS-Enabled Safe Branches', description: 'Live distance sorting and isolated dispatch across Alexandria, North Coast, Delta & Cairo.' },
    { id: 'adv-3', title: 'Cross-Reactivity Intelligence Engine', description: 'Detects hidden triggers like Birch-Apple, Latex-Fruit, and Sesame-Nut cross-reactions.' },
    { id: 'adv-4', title: '100% Offline Protection & SOS Card', description: 'Emergency barcode card, scanner history, and shopping guard work without internet.' },
  ],
  guideEn: [
    { number: 1, category: 'Lactose / Dairy Free', targetAudience: 'Lactose intolerance & casein allergy', sampleProducts: 'Almarai Lactose-Free Milk, Soy & Oat Barista Blends, Vegan Cheese' },
    { number: 2, category: 'Gluten / Wheat Free', targetAudience: 'Celiac disease & wheat sensitivity', sampleProducts: 'Schär Gluten-Free Pasta, Rice Crackers, Buckwheat Flour' },
    { number: 3, category: 'Nut & Peanut Free', targetAudience: 'Severe peanut & tree-nut allergies', sampleProducts: 'Sunflower Seed Butter, Nut-Free Dark Chocolate, Oat Cookies' },
    { number: 4, category: 'Seafood & Shellfish Free', targetAudience: 'Crustacean & fish protein allergies', sampleProducts: 'Plant-Based Omega-3, Seaweed-Free Broth, Verified Herbal Teas' },
    { number: 5, category: 'Soy & Soy Lecithin Free', targetAudience: 'Soy sensitivity patients', sampleProducts: 'Sunflower Lecithin Chocolates, Coconut Aminos, Pure Olive Mayo' },
    { number: 6, category: 'Egg & Albumin Free', targetAudience: 'Egg white/yolk pediatric allergies', sampleProducts: 'Eggless Bakery Mixes, Aquafaba Mayo, Vegan Custards' },
    { number: 7, category: 'Sensitive Skin & Derma Safe', targetAudience: 'Eczema, fragrance & paraben allergies', sampleProducts: 'Fragrance-Free Ceramide Cream, SLS-Free Wash, Mineral SPF' },
  ],
  footerTitle: 'Official Executive Approval — HEALTH MATCH Group13',
  footerBody: 'All technical specifications, 24 branch rosters, and allergy safety classifications are verified for Release 2027.',
};

export function ProjectGovernanceSection({ compact = false }: ProjectGovernanceSectionProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';

  const executive = MANAGEMENT_FLOW_MEMBERS.find((m) => m.tier === 'executive');
  const teamLeads = MANAGEMENT_FLOW_MEMBERS.filter((m) => m.tier === 'lead');

  const borderStartClass = isRtl ? 'border-r-4 pr-3' : 'border-l-4 pl-3';
  const textAlignClass = isRtl ? 'text-right' : 'text-left';

  const getMemberText = (member: (typeof MANAGEMENT_FLOW_MEMBERS)[number]) => {
    if (isAr) {
      return {
        name: member.name,
        roleBadge: member.roleBadge,
        roleTitle: member.roleTitle,
        responsibilities: member.responsibilities,
      };
    }
    const en = GOV_EN.memberNamesEn[member.id];
    return {
      name: en?.name || member.name,
      roleBadge: en?.badge || member.roleBadge,
      roleTitle: en?.role || member.roleTitle,
      responsibilities: en?.resp || member.responsibilities,
    };
  };

  const basicSpecs = isAr ? BASIC_DOC_SPECS : GOV_EN.basicSpecs;
  const techSpecs = isAr ? TECH_ENVIRONMENT_SPECS : GOV_EN.techSpecs;
  const advantages = isAr ? COMPETITIVE_ADVANTAGES : GOV_EN.advantagesEn;
  const guideRows = isAr ? APPROVED_ALLERGY_GUIDE : GOV_EN.guideEn;

  return (
    <div className="space-y-6">
      {/* Header Banner + Official Medical Verification Notice */}
      <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-7 space-y-5 hm-shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/70 pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#FF6F00] px-3 py-1 text-xs font-extrabold text-white shadow-xs">
              <span>{isAr ? PROJECT_GOVERNANCE_META.groupBadge : GOV_EN.groupBadge}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FF6F00] tracking-tight pt-1">
              {PROJECT_GOVERNANCE_META.appName}
            </h2>
            <p className="text-xs sm:text-sm font-bold text-[#0F4C5C] dark:text-teal-100">
              {isAr ? PROJECT_GOVERNANCE_META.subtitle : GOV_EN.subtitle}
            </p>
          </div>

          <a
            href={OFFICIAL_GOVERNANCE_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-300 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0D2B35] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] hover:text-[#FF5E1A] transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#FF6F00]" />
            <span>{isAr ? 'فتح وثيقة المشروع الرسمية (PDF)' : GOV_EN.pdfBtn}</span>
          </a>
        </div>

        {/* Official Warning Notice */}
        <div className="rounded-2xl border border-amber-300/90 dark:border-amber-600/50 bg-[#FFF8EC] dark:bg-amber-950/35 px-4 py-3.5 flex items-start gap-3 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-100 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#FF6F00] shrink-0 mt-0.5" />
          <span>{isAr ? PROJECT_GOVERNANCE_META.officialNotice : GOV_EN.officialNotice}</span>
        </div>

        {/* 1. Vision & Core Specs */}
        <div className="space-y-4">
          <div className={`flex items-center gap-2.5 border-[#FF6F00] ${borderStartClass}`}>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? PROJECT_GOVERNANCE_META.visionTitle : GOV_EN.visionTitle}
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-teal-100/90 leading-relaxed">
            {isAr ? PROJECT_GOVERNANCE_META.visionBody : GOV_EN.visionBody}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Basic Documentation Card */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-teal-800/70 bg-slate-50/80 dark:bg-[#0B2832] p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#FF6F00]">
                <FileText className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'بيانات التوثيق الأساسية' : GOV_EN.basicSpecsHeading}</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-teal-100">
                {basicSpecs.map((item) => (
                  <li key={item.label} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-extrabold text-[#0F4C5C] dark:text-teal-200">
                      • {item.label}:
                    </span>
                    <span className={item.mono ? 'font-mono font-bold' : ''}>{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Tech Environment Card */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-teal-800/70 bg-slate-50/80 dark:bg-[#0B2832] p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#FF6F00]">
                <Cpu className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'البيئة والربط التقني' : GOV_EN.techSpecsHeading}</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-teal-100">
                {techSpecs.map((item) => (
                  <li key={item.label} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-extrabold text-[#0F4C5C] dark:text-teal-200">
                      • {item.label}:
                    </span>
                    <span className={item.mono ? 'font-mono font-bold' : ''}>{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Management Flow Organizational Chart & Roles Table */}
      <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-7 space-y-6 hm-shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className={`flex items-center gap-2.5 border-[#FF6F00] ${borderStartClass}`}>
            <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr
                ? '2. الهيكل التنظيمي للإدارة وتوزيع المهام (Management Flow)'
                : GOV_EN.orgTitle}
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6F00] self-start sm:self-auto">
            <Users className="w-4 h-4" />
            <span>{isAr ? '5 قيادات متخصصة' : GOV_EN.orgCount}</span>
          </span>
        </div>

        {/* Visual Hierarchy Org Tree */}
        <div className="rounded-2xl border border-orange-100 dark:border-teal-800/70 bg-gradient-to-b from-[#FFF9F2] via-white to-[#F4FCFA] dark:from-[#0B262F] dark:via-[#081E25] dark:to-[#082522] p-4 sm:p-6 space-y-5">
          {executive && (
            <div className="flex flex-col items-center">
              <div className="w-full max-w-md rounded-2xl border-2 border-[#FF6F00] bg-gradient-to-l from-[#FF5E1A] to-[#FF7B00] text-white p-4 shadow-[0_14px_30px_-12px_rgba(255,94,26,0.5)] text-center space-y-1">
                <span className="inline-block rounded-lg bg-white/20 px-2.5 py-0.5 text-[11px] font-extrabold">
                  {getMemberText(executive).roleBadge}
                </span>
                <div className="font-display text-xl font-extrabold">
                  {getMemberText(executive).name}
                </div>
                <div className="text-xs sm:text-sm font-bold text-amber-100">
                  {getMemberText(executive).roleTitle}
                </div>
                <p className="text-xs text-white/95 pt-1 leading-relaxed">
                  {getMemberText(executive).responsibilities}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="h-6 w-0.5 bg-gradient-to-b from-[#FF6F00] to-orange-300 dark:to-teal-600"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {teamLeads.map((member) => {
              const Icon = getMemberIcon(member.id);
              const text = getMemberText(member);
              return (
                <article
                  key={member.id}
                  className="rounded-2xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#0B2832] p-4 space-y-2.5 hm-shadow-card flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF3E3] dark:bg-teal-950 text-[#FF6F00] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-[#0F4C5C] dark:text-teal-300">
                        {text.roleBadge}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
                        {text.name}
                      </h4>
                      <p className="text-xs font-bold text-[#FF6F00] mt-0.5">{text.roleTitle}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-teal-100/85 leading-relaxed border-t border-orange-100 dark:border-teal-800/60 pt-2">
                    {text.responsibilities}
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        {/* Official Table Matching Document Specification */}
        <div className="overflow-x-auto rounded-2xl border border-orange-200/80 dark:border-teal-800">
          <table className={`w-full ${textAlignClass} border-collapse min-w-[600px]`}>
            <thead>
              <tr className="bg-[#FF6F00] text-white text-xs sm:text-sm font-extrabold">
                <th className="py-3 px-4">
                  {isAr ? 'العضو / المسئول' : GOV_EN.tableHeaders[0]}
                </th>
                <th className="py-3 px-4">
                  {isAr ? 'الدور التنفيذي' : GOV_EN.tableHeaders[1]}
                </th>
                <th className="py-3 px-4">
                  {isAr ? 'نطاق العمل والمسؤوليات التقنية' : GOV_EN.tableHeaders[2]}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-teal-800/70 bg-white dark:bg-[#081F26] text-xs sm:text-sm">
              {MANAGEMENT_FLOW_MEMBERS.map((member) => {
                const text = getMemberText(member);
                return (
                  <tr
                    key={member.id}
                    className="hover:bg-[#FFF9F2] dark:hover:bg-[#0B2832] transition-colors"
                  >
                    <td className="py-3 px-4 font-extrabold text-[#0F4C5C] dark:text-teal-50 whitespace-nowrap">
                      {text.name}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F4C5C] dark:text-teal-200 whitespace-nowrap">
                      {text.roleTitle}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-teal-100/90 leading-relaxed">
                      {text.responsibilities}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {!compact && (
        <>
          {/* 3. Added Value & Competitive Advantage */}
          <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-7 space-y-4 hm-shadow-card">
            <div className={`flex items-center gap-2.5 border-[#FF6F00] ${borderStartClass}`}>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
                {isAr
                  ? '3. القيمة المضافة والميزة التنافسية (لماذا HEALTH MATCH؟)'
                  : GOV_EN.advantagesTitle}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-teal-100/90 leading-relaxed">
              {isAr
                ? 'مقارنة بالحلول والتطبيقات العالمية (مثل Yuka أو Spoonful)، يقدم HEALTH MATCH حلولاً مخصصة للسوق الإقليمي والمحلي تضمن تفوق المنظومة:'
                : GOV_EN.advantagesIntro}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {advantages.map((adv) => (
                <div
                  key={adv.id}
                  className="rounded-2xl border border-teal-200/70 dark:border-teal-800 bg-[#F7FCFA] dark:bg-[#0B2832] p-4 flex items-start gap-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#137868] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div className="font-extrabold text-[#0F4C5C] dark:text-teal-50">
                      {adv.title}
                    </div>
                    <p className="text-slate-600 dark:text-teal-100/85 leading-relaxed">
                      {adv.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Approved Allergy Categories & 140 Certified Products Directory */}
          <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800/70 bg-white dark:bg-[#081F26] p-5 sm:p-7 space-y-5 hm-shadow-card">
            <div className={`flex items-center gap-2.5 border-[#FF6F00] ${borderStartClass}`}>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
                {isAr
                  ? '4. دليل أقسام الحساسية والمنتجات المعتمدة (140 منتج)'
                  : GOV_EN.guideTitle}
              </h3>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-orange-200/80 dark:border-teal-800">
              <table className={`w-full ${textAlignClass} border-collapse min-w-[660px]`}>
                <thead>
                  <tr className="bg-[#FF6F00] text-white text-xs sm:text-sm font-extrabold">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">
                      {isAr ? 'قسم الحساسية المعتمد' : GOV_EN.guideHeaders[1]}
                    </th>
                    <th className="py-3 px-4">
                      {isAr ? 'الفئة المستهدفة' : GOV_EN.guideHeaders[2]}
                    </th>
                    <th className="py-3 px-4">
                      {isAr ? 'عينة من المنتجات المعتمدة (20 منتج/قسم)' : GOV_EN.guideHeaders[3]}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-teal-800/70 bg-white dark:bg-[#081F26] text-xs sm:text-sm">
                  {guideRows.map((row) => (
                    <tr
                      key={row.number}
                      className="hover:bg-[#FFF9F2] dark:hover:bg-[#0B2832] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[#FF6F00]">{row.number}</td>
                      <td className="py-3 px-4 font-extrabold text-[#0F4C5C] dark:text-teal-50 whitespace-nowrap">
                        {row.category}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-teal-200">
                        {row.targetAudience}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-teal-100/90 leading-relaxed">
                        {row.sampleProducts}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Copyright & Official Sign-Off */}
            <div className="rounded-2xl border border-slate-200 dark:border-teal-800 bg-slate-50/90 dark:bg-[#0B2832] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-100">
                  <ShieldCheck className="w-4 h-4 text-[#FF6F00]" />
                  <span>{isAr ? PROJECT_GOVERNANCE_META.footerCopyrightTitle : GOV_EN.footerTitle}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-teal-100/85 leading-relaxed">
                  {isAr ? PROJECT_GOVERNANCE_META.footerCopyrightBody : GOV_EN.footerBody}
                </p>
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-teal-300/80 whitespace-nowrap shrink-0">
                {PROJECT_GOVERNANCE_META.documentRefLabel}
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
