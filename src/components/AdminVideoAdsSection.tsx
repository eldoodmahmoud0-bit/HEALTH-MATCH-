import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ALLERGY_CATEGORIES, BRANDS_DIRECTORY } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import type { AllergyKey, VideoAd } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface AdminVideoAdsSectionProps {
  adminToken: string;
  onVideoAdsChanged: () => void;
  onAuthExpired: () => void;
}

const POSTER_PRESETS = [
  {
    label: 'جلاكسي للشوكولاتة',
    url: '/src/assets/images/brand_ad_galaxy_chocolate_1796060127010.jpg',
  },
  {
    label: 'المراعي ولبنيتا',
    url: '/src/assets/images/brand_ad_almarai_labanita_1796060127303.jpg',
  },
  {
    label: 'مكرونة حواء',
    url: '/src/assets/images/brand_ad_hawa_pasta_1796060127844.jpg',
  },
  {
    label: 'شاي ليبتون',
    url: '/src/assets/images/brand_ad_lipton_tea_1796060129051.jpg',
  },
  {
    label: 'جهينة ودومتي وبيتي',
    url: '/src/assets/images/brand_ad_juhayna_domty_beyti_1796060129523.jpg',
  },
  {
    label: 'العناية الطبية للبشرة',
    url: '/src/assets/images/brand_ad_skincare_derma_1796060130681.jpg',
  },
];

export function extractYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }
    if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&enablejsapi=1`;
    }
  } catch {
    return null;
  }
  return null;
}

export function AdminVideoAdsSection({
  adminToken,
  onVideoAdsChanged,
  onAuthExpired,
}: AdminVideoAdsSectionProps) {
  const { lang, dir } = useI18n();
  const isAr = lang === 'ar';

  const [videoAds, setVideoAds] = useState<VideoAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState<string>(BRANDS_DIRECTORY[0].id);
  const [customSponsor, setCustomSponsor] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [safeForAllergies, setSafeForAllergies] = useState<AllergyKey[]>(['lactose', 'gluten']);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchVideoAds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/video-ads?includeInactive=1&_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { videoAds?: VideoAd[] };
      if (Array.isArray(data.videoAds)) {
        setVideoAds(data.videoAds);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVideoAds();
  }, [fetchVideoAds]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSelectedBrandId(BRANDS_DIRECTORY[0].id);
    setCustomSponsor('');
    setDescription('');
    setVideoUrl('');
    setPromoCode('');
    setPosterUrl('');
    setSafeForAllergies(['lactose', 'gluten']);
  };

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setSafeForAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const uploadBinaryVideoFile = (
    file: File,
    onProgress: (pct: number) => void
  ): Promise<{ ok?: boolean; url?: string; error?: string; status: number }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/videos/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-Video-Filename', encodeURIComponent(file.name));

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as {
            ok?: boolean;
            url?: string;
            error?: string;
          };
          resolve({ ...parsed, status: xhr.status });
        } catch {
          resolve({ status: xhr.status, error: 'استجابة غير متوقعة من الخادم.' });
        }
      };

      xhr.onerror = () => reject(new Error('Network error'));
      xhr.send(file);
    });

  const handleUploadVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const hasVideoExt =
      lowerName.endsWith('.mp4') ||
      lowerName.endsWith('.webm') ||
      lowerName.endsWith('.mov') ||
      lowerName.endsWith('.m4v');
    if (!hasVideoExt && !file.type.includes('video')) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'يرجى اختيار ملف فيديو صالح بصيغة MP4 أو WebM أو MOV.'
          : 'Please select a valid video file (MP4, WebM, MOV).',
      });
      return;
    }

    if (file.size > 40 * 1024 * 1024) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'الحد الأقصى لحجم ملف الفيديو هو 40 ميجابايت.'
          : 'Max video file size is 40MB.',
      });
      return;
    }

    setUploadingVideo(true);
    setUploadProgress(0);
    setNotice(null);

    try {
      const result = await uploadBinaryVideoFile(file, (pct) => {
        setUploadProgress(pct);
      });
      if (result.status === 401) {
        onAuthExpired();
        return;
      }
      if (result.status < 200 || result.status >= 300 || !result.url) {
        setNotice({
          type: 'err',
          text: result.error || (isAr ? 'تعذر رفع ملف الفيديو.' : 'Failed to upload video.'),
        });
        return;
      }

      setUploadProgress(100);
      setVideoUrl(result.url);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(mp4|webm|mov|m4v)$/i, ''));
      }
      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: isAr
          ? 'تم رفع الفيديو بنجاح! استكمل البيانات واضغط «نشر فيديو الإعلان» ليظهر للجميع.'
          : 'Video uploaded! Complete details and click Publish Video Ad.',
      });
    } catch {
      setNotice({
        type: 'err',
        text: isAr ? 'حدث خطأ أثناء رفع ملف الفيديو.' : 'Error uploading video file.',
      });
    } finally {
      setUploadingVideo(false);
      setUploadProgress(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setNotice(null);

    const matchedBrand = BRANDS_DIRECTORY.find((b) => b.id === selectedBrandId);
    const sponsorName =
      selectedBrandId === 'custom'
        ? customSponsor.trim()
        : matchedBrand
          ? matchedBrand.name
          : 'HEALTH MATCH';

    if (!title.trim() || !videoUrl.trim() || !sponsorName) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'يرجى إدخال عنوان الإعلان واسم الشركة ورفع ملف فيديو أو إدخال رابطه.'
          : 'Please enter title, sponsor name, and video file or URL.',
      });
      return;
    }

    setSaving(true);
    playHapticFeedback('tap');

    const payload = {
      title: title.trim(),
      sponsorName,
      description: description.trim(),
      videoUrl: videoUrl.trim(),
      posterUrl: posterUrl.trim() || undefined,
      promoCode: promoCode.trim().toUpperCase() || undefined,
      brandId: selectedBrandId === 'custom' ? 'all' : selectedBrandId,
      safeForAllergies,
      active: true,
    };

    try {
      const endpoint = editingId
        ? `/api/admin/video-ads/${encodeURIComponent(editingId)}`
        : '/api/admin/video-ads';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) {
        setNotice({
          type: 'err',
          text: data.error || (isAr ? 'تعذر حفظ فيديو الإعلان.' : 'Could not save video ad.'),
        });
        return;
      }

      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: editingId
          ? isAr
            ? 'تم تحديث فيديو الإعلان ونشره بنجاح.'
            : 'Video ad updated and published.'
          : isAr
            ? 'تم نشر فيديو الإعلان وسيظهر فوراً في الصفحة الرئيسية.'
            : 'Video ad published to Home page.',
      });
      resetForm();
      await fetchVideoAds();
      onVideoAdsChanged();
    } catch {
      setNotice({
        type: 'err',
        text: isAr ? 'حدث خطأ أثناء الاتصال بالخادم.' : 'Network error.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (ad: VideoAd) => {
    playHapticFeedback('tap');
    setEditingId(ad.id);
    setTitle(ad.title);
    const matchingBrand = BRANDS_DIRECTORY.find(
      (b) => b.id === ad.brandId || b.name === ad.sponsorName
    );
    if (matchingBrand) {
      setSelectedBrandId(matchingBrand.id);
      setCustomSponsor('');
    } else {
      setSelectedBrandId('custom');
      setCustomSponsor(ad.sponsorName);
    }
    setDescription(ad.description || '');
    setVideoUrl(ad.videoUrl);
    setPromoCode(ad.promoCode || '');
    setPosterUrl(ad.posterUrl || '');
    setSafeForAllergies(ad.safeForAllergies || []);
    setNotice(null);
  };

  const handleToggleActive = async (ad: VideoAd) => {
    playHapticFeedback('tap');
    try {
      const res = await fetch(`/api/admin/video-ads/${encodeURIComponent(ad.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ active: !ad.active }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      await fetchVideoAds();
      onVideoAdsChanged();
    } catch {
      // Ignore transient errors
    }
  };

  const handleDelete = async (adId: string) => {
    playHapticFeedback('tap');
    try {
      const res = await fetch(`/api/admin/video-ads/${encodeURIComponent(adId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      if (editingId === adId) resetForm();
      await fetchVideoAds();
      onVideoAdsChanged();
    } catch {
      // Ignore transient errors
    }
  };

  const previewYouTubeUrl = videoUrl ? extractYouTubeEmbedUrl(videoUrl) : null;

  return (
    <section dir={dir} className="space-y-6">
      {/* Header Card */}
      <div className="rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-gradient-to-l from-[#FFF8EE] via-white to-[#F0FDFA] dark:from-[#0B2933] dark:via-[#081F26] dark:to-[#072421] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hm-shadow-card">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F4C5C] to-[#FF5E1A] text-white shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? 'إدارة فيديوهات الإعلانات' : 'Video Advertisements Manager'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5">
              {isAr
                ? 'ارفع ملفات فيديو إعلانية (MP4 / WebM / MOV) بسرعة فائقة أو أضف رابط فيديو مباشر لتظهر في الصفحة الرئيسية.'
                : 'Upload fast MP4/WebM/MOV ad videos or paste a direct video/YouTube URL for the Home showcase.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchVideoAds()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[40px] self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث القائمة' : 'Refresh'}</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form: Add / Edit Video Ad */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-6 space-y-5 hm-shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-orange-100 dark:border-teal-800 pb-3.5">
            <div className="flex items-center gap-2">
              <Film className="w-5 h-5 text-[#FF5E1A]" />
              <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50">
                {editingId
                  ? isAr
                    ? 'تعديل فيديو الإعلان'
                    : 'Edit Video Ad'
                  : isAr
                    ? 'إضافة فيديو إعلان جديد'
                    : 'Add New Video Ad'}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isAr ? 'إلغاء التعديل' : 'Cancel'}</span>
              </button>
            )}
          </div>

          {/* Fast Video Upload + Direct URL */}
          <div className="rounded-2xl border border-orange-200/80 dark:border-teal-800 bg-[#FFF9F2] dark:bg-[#0B2832] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                {isAr ? 'ملف الفيديو الإعلاني أو الرابط المباشر' : 'Video File or Direct URL'}
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                onChange={(e) => void handleUploadVideoFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingVideo}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:brightness-105 min-h-[38px] disabled:opacity-60"
              >
                {uploadingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>
                  {uploadingVideo
                    ? isAr
                      ? `جاري الرفع ${uploadProgress ?? 0}%`
                      : `Uploading ${uploadProgress ?? 0}%`
                    : isAr
                      ? 'رفع فيديو سريع (MP4)'
                      : 'Fast Upload Video'}
                </span>
              </button>
            </div>

            {uploadingVideo && uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#0F4C5C] dark:text-teal-200">
                  <span>{isAr ? 'جاري رفع الفيديو إلى الخادم...' : 'Uploading video...'}</span>
                  <span dir="ltr" className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-orange-100 dark:bg-teal-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#FF5E1A] to-[#059669] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                dir="ltr"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="/api/media/videos/... أو https://...mp4 أو رابط YouTube"
                className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#081F26] pl-3 pr-9 py-2.5 text-xs font-mono text-[#0F4C5C] dark:text-teal-50 focus:border-[#FF5E1A] focus:outline-none min-h-[42px]"
              />
            </div>

            {videoUrl && (
              <div className="overflow-hidden rounded-xl border border-orange-200/80 bg-black aspect-video">
                {previewYouTubeUrl ? (
                  <iframe
                    src={previewYouTubeUrl}
                    title="Video Ad Preview"
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={videoUrl}
                    poster={posterUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1.5">
                {isAr ? 'الشركة المعلنة' : 'Sponsor Company'}
              </label>
              <select
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
                className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2.5 text-sm text-[#0F4C5C] dark:text-teal-50 min-h-[44px]"
              >
                {BRANDS_DIRECTORY.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
                <option value="custom">شركة أخرى (اسم مخصص)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1.5">
                {isAr ? 'كود خصم (اختياري)' : 'Promo Code (Optional)'}
              </label>
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="مثال: VIDEO20"
                className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2.5 text-sm font-mono uppercase text-[#0F4C5C] dark:text-teal-50 min-h-[44px]"
              />
            </div>
          </div>

          {selectedBrandId === 'custom' && (
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1.5">
                {isAr ? 'اسم الشركة المخصص' : 'Custom Company Name'}
              </label>
              <input
                type="text"
                required
                value={customSponsor}
                onChange={(e) => setCustomSponsor(e.target.value)}
                placeholder="مثال: شركة النيل للأغذية الصحية"
                className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2.5 text-sm text-[#0F4C5C] dark:text-teal-50 min-h-[44px]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1.5">
              {isAr ? 'عنوان الفيديو الإعلاني' : 'Video Ad Headline'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: شاهد منتجات المراعي الخالية من اللاكتوز في فروعنا"
              className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2.5 text-sm text-[#0F4C5C] dark:text-teal-50 min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100 mb-1.5">
              {isAr ? 'وصف قصير للإعلان' : 'Short Description'}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="تفاصيل العرض ومزايا المنتجات المتوفرة لمرضى الحساسية..."
              className="w-full rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3.5 py-2.5 text-sm text-[#0F4C5C] dark:text-teal-50 leading-relaxed"
            />
          </div>

          {/* Optional Poster Image Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100">
                {isAr
                  ? 'صورة الغلاف / البديل الاحتياطي (اختياري — الفيديو يظهر أولاً دائماً)'
                  : 'Optional Poster / Fallback Image (Video Always Has Priority)'}
              </label>
              {posterUrl && (
                <button
                  type="button"
                  onClick={() => setPosterUrl('')}
                  className="text-[11px] font-bold text-red-600 hover:underline"
                >
                  {isAr ? 'بدون صورة غلاف' : 'Remove poster'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {POSTER_PRESETS.map((img) => {
                const selected = posterUrl === img.url;
                return (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setPosterUrl((prev) => (prev === img.url ? '' : img.url));
                    }}
                    className={`rounded-xl overflow-hidden border text-right transition-all ${
                      selected
                        ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/25'
                        : 'border-orange-200/70 dark:border-teal-800 hover:border-[#FF8A00]'
                    }`}
                  >
                    <img src={img.url} alt={img.label} className="w-full h-14 object-cover" />
                    <span className="block p-1 text-[10px] font-medium text-[#0F4C5C] dark:text-teal-100 truncate">
                      {img.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Safe Allergies */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F4C5C] dark:text-teal-100">
              {isAr ? 'آمن لملفات الحساسية التالية' : 'Safe For Allergies'}
            </label>
            <div className="flex flex-wrap gap-2">
              {ALLERGY_CATEGORIES.map((cat) => {
                const active = safeForAllergies.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleAllergy(cat.id)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold min-h-[34px] ${
                      active
                        ? 'bg-gradient-to-l from-[#0F4C5C] to-[#059669] text-white'
                        : 'border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] text-[#0F4C5C] dark:text-teal-100'
                    }`}
                  >
                    {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploadingVideo}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3.5 text-sm font-extrabold text-white shadow-sm hover:brightness-105 transition-all min-h-[48px] disabled:opacity-60"
          >
            {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : editingId
                  ? isAr
                    ? 'حفظ تعديلات الفيديو'
                    : 'Save Changes'
                  : isAr
                    ? 'نشر فيديو الإعلان بالصفحة الرئيسية'
                    : 'Publish Video Ad'}
            </span>
          </button>
        </form>

        {/* Saved Video Ads List */}
        <div className="lg:col-span-6 space-y-4">
          <h3 className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50">
            {isAr
              ? `فيديوهات الإعلانات المحفوظة (${videoAds.length})`
              : `Saved Video Ads (${videoAds.length})`}
          </h3>

          {videoAds.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-orange-200 dark:border-teal-800 bg-white dark:bg-[#081F26] p-10 text-center space-y-2">
              <Film className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-100">
                {isAr ? 'لا توجد فيديوهات إعلانية مضافة بعد' : 'No video ads uploaded yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-teal-300">
                {isAr
                  ? 'ارفع فيديو إعلان من النموذج على اليمين أو أضف رابط فيديو ليظهر فوراً للعملاء.'
                  : 'Upload an MP4/WebM video or paste a link using the form to publish it immediately.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {videoAds.map((ad) => {
                const ytUrl = extractYouTubeEmbedUrl(ad.videoUrl);
                return (
                  <article
                    key={ad.id}
                    className={`rounded-2xl border bg-white dark:bg-[#081F26] p-4 space-y-3 hm-shadow-card ${
                      ad.active
                        ? 'border-orange-200/80 dark:border-teal-800'
                        : 'border-slate-200 dark:border-teal-900 opacity-70'
                    }`}
                  >
                    <div className="overflow-hidden rounded-xl bg-black aspect-video">
                      {ytUrl ? (
                        <iframe
                          src={ytUrl}
                          title={ad.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video
                          src={ad.videoUrl}
                          poster={ad.posterUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-extrabold text-[#FF5E1A]">{ad.sponsorName}</span>
                          <span className="text-slate-300">·</span>
                          <span
                            className={
                              ad.active
                                ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                                : 'text-slate-500 font-semibold'
                            }
                          >
                            {ad.active
                              ? isAr
                                ? 'ظاهر بالرئيسية'
                                : 'Active'
                              : isAr
                                ? 'مخفي مؤقتاً'
                                : 'Hidden'}
                          </span>
                          {ad.promoCode && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono font-bold text-[#0F4C5C] dark:text-teal-200">
                                {ad.promoCode}
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="font-display text-sm sm:text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
                          {ad.title}
                        </h4>
                        {ad.description && (
                          <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed">
                            {ad.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(ad)}
                          className="inline-flex items-center gap-1 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0B2832] px-3 py-1.5 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تعديل' : 'Edit'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleToggleActive(ad)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-teal-100 hover:border-[#FF5E1A]"
                        >
                          {ad.active ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{ad.active ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}</span>
                        </button>

                        {confirmDeleteAdId === ad.id ? (
                          <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                            <span className="text-[11px] font-bold text-red-800">
                              {isAr ? 'تأكيد؟' : 'Confirm?'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteAdId(null);
                                void handleDelete(ad.id);
                              }}
                              className="rounded-lg bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-red-700"
                            >
                              {isAr ? 'نعم' : 'Yes'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(null)}
                              className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                            >
                              {isAr ? 'إلغاء' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAdId(ad.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'حذف' : 'Delete'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
