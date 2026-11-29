import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isDev = process.argv.includes('--dev');

app.use(express.json({ limit: '10mb' }));

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown): { status: number; error: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      error: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      error: 'AI analysis quota reached. Please try again shortly or upgrade your key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    error: message || 'Unable to complete AI analysis right now.',
  };
}

app.get('/api/config', (_req, res) => {
  const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  res.json({ mapsApiKey });
});

// ---- Admin Auth & Company Promotions Store ----
const DATA_DIR = path.resolve(__dirname, '.data');
const PROMOTIONS_FILE = path.resolve(DATA_DIR, 'promotions.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const VALID_ALLERGY_KEYS = new Set([
  'lactose',
  'gluten',
  'nuts',
  'seafood',
  'soy',
  'eggs',
  'skin_allergies',
]);

const VALID_TARGET_TABS = new Set(['home', 'scanner', 'branches', 'wellness']);

interface StoredPromotion {
  id: string;
  sponsorLabel: string;
  seasonLabel: string;
  headline: string;
  subtext: string;
  promoCode: string;
  ctaLabel: string;
  brandId: string;
  targetTab: 'home' | 'scanner' | 'branches' | 'wellness';
  safeForAllergies: string[];
  image: string;
  alt: string;
  active: boolean;
  createdAt: string;
}

const DEFAULT_PROMOTIONS: StoredPromotion[] = [
  {
    id: 'ad-alpro-schar',
    sponsorLabel: 'شريك معتمد · ألبرو وشار (Alpro & Dr. Schär)',
    seasonLabel: 'عروض موسم الخريف والشتاء · خصم 20%',
    headline: 'منتجات ألبرو النباتية وخبز شار الخالي من الجلوتين بخصم 20% في الإسكندرية.',
    subtext:
      'استمتع بمشروبات الشوفان الخالية من اللاكتوز ومخبوزات شار الأوروبية المعتمدة لمرضى السيلياك مع توصيل مباشر خلال 30 دقيقة عبر 15260.',
    promoCode: 'SCHAR20',
    ctaLabel: 'تسوق منتجات العرض',
    brandId: 'schar',
    targetTab: 'home',
    safeForAllergies: ['gluten', 'lactose', 'eggs', 'soy'],
    image: '/src/assets/images/banner_safe_pantry_1795973251599.jpg',
    alt: 'مشروبات نباتية خالية من اللاكتوز وخبز خالٍ من الجلوتين',
    active: true,
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'ad-imtenan-abuauf',
    sponsorLabel: 'تعاون محلي معتمد · امتنان وأبو عوف (Imtenan & Abu Auf)',
    seasonLabel: 'باقة المناعة والعودة للمدارس · خصم 15%',
    headline: 'باقة الفطور الصحي الخالي من المكسرات والجلوتين تصلك طازجة لباب البيت.',
    subtext:
      'كينوا عضوية معتمدة وزبدة بذور عباد الشمس الآمنة تماماً للمدارس تصلك طازجة من فروعنا السبعة في الإسكندرية والساحل الشمالي.',
    promoCode: 'AUF15',
    ctaLabel: 'استعراض منتجات أبو عوف',
    brandId: 'abuauf',
    targetTab: 'home',
    safeForAllergies: ['nuts', 'gluten', 'lactose', 'soy', 'eggs'],
    image: '/src/assets/images/banner_wellness_delivery_1795973251952.jpg',
    alt: 'صندوق توصيل منتجات امتنان وأبو عوف العضوية الخالية من مسببات الحساسية',
    active: true,
    createdAt: '2026-11-01T09:00:00.000Z',
  },
  {
    id: 'ad-laroche-bioderma',
    sponsorLabel: 'عناية جلدية طبية · لاروش بوزيه وبيوديرما (La Roche-Posay & Bioderma)',
    seasonLabel: 'حماية البشرة في الشتاء · خصم 25%',
    headline: 'عناية طبية خالية من العطور والبارابين للبشرة التحسسية والإكزيما.',
    subtext:
      'روتين ترميم الحاجز الجلدي المختبر طبياً للبشرة الجافة والحساسة، متوفر الآن بخصم موسمي مع فحص فوري للمكونات بالكاميرا.',
    promoCode: 'DERM25',
    ctaLabel: 'تسوق عناية البشرة',
    brandId: 'laroche',
    targetTab: 'home',
    safeForAllergies: ['skin_allergies', 'nuts', 'gluten', 'soy'],
    image: '/src/assets/images/category_skin_hypoallergenic_1795973253272.jpg',
    alt: 'مستحضرات طبية خالية من العطور للبشرة الحساسة',
    active: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'ad-alpro-barista-branches',
    sponsorLabel: 'عروض القهوة الصباحية · Alpro Barista',
    seasonLabel: 'مشروبات الشوفان الموسمية · توصيل مجاني فوق 500 ج.م',
    headline: 'حليب ألبرو الشوفان الباريستا متوفر طازجاً في فروع الإسكندرية والساحل.',
    subtext:
      'اطلبه الآن من أقرب فرع في فلمنج أو ستانلي أو الإبراهيمية أو الساحل الشمالي مع ضمان الخلو التام من اللاكتوز والصويا.',
    promoCode: 'ALPRO15',
    ctaLabel: 'استكشف أقرب فرع',
    brandId: 'alpro',
    targetTab: 'branches',
    safeForAllergies: ['lactose', 'soy', 'nuts', 'eggs', 'gluten'],
    image: '/src/assets/images/category_dairy_gluten_free_1795973252665.jpg',
    alt: 'حليب شوفان ألبرو باريستا خالي من اللاكتوز',
    active: true,
    createdAt: '2026-11-01T07:00:00.000Z',
  },
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readPromotionsStore(): StoredPromotion[] {
  ensureDataDir();
  if (!PROMOTIONS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid promotions store path');
  }
  if (!fs.existsSync(PROMOTIONS_FILE)) {
    fs.writeFileSync(PROMOTIONS_FILE, JSON.stringify(DEFAULT_PROMOTIONS, null, 2), 'utf-8');
    return DEFAULT_PROMOTIONS;
  }
  try {
    const raw = fs.readFileSync(PROMOTIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPromotion[]) : DEFAULT_PROMOTIONS;
  } catch {
    return DEFAULT_PROMOTIONS;
  }
}

function writePromotionsStore(promotions: StoredPromotion[]) {
  ensureDataDir();
  if (!PROMOTIONS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid promotions store path');
  }
  fs.writeFileSync(PROMOTIONS_FILE, JSON.stringify(promotions, null, 2), 'utf-8');
}

function sanitizeImageUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function signAdminToken(): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function hasClaimedAuthFile(): boolean {
  return ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(ADMIN_AUTH_FILE);
}

function verifyPasscodeAgainstServer(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!hasClaimedAuthFile()) return false;
  try {
    const stored = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8')) as {
      salt?: string;
      hash?: string;
    };
    if (!stored.salt || !stored.hash) return false;
    const derived = crypto.scryptSync(passcode, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!verifyAdminToken(req.headers.authorization)) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول كمدير أولاً لتنفيذ هذا الإجراء.' });
    return;
  }
  next();
}

app.get('/api/admin/status', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const claimed = hasClaimedAuthFile();
  res.json({
    configured: envConfigured || claimed,
    envConfigured,
    authenticated: verifyAdminToken(req.headers.authorization),
  });
});

app.post('/api/admin/claim', (req, res) => {
  if (process.env.ADMIN_PASSCODE?.trim() || hasClaimedAuthFile()) {
    res.status(409).json({ error: 'تم إعداد رمز مرور الإدارة مسبقاً.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 6 || passcode.length > 100) {
    res.status(400).json({ error: 'يجب أن يتكون رمز مرور الإدارة من 6 أحرف على الأقل.' });
    return;
  }
  ensureDataDir();
  if (!ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
    res.status(500).json({ error: 'Invalid credential store path.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  try {
    fs.writeFileSync(
      ADMIN_AUTH_FILE,
      JSON.stringify({ salt, hash, claimedAt: new Date().toISOString() }, null, 2),
      { encoding: 'utf-8', flag: 'wx' }
    );
  } catch {
    res.status(409).json({ error: 'تم إعداد رمز مرور الإدارة مسبقاً.' });
    return;
  }
  res.status(201).json({ token: signAdminToken() });
});

app.post('/api/admin/login', (req, res) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode || !verifyPasscodeAgainstServer(passcode)) {
    res.status(401).json({ error: 'رمز مرور الإدارة غير صحيح.' });
    return;
  }
  res.json({ token: signAdminToken() });
});

app.get('/api/promotions', (req, res) => {
  const includeInactive = req.query.all === '1' && verifyAdminToken(req.headers.authorization);
  const allPromotions = readPromotionsStore();
  const visible = includeInactive
    ? allPromotions
    : allPromotions.filter((p) => p.active !== false);
  res.json({ promotions: visible });
});

app.post('/api/promotions', requireAdmin, (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const sponsorLabel = typeof body.sponsorLabel === 'string' ? body.sponsorLabel.trim().slice(0, 120) : '';
  const seasonLabel = typeof body.seasonLabel === 'string' ? body.seasonLabel.trim().slice(0, 100) : '';
  const headline = typeof body.headline === 'string' ? body.headline.trim().slice(0, 180) : '';
  const subtext = typeof body.subtext === 'string' ? body.subtext.trim().slice(0, 360) : '';
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase().slice(0, 32) : '';
  const ctaLabel = typeof body.ctaLabel === 'string' ? body.ctaLabel.trim().slice(0, 60) : 'تسوق العرض الآن';
  const brandId = typeof body.brandId === 'string' ? body.brandId.trim().slice(0, 48) : 'all';
  const targetTabRaw = typeof body.targetTab === 'string' ? body.targetTab : 'home';
  const targetTab = (VALID_TARGET_TABS.has(targetTabRaw) ? targetTabRaw : 'home') as StoredPromotion['targetTab'];
  const image = sanitizeImageUrl(body.image) || '/src/assets/images/banner_safe_pantry_1795973251599.jpg';
  const alt = typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim().slice(0, 140) : headline;
  const safeForAllergies = Array.isArray(body.safeForAllergies)
    ? body.safeForAllergies.filter((k): k is string => typeof k === 'string' && VALID_ALLERGY_KEYS.has(k))
    : [];

  if (!sponsorLabel || !headline || !subtext || !promoCode) {
    res.status(400).json({ error: 'يرجى إدخال اسم الشركة، عنوان العرض، التفاصيل، وكود الخصم.' });
    return;
  }

  const created: StoredPromotion = {
    id: `promo-${crypto.randomUUID().slice(0, 8)}`,
    sponsorLabel,
    seasonLabel: seasonLabel || 'عرض ترويجي حصري',
    headline,
    subtext,
    promoCode,
    ctaLabel: ctaLabel || 'تسوق العرض الآن',
    brandId: brandId || 'all',
    targetTab,
    safeForAllergies,
    image,
    alt,
    active: body.active !== false,
    createdAt: new Date().toISOString(),
  };

  const current = readPromotionsStore();
  const updated = [created, ...current];
  writePromotionsStore(updated);
  res.status(201).json({ promotion: created });
});

app.patch('/api/promotions/:id', requireAdmin, (req, res) => {
  const id = req.params.id?.trim();
  const current = readPromotionsStore();
  const index = current.findIndex((p) => p.id === id);
  if (index === -1) {
    res.status(404).json({ error: 'العرض غير موجود.' });
    return;
  }
  const existing = current[index];
  const body = (req.body || {}) as Record<string, unknown>;
  const updatedItem: StoredPromotion = {
    ...existing,
    active: typeof body.active === 'boolean' ? body.active : existing.active,
    headline: typeof body.headline === 'string' && body.headline.trim() ? body.headline.trim().slice(0, 180) : existing.headline,
    seasonLabel: typeof body.seasonLabel === 'string' && body.seasonLabel.trim() ? body.seasonLabel.trim().slice(0, 100) : existing.seasonLabel,
    promoCode: typeof body.promoCode === 'string' && body.promoCode.trim() ? body.promoCode.trim().toUpperCase().slice(0, 32) : existing.promoCode,
  };
  current[index] = updatedItem;
  writePromotionsStore(current);
  res.json({ promotion: updatedItem });
});

app.delete('/api/promotions/:id', requireAdmin, (req, res) => {
  const id = req.params.id?.trim();
  const current = readPromotionsStore();
  const next = current.filter((p) => p.id !== id);
  if (next.length === current.length) {
    res.status(404).json({ error: 'العرض غير موجود.' });
    return;
  }
  writePromotionsStore(next);
  res.json({ ok: true });
});

interface ScanRequestBody {
  mode?: 'ocr' | 'barcode' | 'text';
  imageBase64?: string;
  mimeType?: string;
  ingredientsText?: string;
  barcode?: string;
  productHint?: {
    name?: string;
    brand?: string;
    ingredients?: string[];
  };
  profile?: {
    name?: string;
    age?: string;
    gender?: string;
    allergies?: string[];
  };
}

app.post('/api/scan', async (req, res) => {
  const ai = createGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body || {}) as ScanRequestBody;
  const userAllergies = Array.isArray(body.profile?.allergies) ? body.profile!.allergies : [];
  const profileName = body.profile?.name?.trim() || 'Guest';

  if (!body.imageBase64 && !body.ingredientsText && !body.barcode && !body.productHint) {
    res.status(400).json({ error: 'Provide an ingredient photo, barcode, or ingredient list to scan.' });
    return;
  }

  try {
    const promptText = `أنت محلل المكونات والحساسية المعتمد في تطبيق HEALTH MATCH.
قم بتحليل صورة ملصق المكونات أو الباركود أو قائمة المكونات للمستخدم "${profileName}" (العمر: ${body.profile?.age || 'غير محدد'}، النوع: ${body.profile?.gender || 'غير محدد'}).
الحساسيات المختارة في ملف المستخدم: ${userAllergies.length > 0 ? userAllergies.join(', ') : 'غير محددة (وضح مسببات الحساسية الشائعة ومهيجات البشرة)'}.

تعريفات مسببات الحساسية:
- lactose: الحليب، مصل اللبن (Whey)، الكازين، الزبدة، القشدة، اللاكتوز، السمن، الجبن، جوامد الحليب
- gluten: القمح، الشعير، الجاودار، المالت، السيمولينا، الجلوتين، الشوفان غير المعتمد
- nuts: اللوز، الكاجو، الجوز، البندق، الفستق، الفول السوداني، زيوت وزبدة المكسرات
- seafood: الأسماك، القشريات، الجمبري، الكابوريا، الأنشوجة، زيوت السمك البحرية
- soy: الصويا، فول الصويا، ليسيثين الصويا، التوفو، الإدامامي، الميسو
- eggs: البيض، الألبومين، المايونيز، الميرينج، الليزوزيم
- skin_allergies: العطور (Fragrance/Parfum)، السلفات (SLS/SLES)، البارابين، اللانولين، الزيوت العطرية القوية

قواعد مستوى التنبيه (alertLevel):
- "red": وجود مؤكد لأحد مسببات الحساسية المختارة في ملف المستخدم.
- "orange": احتمال تلوث متبادل ("قد يحتوي على آثار من...") أو مكون غير واضح مثل (نكهات طبيعية / ليسيثين غير محدد) أو تحذير عام للبشرة الحساسة.
- "safe": آمن وخالٍ تماماً من جميع الحساسيات المختارة للمستخدم.

${body.barcode ? `الباركود الممسوح: ${body.barcode}` : ''}
${body.productHint ? `بيانات المنتج: ${body.productHint.name || ''} من ${body.productHint.brand || ''}. المكونات: ${(body.productHint.ingredients || []).join('، ')}` : ''}
${body.ingredientsText ? `نص المكونات:\n${body.ingredientsText}` : ''}

أعد النتيجة باللغة العربية الواضحة (باستثناء alertLevel و severity فيجب أن يبقيا بالإنجليزية: red أو orange أو safe).`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (body.imageBase64) {
      const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
      parts.push({
        inlineData: {
          mimeType: body.mimeType || 'image/jpeg',
          data: cleanBase64,
        },
      });
    }
    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING, description: 'اسم المنتج المكتشف بالعربية' },
            brand: { type: Type.STRING, description: 'اسم الشركة المنتجة' },
            alertLevel: {
              type: Type.STRING,
              description: 'Must be exactly one of: red, orange, safe.',
            },
            alertHeadline: {
              type: Type.STRING,
              description: 'عنوان قصير واضح لحالة الأمان والحساسية بالعربية',
            },
            detectedIngredients: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'قائمة المكونات المستخرجة بالعربية',
            },
            matchedAllergens: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  allergen: { type: Type.STRING },
                  ingredientSource: { type: Type.STRING },
                  severity: { type: Type.STRING, description: 'red or orange' },
                  explanation: { type: Type.STRING },
                },
              },
            },
            benefits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 إلى 4 فوائد صحية أو غذائية بالعربية',
            },
            summary: {
              type: Type.STRING,
              description: 'توصية عملية واضحة للمستخدم بالعربية',
            },
          },
        },
      },
    });

    const raw = (response.text || '{}').trim();
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

interface AssistantRequestBody {
  message?: string;
  history?: Array<{ role: 'user' | 'model'; text: string }>;
  profile?: {
    name?: string;
    age?: string;
    gender?: string;
    allergies?: string[];
  };
}

app.post('/api/assistant', async (req, res) => {
  const ai = createGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    });
    return;
  }

  const body = (req.body || {}) as AssistantRequestBody;
  const message = body.message?.trim();
  if (!message) {
    res.status(400).json({ error: 'الرسالة مطلوبة.' });
    return;
  }

  const profile = body.profile || {};
  const allergies = Array.isArray(profile.allergies) && profile.allergies.length > 0
    ? profile.allergies.join(', ')
    : 'لا توجد حساسيات محددة بعد';

  try {
    const systemInstruction = `أنت المساعد الصحي الذكي لتطبيق HEALTH MATCH في مصر.
بيانات المستخدم النشط: الاسم: ${profile.name || 'ضيف'}، العمر: ${profile.age || 'غير محدد'}، النوع: ${profile.gender || 'غير محدد'}.
الحساسيات النشطة: ${allergies}.
فروعنا في الإسكندرية والساحل الشمالي: فلمنج، طوسون، العجمي، أبو يوسف، الإبراهيمية، ستانلي، وأمواج (الساحل الشمالي). الخط الساخن للتوصيل السريع: 15260.
أجب دائماً باللغة العربية الواضحة والمختصرة والعملية حول بدائل الطعام الآمنة، أسماء مسببات الحساسية الخفية على الملصقات، ومنتجات العناية بالبشرة الحساسة. لا تشخص حالات الطوارئ الطبية؛ وفي حال وصف أعراض صدمة تحسسية شديدة اطلب التوجه للطوارئ فوراً أو الاتصال بالإسعاف 123.`;

    const contents = [
      ...(body.history || []).slice(-8).map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: message }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });

    res.json({ reply: response.text || 'I could not generate a response right now.' });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

async function startServer() {
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HEALTH MATCH server listening on http://localhost:${PORT}`);
  });
}

startServer();
