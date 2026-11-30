import { formatAllergyLabel } from '../data/catalog';
import type {
  DeliveryOrder,
  OwnerOverviewData,
  ProductErrorReport,
  RegisteredUserRecord,
  SeasonalBannerSlide,
} from '../types/healthMatch';

const ORDER_STAGE_LABELS = [
  'استلام الطلب',
  'تجهيز وفحص الحساسية',
  'خرج مع المندوب',
  'تم التسليم',
];

/**
 * Neutralizes CSV / Excel formula injection by prefixing leading formula characters.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = Array.isArray(value)
    ? value.map((item) => String(item ?? '')).join(' · ')
    : String(value);
  const cleaned = raw.replace(/\r?\n/g, ' ').trim();
  if (/^[=+\-@\t\r]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatArabicDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-EG', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const encodeCsvField = (cell: unknown) => {
    const safe = sanitizeSpreadsheetCell(cell);
    if (/[",\n\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };
  const headerLine = headers.map(encodeCsvField).join(',');
  const dataLines = rows.map((row) => row.map(encodeCsvField).join(','));
  // UTF-8 BOM ensures Microsoft Excel & Google Sheets open Arabic text without mojibake
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

function triggerBlobDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportSingleCsvSheet(filename: string, headers: string[], rows: unknown[][]) {
  const csv = buildCsvContent(headers, rows);
  triggerBlobDownload(filename, csv, 'text/csv;charset=utf-8;');
}

interface WorksheetSpec {
  name: string;
  headers: string[];
  rows: unknown[][];
}

function buildSpreadsheetMlWorksheet(sheet: WorksheetSpec): string {
  // Excel worksheet tab names must be <= 31 chars and cannot contain []:*?/\
  const safeSheetName = escapeXml(sheet.name.replace(/[\[\]:*?\/\\]/g, '').slice(0, 31) || 'ورقة');

  const headerCells = sheet.headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(
          sanitizeSpreadsheetCell(h)
        )}</Data></Cell>`
    )
    .join('');

  const bodyRows = sheet.rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<Cell ss:StyleID="BodyNum"><Data ss:Type="Number">${cell}</Data></Cell>`;
          }
          return `<Cell ss:StyleID="Body"><Data ss:Type="String">${escapeXml(
            sanitizeSpreadsheetCell(cell)
          )}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  return `<Worksheet ss:Name="${safeSheetName}">
  <Table>
    <Row ss:Height="26">${headerCells}</Row>
    ${bodyRows}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
    <DisplayRightToLeft/>
    <FreezePanes/>
    <FrozenNoSplit/>
    <SplitHorizontal>1</SplitHorizontal>
    <TopRowBottomPane>1</TopRowBottomPane>
  </WorksheetOptions>
</Worksheet>`;
}

export function buildRegistrationsTable(registrations: RegisteredUserRecord[]) {
  const headers = [
    'رقم الملف',
    'الاسم الكامل',
    'رقم الموبايل',
    'العمر',
    'النوع',
    'الصفة العائلية',
    'المحافظة',
    'الفرع المفضل',
    'الحساسيات المختارة',
    'كود الولاء',
    'كود الطوارئ',
    'رصيد النقاط',
    'ملاحظة الطوارئ',
    'تاريخ التسجيل',
    'آخر تحديث',
  ];
  const rows = registrations.map((u) => [
    u.id,
    u.name,
    u.phone || 'غير مسجل',
    u.age,
    u.gender,
    u.relation,
    u.governorate || 'الإسكندرية',
    u.preferredBranch || 'غير محدد',
    u.allergies.length > 0 ? u.allergies.map(formatAllergyLabel).join(' · ') : 'لا توجد حساسية محددة',
    u.loyaltyId || '—',
    u.medicalId || '—',
    Number(u.points || 0),
    u.emergencyNote || '—',
    formatArabicDate(u.registeredAt),
    formatArabicDate(u.updatedAt),
  ]);
  return { headers, rows };
}

export function buildOrdersTable(orders: DeliveryOrder[]) {
  const headers = [
    'رقم الطلب',
    'اسم العميل',
    'الموبايل',
    'الفرع',
    'طريقة الاستلام',
    'المنطقة',
    'العنوان',
    'تفاصيل المنتجات',
    'عدد القطع',
    'المجموع الفرعي ج.م',
    'رسوم التوصيل ج.م',
    'الخصم ج.م',
    'الإجمالي ج.م',
    'حالة الطلب',
    'تاريخ الطلب',
  ];
  const rows = orders.map((o) => [
    o.id,
    o.customerName,
    o.customerPhone,
    o.branchName,
    o.fulfillmentType === 'pickup' ? 'استلام من الفرع' : 'توصيل دليفري',
    o.area,
    o.address,
    o.itemsSummary.join(' | '),
    Number(o.itemsCount || 0),
    Number(o.subtotalEgp || 0),
    Number(o.deliveryFeeEgp || 0),
    Number(o.discountEgp || 0),
    Number(o.totalEgp || 0),
    ORDER_STAGE_LABELS[o.stageIndex] || ORDER_STAGE_LABELS[0],
    formatArabicDate(o.createdAt),
  ]);
  return { headers, rows };
}

export function buildPromotionsTable(promotions: SeasonalBannerSlide[]) {
  const headers = [
    'المعرف',
    'الشركة المعلنة',
    'الوسم / الفئة',
    'العنوان الرئيسي',
    'التفاصيل',
    'كود العرض',
    'نسبة الخصم %',
    'آمن لحساسيات',
    'الحالة',
    'تاريخ الإنشاء',
  ];
  const rows = promotions.map((p) => [
    p.id,
    p.sponsorLabel,
    p.seasonLabel,
    p.headline,
    p.subtext,
    p.promoCode,
    Number(p.discountPercent || 0),
    p.safeForAllergies.map(formatAllergyLabel).join(' · '),
    p.active === false ? 'متوقف' : 'نشط بالرئيسية',
    formatArabicDate(p.createdAt),
  ]);
  return { headers, rows };
}

export function buildReportsTable(reports: ProductErrorReport[]) {
  const headers = ['رقم البلاغ', 'اسم المنتج', 'الباركود', 'سبب البلاغ', 'تفاصيل إضافية', 'تاريخ البلاغ'];
  const rows = reports.map((r) => [
    r.id,
    r.itemName,
    r.barcode || '—',
    r.reason,
    r.details || '—',
    formatArabicDate(r.createdAt),
  ]);
  return { headers, rows };
}

export function exportOwnerMultiSheetExcel(overview: OwnerOverviewData) {
  const dateStamp = new Date().toISOString().slice(0, 10);

  const summarySheet: WorksheetSpec = {
    name: 'الملخص الشامل',
    headers: ['البند', 'القيمة'],
    rows: [
      ['اسم المنصة', 'HEALTH MATCH — التسوق الآمن لمرضى الحساسية'],
      ['تاريخ استخراج الشيت', formatArabicDate(new Date().toISOString())],
      ['إجمالي المسجلين بالتطبيق', overview.summary.totalRegistrations],
      ['إجمالي نقاط الصحة المسجلة للأعضاء', overview.summary.totalPointsIssued],
      ['إجمالي طلبات الدليفري والاستلام', overview.summary.totalOrders],
      ['إجمالي مبيعات الطلبات (ج.م)', overview.summary.totalRevenueEgp],
      ['العروض والإعلانات النشطة', overview.summary.activePromotions],
      ['إجمالي الإعلانات المسجلة', overview.summary.totalPromotions],
      ['عدد بلاغات المنتجات الواردة', overview.summary.totalReports],
      ['المشتركون في إشعارات الدفع', overview.subscriberCount],
    ],
  };

  const regTable = buildRegistrationsTable(overview.registrations);
  const ordTable = buildOrdersTable(overview.orders);
  const promoTable = buildPromotionsTable(overview.promotions);
  const repTable = buildReportsTable(overview.reports);

  const worksheets = [
    summarySheet,
    { name: 'المسجلين بالتطبيق', ...regTable },
    { name: 'طلبات الدليفري', ...ordTable },
    { name: 'إعلانات الشركات', ...promoTable },
    { name: 'بلاغات المنتجات', ...repTable },
  ]
    .map(buildSpreadsheetMlWorksheet)
    .join('\n');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF" ss:Size="11"/>
   <Interior ss:Color="#0F4C5C" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Body">
   <Font ss:Color="#17252A" ss:Size="10"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:WrapText="1"/>
  </Style>
  <Style ss:ID="BodyNum">
   <Font ss:Color="#0F4C5C" ss:Bold="1" ss:Size="10"/>
   <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
  </Style>
 </Styles>
 ${worksheets}
</Workbook>`;

  triggerBlobDownload(
    `health-match-owner-sheet-${dateStamp}.xls`,
    workbookXml,
    'application/vnd.ms-excel;charset=utf-8;'
  );
}
