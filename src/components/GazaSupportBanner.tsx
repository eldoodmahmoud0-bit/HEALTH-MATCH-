import { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  HandHeart,
  Info,
  MessageSquare,
  Phone,
  ShieldCheck,
  Smartphone,
  Square,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { toggleAdVoicePlayback, useAdVoicePlayer } from '../utils/adVoicePlayer';
import { playHapticFeedback } from '../utils/haptics';

type DonationTier = '1' | '5' | '10' | '50' | 'custom';

export function GazaSupportBanner() {
  const { lang, dir } = useI18n();
  const isAr = lang === 'ar';
  const [selectedTier, setSelectedTier] = useState<DonationTier>('1');
  const [customAmount, setCustomAmount] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const voiceState = useAdVoicePlayer();
  const isGazaAudioPlaying =
    voiceState.activeAdId === 'gaza-support-banner' && voiceState.status === 'playing';

  const handleCopy = async (code: string) => {
    playHapticFeedback('tap');
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(code);
      }
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const tiers: Array<{ id: DonationTier; labelAr: string; labelEn: string }> = [
    { id: '1', labelAr: 'تبرع بـ 1 جنيه', labelEn: 'Donate 1 EGP' },
    { id: '5', labelAr: '5 جنيه', labelEn: '5 EGP' },
    { id: '10', labelAr: '10 جنيه', labelEn: '10 EGP' },
    { id: '50', labelAr: '50 جنيه', labelEn: '50 EGP' },
    { id: 'custom', labelAr: 'بشيء من مقدرتك', labelEn: 'Any Amount You Can' },
  ];

  const chosenLabel =
    selectedTier === 'custom'
      ? customAmount.trim()
        ? `${customAmount.trim()} ${isAr ? 'جنيه' : 'EGP'}`
        : isAr
          ? 'بأي مبلغ من مقدرتك'
          : 'any amount within your means'
      : `${selectedTier} ${isAr ? 'جنيه' : 'EGP'}`;

  return (
    <section
      id="gaza-support"
      dir={dir}
      aria-label={
        isAr
          ? 'دعم أهل غزة وفلسطين — مساهمة إنسانية'
          : 'Support for Gaza & Palestine — Humanitarian Contribution'
      }
      className="rounded-3xl border border-emerald-300/80 dark:border-emerald-700/70 bg-gradient-to-l from-[#ECFDF5] via-white to-[#ecfeff] dark:from-[#0f243a] dark:via-[#0f172a] dark:to-[#12203b] p-5 sm:p-7 space-y-6 hm-shadow-card"
    >
      {/* Top Row: Paired Egypt + Palestine Flags & Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-emerald-200/70 dark:border-emerald-800/60 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Palestine & Egypt Solidarity Cause Emblem */}
          <div className="overflow-hidden rounded-2xl border border-emerald-200/90 dark:border-emerald-700/70 bg-white/95 dark:bg-[#15223e] p-1 shadow-xs self-start shrink-0">
            <img
              src="/assets/aistudio/Gemini_Generated_Image_2b78k22b78k22b78_45e9fc4d.jpeg"
              alt={isAr ? 'شعار فلسطين قضيتنا — مصر وفلسطين يد واحدة' : 'Palestine is Our Cause — Egypt and Palestine One Hand'}
              className="h-24 w-40 sm:h-28 sm:w-48 rounded-xl object-cover object-center"
            />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#10b981] dark:text-emerald-300">
              <HandHeart className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'هذا التطبيق يدعم غزة وفلسطين · أرقام وقنوات التبرع الرسمية (من داخل مصر)'
                  : 'This Application Supports Gaza & Palestine · Official Egyptian Relief Channels'}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0f2f4f] dark:text-emerald-50">
              {isAr
                ? 'دعم أهل غزة وفلسطين — مساهمة إنسانية'
                : 'Support for Gaza & Palestine — Humanitarian Contribution'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 max-w-3xl leading-relaxed">
              {isAr
                ? 'يتيح لك هذا القسم الوصول السريع إلى قنوات التبرع الرسمية المعتمدة لإغاثة ودعم الأشقاء في غزة وفلسطين، مع توضيح أرقام الحسابات والأكواد المباشرة لسهولة إتمام التبرع عبر الجهات المعتمدة.'
                : 'This section gives you quick access to verified official donation channels supporting Gaza and Palestine, detailing direct bank account numbers, SMS shortcodes, and hotlines for safe contributions.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  void toggleAdVoicePlayback({
                    adId: 'gaza-support-banner',
                    audioSrc: '/assets/audio/gaza-support-ar.mp3',
                    title: isAr ? 'دعم أهل غزة وفلسطين' : 'Support for Gaza & Palestine',
                    description: isAr
                      ? 'رسالة إنسانية عبر قنوات التبرع الرسمية المعتمدة من داخل مصر.'
                      : 'Humanitarian message for verified official Gaza & Palestine relief channels.',
                    script: isAr
                      ? 'رسالة دعم أهل غزة وفلسطين عبر القنوات الرسمية.'
                      : 'Gaza & Palestine support audio message.',
                  });
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-all min-h-[40px] ${
                  isGazaAudioPlaying
                    ? 'border-[#10b981] bg-[#10b981] text-white'
                    : 'border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#15223e] text-[#0f2f4f] dark:text-emerald-200 hover:border-[#10b981]'
                }`}
              >
                {isGazaAudioPlaying ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#10b981]" />
                )}
                <span>
                  {isGazaAudioPlaying
                    ? isAr
                      ? 'إيقاف الرسالة الصوتية'
                      : 'Stop Audio Message'
                    : isAr
                      ? 'اسمع رسالة دعم غزة (MP3)'
                      : 'Listen to Gaza Message (MP3)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Flexible Donation Intention Selector (1 EGP or Any Amount) */}
      <div className="rounded-2xl border border-emerald-200/80 dark:border-slate-700 bg-white/95 dark:bg-[#15223e] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100">
            {isAr
              ? 'اختر قيمة مساهمتك (تبرع بجنيه أو بشيء من مقدرتك عبر الجهات الرسمية أدناه):'
              : 'Select your intended contribution (donate 1 EGP or any amount via official channels below):'}
          </p>
          <span className="text-[11px] font-bold text-[#10b981] dark:text-emerald-300">
            {isAr ? `المساهمة المختارة: ${chosenLabel}` : `Selected: ${chosenLabel}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tiers.map((tier) => {
            const active = selectedTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSelectedTier(tier.id);
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-all min-h-[38px] ${
                  active
                    ? 'border-[#10b981] bg-[#10b981] text-white shadow-xs'
                    : 'border-emerald-200 dark:border-slate-600 bg-[#f0fdfa] dark:bg-[#0f172a] text-[#0f2f4f] dark:text-slate-100 hover:border-[#10b981]'
                }`}
              >
                {isAr ? tier.labelAr : tier.labelEn}
              </button>
            );
          })}

          {selectedTier === 'custom' && (
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder={isAr ? 'اكتب المبلغ بالجنيه' : 'Enter amount (EGP)'}
              className="w-40 rounded-xl border border-emerald-300 dark:border-slate-600 bg-white dark:bg-[#0f172a] px-3 py-2 text-xs font-bold text-[#0f2f4f] dark:text-sky-50 focus:border-[#10b981] focus:outline-none min-h-[38px]"
            />
          )}
        </div>
      </div>

      {/* Official Summary Table (Exact Verified Egyptian Channels) */}
      <div className="space-y-2.5">
        <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0f2f4f] dark:text-slate-100">
          {isAr
            ? 'جدول أرقام وقنوات التبرع الرسمية لدعم غزة وفلسطين (من داخل مصر)'
            : 'Official Gaza & Palestine Donation Numbers & Channels (From Inside Egypt)'}
        </h3>

        <div className="overflow-x-auto rounded-2xl border border-sky-200/90 dark:border-slate-700 bg-white dark:bg-[#0f172a]">
          <table className="w-full min-w-[740px] text-start border-collapse text-xs">
            <thead>
              <tr className="bg-[#0f2f4f] text-white">
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'الجهة الرسمية' : 'Official Organization'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'الخط الساخن / التواصل' : 'Hotline / Contact'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'كود فوري / المحافظ / الرسائل' : 'Fawry / Wallets / SMS'}
                </th>
                <th className="p-3 font-extrabold text-start">
                  {isAr ? 'حسابات بنكية رسمية (جنيه مصري)' : 'Official Bank Accounts (EGP)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-teal-100 dark:divide-teal-800/70">
              <tr className="bg-white dark:bg-[#0f172a]">
                <td className="p-3.5 font-extrabold text-[#CE1126] dark:text-rose-300 align-top">
                  {isAr ? 'الهلال الأحمر المصري' : 'Egyptian Red Crescent'}
                </td>
                <td className="p-3.5 font-mono font-extrabold text-[#0f2f4f] dark:text-slate-100 align-top" dir="ltr">
                  15322
                </td>
                <td className="p-3.5 text-slate-700 dark:text-slate-100 space-y-1 align-top leading-relaxed">
                  <div>
                    • {isAr ? 'فوري: كود' : 'Fawry Code:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">99981</span>
                  </div>
                  <div>
                    • {isAr ? 'فودافون كاش: كود' : 'Vodafone Cash:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">1669</span>
                  </div>
                  <div>
                    • {isAr ? 'أورنج كاش: كود' : 'Orange Cash:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">#7115#</span>
                  </div>
                  <div>
                    • {isAr ? 'رسالة نصية:' : 'SMS:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">9770</span>{' '}
                    {isAr ? '(اكتب: فلسطين)' : '(Text: فلسطين)'}
                  </div>
                </td>
                <td className="p-3.5 text-slate-700 dark:text-slate-100 align-top leading-relaxed">
                  <div>
                    • {isAr ? 'بنك القاهرة:' : 'Banque du Caire:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">8384/501/30</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-sky-300 break-all mt-0.5" dir="ltr">
                    IBAN: EG440004103000000305010008384
                  </div>
                </td>
              </tr>

              <tr className="bg-[#f5fdfc] dark:bg-[#15223e]">
                <td className="p-3.5 font-extrabold text-[#10b981] dark:text-emerald-300 align-top">
                  {isAr ? 'بيت الزكاة والصدقات المصري' : 'Egyptian Zakat & Charity House'}
                </td>
                <td className="p-3.5 font-mono font-extrabold text-[#0f2f4f] dark:text-slate-100 align-top" dir="ltr">
                  15111
                </td>
                <td className="p-3.5 text-slate-700 dark:text-slate-100 space-y-1 align-top leading-relaxed">
                  <div>
                    • {isAr ? 'فوري: كود' : 'Fawry Code:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">90080</span>
                  </div>
                  <div>
                    • {isAr ? 'فودافون كاش:' : 'Vodafone Cash:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">#9111#</span>{' '}
                    {isAr ? 'أو' : 'or'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">#111*9#</span>
                  </div>
                  <div>
                    • {isAr ? 'رسالة نصية:' : 'SMS:'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">15111</span>
                  </div>
                </td>
                <td className="p-3.5 text-slate-700 dark:text-slate-100 align-top leading-relaxed">
                  <div>
                    • {isAr ? 'بنك مصر (إغاثة غزة):' : 'Banque Misr (Gaza Relief):'}{' '}
                    <span dir="ltr" className="font-mono font-extrabold">4750199000000411</span> /{' '}
                    <span dir="ltr" className="font-mono font-extrabold">4750199000000353</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Action Cards (Copy / Call Hotline / SMS / Official Website) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Egyptian Red Crescent */}
        <article className="rounded-2xl border border-rose-200/80 dark:border-rose-800/60 bg-white dark:bg-[#15223e] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <span className="text-[11px] font-extrabold text-[#CE1126] dark:text-rose-300">
                {isAr ? 'القناة الرسمية الأولى' : 'Official Channel #1'}
              </span>
              <h4 className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-sky-50">
                {isAr ? 'الهلال الأحمر المصري' : 'Egyptian Red Crescent'}
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="tel:15322"
                onClick={() => playHapticFeedback('tap')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#CE1126] px-3 py-2 text-xs font-extrabold text-white hover:opacity-95"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{isAr ? 'اتصال 15322' : 'Call 15322'}</span>
              </a>
              <a
                href="https://www.egyptianrc.org/Donate/online-donation"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-extrabold text-[#CE1126] dark:text-rose-200 hover:bg-rose-100 transition-colors"
              >
                <span>{isAr ? 'التبرع أونلاين' : 'Donate Online'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {[
              { labelAr: 'كود فوري', labelEn: 'Fawry Code', value: '99981', icon: Smartphone },
              { labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash', value: '1669', icon: Smartphone },
              { labelAr: 'أورنج كاش', labelEn: 'Orange Cash', value: '#7115#', icon: Smartphone },
              {
                labelAr: 'رسالة نصية (اكتب: فلسطين)',
                labelEn: 'SMS (Text: فلسطين)',
                value: '9770',
                smsHref: 'sms:9770?&body=فلسطين',
                icon: MessageSquare,
              },
              {
                labelAr: 'بنك القاهرة',
                labelEn: 'Banque du Caire',
                value: '8384/501/30',
                icon: Building2,
              },
              {
                labelAr: 'IBAN بنك القاهرة',
                labelEn: 'Banque du Caire IBAN',
                value: 'EG440004103000000305010008384',
                icon: Building2,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.value}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-[#FCFDFD] dark:bg-[#0f172a] px-3 py-2"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />
                    <span className="truncate">{isAr ? row.labelAr : row.labelEn}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span dir="ltr" className="font-mono font-extrabold text-[#0f2f4f] dark:text-amber-300 text-[11px] sm:text-xs">
                      {row.value}
                    </span>
                    {row.smsHref && (
                      <a
                        href={row.smsHref}
                        className="rounded-lg bg-[#0f2f4f] px-2 py-1 text-[10px] font-bold text-white"
                      >
                        SMS
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(row.value)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-2.5 py-1 text-[11px] font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#10b981]"
                    >
                      {copiedCode === row.value ? (
                        <>
                          <Check className="w-3 h-3 text-[#10b981]" />
                          <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{isAr ? 'نسخ' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Card 2: Egyptian Zakat & Charity House */}
        <article className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-white dark:bg-[#15223e] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <span className="text-[11px] font-extrabold text-[#10b981] dark:text-emerald-300">
                {isAr ? 'تحت إشراف الأزهر الشريف' : 'Under Al-Azhar Supervision'}
              </span>
              <h4 className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-sky-50">
                {isAr ? 'بيت الزكاة والصدقات المصري' : 'Egyptian Zakat & Charity House'}
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="tel:15111"
                onClick={() => playHapticFeedback('tap')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#10b981] px-3 py-2 text-xs font-extrabold text-white hover:opacity-95"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{isAr ? 'اتصال 15111' : 'Call 15111'}</span>
              </a>
              <a
                href="https://www.baitzakat.org.eg/ar/donationChannels"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-extrabold text-[#10b981] dark:text-emerald-200 hover:bg-emerald-100 transition-colors"
              >
                <span>{isAr ? 'قنوات التبرع الرسمية' : 'Donation Channels'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {[
              { labelAr: 'كود فوري إغاثة غزة', labelEn: 'Fawry Gaza Code', value: '90080', icon: Smartphone },
              { labelAr: 'فودافون كاش', labelEn: 'Vodafone Cash', value: '#9111#', icon: Smartphone },
              { labelAr: 'كود فودافون البديل', labelEn: 'Vodafone Alt Code', value: '#111*9#', icon: Smartphone },
              {
                labelAr: 'رسالة نصية',
                labelEn: 'SMS Shortcode',
                value: '15111',
                smsHref: 'sms:15111',
                icon: MessageSquare,
              },
              {
                labelAr: 'بنك مصر (إغاثة غزة 1)',
                labelEn: 'Banque Misr Account 1',
                value: '4750199000000411',
                icon: Building2,
              },
              {
                labelAr: 'بنك مصر (إغاثة غزة 2)',
                labelEn: 'Banque Misr Account 2',
                value: '4750199000000353',
                icon: Building2,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={`${row.labelAr}-${row.value}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-[#FCFDFD] dark:bg-[#0f172a] px-3 py-2"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                    <span className="truncate">{isAr ? row.labelAr : row.labelEn}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span dir="ltr" className="font-mono font-extrabold text-[#0f2f4f] dark:text-amber-300 text-[11px] sm:text-xs">
                      {row.value}
                    </span>
                    {row.smsHref && (
                      <a
                        href={row.smsHref}
                        className="rounded-lg bg-[#10b981] px-2 py-1 text-[10px] font-bold text-white"
                      >
                        SMS
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(row.value)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-2.5 py-1 text-[11px] font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#10b981]"
                    >
                      {copiedCode === row.value ? (
                        <>
                          <Check className="w-3 h-3 text-[#10b981]" />
                          <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{isAr ? 'نسخ' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {/* Direct Verified Donation Portals (Egypt & Palestine) */}
      <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-white/95 dark:bg-[#15223e] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0f2f4f] dark:text-sky-50">
          <ExternalLink className="w-4 h-4 text-[#10b981] shrink-0" />
          <span>
            {isAr
              ? 'روابط المواقع الرسمية المباشرة للتبرع لغزة وفلسطين:'
              : 'Direct Official Donation Websites for Gaza & Palestine:'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <a
            href="https://www.egyptianrc.org/Donate/online-donation"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-extrabold text-[#CE1126] dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
          >
            <span>{isAr ? 'الهلال الأحمر المصري (أونلاين)' : 'Egyptian Red Crescent Online'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          <a
            href="https://www.baitzakat.org.eg/ar/donationChannels"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs font-extrabold text-[#10b981] dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
          >
            <span>{isAr ? 'قنوات التبرع — بيت الزكاة' : 'Bait Zakat Channels'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          <a
            href="https://www.baitzakat.org.eg/ar"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-sky-200/80 dark:border-slate-600 bg-[#ecfeff] dark:bg-[#0f172a] px-3.5 py-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#10b981] transition-colors"
          >
            <span>{isAr ? 'موقع بيت الزكاة والصدقات' : 'Bait Zakat Portal'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          <a
            href="https://www.palestinercs.org/ar"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300/80 dark:border-emerald-700 bg-gradient-to-l from-[#ECFDF5] to-[#ecfeff] dark:from-emerald-950/50 dark:to-[#0f172a] px-3.5 py-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-emerald-200 hover:border-[#CE1126] transition-colors"
          >
            <span>{isAr ? 'الهلال الأحمر الفلسطيني' : 'Palestine Red Crescent'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      </div>

      {/* Transparency & Guidance Notice */}
      <div className="rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/85 dark:bg-amber-950/25 p-4 space-y-2.5 text-xs leading-relaxed">
        <div className="flex items-start gap-2 text-[#0f2f4f] dark:text-amber-100">
          <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0 mt-0.5" />
          <p>
            <strong>{isAr ? 'تنبيه شفافية:' : 'Transparency Notice:'}</strong>{' '}
            {isAr
              ? 'يوجه التطبيق المستخدم للجهات الرسمية المعتمدة مباشرة دون تحصيل أي أموال داخل التطبيق نفسه.'
              : 'This application directs users strictly to authorized official organizations without collecting or processing any funds inside the app.'}
          </p>
        </div>
        <div className="flex items-start gap-2 text-amber-950 dark:text-amber-200 border-t border-amber-200/80 dark:border-amber-800/50 pt-2">
          <Info className="w-4 h-4 text-[#0891b2] shrink-0 mt-0.5" />
          <p>
            <strong>{isAr ? 'ملاحظة:' : 'Note:'}</strong>{' '}
            {isAr
              ? 'التطبيق يعمل كدليل تعريفي وإرشادي يسهل الوصول إلى القنوات الرسمية؛ يُنصح بمراجعة بيانات التحويل أو الإيصال الرسمي للجهة المختارة قبل إتمام العملية، وقد تتغير بعض الأكواد أو الحسابات بمرور الوقت وفق تحديثات الجهات المانحة.'
              : 'The app serves as an informational guide simplifying access to official relief channels; please verify transfer details or official receipts with the selected organization before completing any transaction, as codes or accounts may be updated over time.'}
          </p>
        </div>
      </div>
    </section>
  );
}
