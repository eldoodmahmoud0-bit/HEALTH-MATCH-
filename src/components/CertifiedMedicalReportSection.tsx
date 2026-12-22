import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  CERTIFIED_MEDICAL_REPORT_META,
  CERTIFIED_MEDICAL_REPORT_PDF_URL,
  SAMPLE_PRODUCT_MATCH_ROWS,
  STANDARD_ALLERGEN_CATEGORIES,
} from '../data/certifiedMedicalReport';
import { useI18n } from '../i18n/I18nContext';

export function CertifiedMedicalReportSection() {
  const { lang, dir, isRtl } = useI18n();
  const isAr = lang === 'ar';

  const borderStartClass = isRtl ? 'border-r-4 pr-3' : 'border-l-4 pl-3';

  return (
    <section
      dir={dir}
      aria-label={
        isAr
          ? CERTIFIED_MEDICAL_REPORT_META.titleAr
          : CERTIFIED_MEDICAL_REPORT_META.titleEn
      }
      className="rounded-3xl border border-sky-200/80 dark:border-slate-700/70 bg-white dark:bg-[#0f172a] p-5 sm:p-7 space-y-6 hm-shadow-card"
    >
      {/* Header & Official PDF Link */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-sky-100 dark:border-slate-700/70 pb-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-lg bg-[#0f2f4f] px-3 py-1 text-xs font-extrabold text-white shadow-xs">
            <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              {isAr
                ? CERTIFIED_MEDICAL_REPORT_META.kickerAr
                : CERTIFIED_MEDICAL_REPORT_META.kickerEn}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0f2f4f] dark:text-sky-50">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.titleAr
              : CERTIFIED_MEDICAL_REPORT_META.titleEn}
          </h2>
        </div>

        <a
          href={CERTIFIED_MEDICAL_REPORT_PDF_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95 transition-opacity shrink-0 self-start lg:self-auto min-h-[42px]"
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.downloadPdfAr
              : CERTIFIED_MEDICAL_REPORT_META.downloadPdfEn}
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      </div>

      {/* Document Metadata Table Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 rounded-2xl border border-sky-200/90 dark:border-slate-700 overflow-hidden text-xs sm:text-sm">
        <div className="flex items-start gap-2 border-b md:border-e border-sky-100 dark:border-slate-700 bg-[#f0fdfa] dark:bg-[#15223e] p-3.5">
          <span className="font-extrabold text-[#0f2f4f] dark:text-slate-300 shrink-0">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.projectLabelAr
              : CERTIFIED_MEDICAL_REPORT_META.projectLabelEn}
          </span>
          <span className="text-slate-700 dark:text-sky-50 font-semibold">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.projectValueAr
              : CERTIFIED_MEDICAL_REPORT_META.projectValueEn}
          </span>
        </div>

        <div className="flex items-start gap-2 border-b border-sky-100 dark:border-slate-700 bg-[#f0fdfa] dark:bg-[#15223e] p-3.5">
          <span className="font-extrabold text-[#0f2f4f] dark:text-slate-300 shrink-0">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.dateLabelAr
              : CERTIFIED_MEDICAL_REPORT_META.dateLabelEn}
          </span>
          <span className="text-slate-700 dark:text-sky-50 font-semibold">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.dateValueAr
              : CERTIFIED_MEDICAL_REPORT_META.dateValueEn}
          </span>
        </div>

        <div className="flex items-start gap-2 border-b md:border-b-0 md:border-e border-sky-100 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-3.5">
          <span className="font-extrabold text-[#0f2f4f] dark:text-slate-300 shrink-0">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.natureLabelAr
              : CERTIFIED_MEDICAL_REPORT_META.natureLabelEn}
          </span>
          <span className="text-slate-700 dark:text-slate-100 font-semibold">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.natureValueAr
              : CERTIFIED_MEDICAL_REPORT_META.natureValueEn}
          </span>
        </div>

        <div className="flex items-start gap-2 bg-white dark:bg-[#0f172a] p-3.5">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#0f2f4f] dark:text-slate-300 shrink-0">
            <Stethoscope className="w-3.5 h-3.5 text-[#0891b2]" />
            <span>
              {isAr
                ? CERTIFIED_MEDICAL_REPORT_META.refLabelAr
                : CERTIFIED_MEDICAL_REPORT_META.refLabelEn}
            </span>
          </span>
          <span className="text-slate-700 dark:text-slate-100 font-bold">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.refValueAr
              : CERTIFIED_MEDICAL_REPORT_META.refValueEn}
          </span>
        </div>
      </div>

      {/* Section 1: Sample Products & Allergen Matching Table */}
      <div className="space-y-3.5">
        <div className={`border-[#0f2f4f] dark:border-sky-400 ${borderStartClass}`}>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.section1TitleAr
              : CERTIFIED_MEDICAL_REPORT_META.section1TitleEn}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
          {isAr
            ? CERTIFIED_MEDICAL_REPORT_META.section1IntroAr
            : CERTIFIED_MEDICAL_REPORT_META.section1IntroEn}
        </p>

        <div className="overflow-x-auto rounded-2xl border border-sky-200/90 dark:border-slate-700">
          <table className="w-full min-w-[760px] text-start border-collapse text-xs">
            <thead>
              <tr className="bg-[#0f2f4f] text-white">
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'اسم المنتج / الفئة' : 'Product Name / Category'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'المكونات الأساسية المؤثرة' : 'Key Active Ingredients'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'مسببات الحساسية المرصودة' : 'Detected Allergens'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'حالة الأمان' : 'Safety Status'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'البديل الآمن المقترح داخل التطبيق' : 'Suggested App Safe Alternative'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-teal-100 dark:divide-teal-800/70">
              {SAMPLE_PRODUCT_MATCH_ROWS.map((row, idx) => {
                const isSafe = row.safetyLevel === 'safe';
                return (
                  <tr
                    key={row.id}
                    className={
                      idx % 2 === 0
                        ? 'bg-white dark:bg-[#0f172a]'
                        : 'bg-[#f5fdfc] dark:bg-[#15223e]'
                    }
                  >
                    <td className="p-3 font-extrabold text-[#0f2f4f] dark:text-sky-50">
                      {isAr ? row.productAr : row.productEn}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300/90 leading-relaxed">
                      {isAr ? row.ingredientsAr : row.ingredientsEn}
                    </td>
                    <td className="p-3 font-bold text-slate-800 dark:text-slate-100">
                      {isAr ? row.allergensAr : row.allergensEn}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                          isSafe
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#10b981] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700'
                        }`}
                      >
                        {isSafe ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isAr ? row.safetyStatusAr : row.safetyStatusEn}</span>
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-[#10b981] dark:text-emerald-300 leading-relaxed">
                      {isAr ? row.safeAlternativeAr : row.safeAlternativeEn}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Standard Classification of Certified Allergens */}
      <div className="space-y-3.5">
        <div className={`border-[#10b981] ${borderStartClass}`}>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.section2TitleAr
              : CERTIFIED_MEDICAL_REPORT_META.section2TitleEn}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
          {isAr
            ? CERTIFIED_MEDICAL_REPORT_META.section2IntroAr
            : CERTIFIED_MEDICAL_REPORT_META.section2IntroEn}
        </p>

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {STANDARD_ALLERGEN_CATEGORIES.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-2.5 rounded-xl border border-sky-100 dark:border-slate-700/70 bg-[#FCFDFD] dark:bg-[#15223e] px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-100"
            >
              <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">
                {isAr ? item.textAr : item.textEn}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Section 3: Technical & Medical Notes */}
      <div className="space-y-3.5">
        <div className={`border-[#0891b2] ${borderStartClass}`}>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50">
            {isAr
              ? CERTIFIED_MEDICAL_REPORT_META.section3TitleAr
              : CERTIFIED_MEDICAL_REPORT_META.section3TitleEn}
          </h3>
        </div>

        <div className="rounded-2xl border border-sky-200/90 dark:border-slate-700 bg-[#F4F7FA] dark:bg-[#15223e] p-4 sm:p-5 space-y-3 text-xs sm:text-sm leading-relaxed">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#0891b2] shrink-0 mt-1" />
            <p className="text-slate-700 dark:text-slate-100">
              <strong className="text-[#0f2f4f] dark:text-sky-50">
                {isAr
                  ? CERTIFIED_MEDICAL_REPORT_META.crossContaminationTitleAr
                  : CERTIFIED_MEDICAL_REPORT_META.crossContaminationTitleEn}
              </strong>{' '}
              {isAr
                ? CERTIFIED_MEDICAL_REPORT_META.crossContaminationBodyAr
                : CERTIFIED_MEDICAL_REPORT_META.crossContaminationBodyEn}
            </p>
          </div>

          <div className="flex items-start gap-2.5 border-t border-sky-200/60 dark:border-slate-600/60 pt-3">
            <ClipboardCheck className="w-4 h-4 text-[#0f2f4f] dark:text-sky-300 shrink-0 mt-1" />
            <p className="text-slate-700 dark:text-slate-100">
              <strong className="text-[#0f2f4f] dark:text-sky-50">
                {isAr
                  ? CERTIFIED_MEDICAL_REPORT_META.disclaimerTitleAr
                  : CERTIFIED_MEDICAL_REPORT_META.disclaimerTitleEn}
              </strong>{' '}
              {isAr
                ? CERTIFIED_MEDICAL_REPORT_META.disclaimerBodyAr
                : CERTIFIED_MEDICAL_REPORT_META.disclaimerBodyEn}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
