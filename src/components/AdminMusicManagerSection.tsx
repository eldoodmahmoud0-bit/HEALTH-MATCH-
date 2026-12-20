import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Music,
  Pause,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppMaintenanceSettings, BackgroundMusicTrack } from '../types/healthMatch';
import { resolvePlayableAudioUrl } from '../utils/backgroundMusicPlayer';
import { playHapticFeedback } from '../utils/haptics';

interface AdminMusicManagerSectionProps {
  adminToken: string;
  initialSettings?: Partial<AppMaintenanceSettings> | null;
  onSettingsSaved?: (settings: AppMaintenanceSettings) => void;
  onAuthExpired?: () => void;
}

/**
 * قسم «إدارة موسيقى التطبيق» داخل لوحة الإدارة:
 * - تفعيل / إيقاف موسيقى الخلفية للتطبيق بالكامل
 * - شريط التحكم بمستوى الصوت الافتراضي (0% - 100%)
 * - إضافة مقاطع عبر رابط مباشر أو رفع ملف MP3 إلى Supabase Storage / الخادم
 * - اختيار المقطع النشط وحفظ الإعدادات لحظياً في جدول app_settings (id = 1)
 */
export function AdminMusicManagerSection({
  adminToken,
  initialSettings,
  onSettingsSaved,
  onAuthExpired,
}: AdminMusicManagerSectionProps) {
  const { lang, dir } = useI18n();
  const isAr = lang === 'ar';

  const [musicEnabled, setMusicEnabled] = useState<boolean>(
    typeof initialSettings?.bg_music_enabled === 'boolean'
      ? initialSettings.bg_music_enabled
      : true
  );
  const [volume, setVolume] = useState<number>(
    typeof initialSettings?.bg_music_volume === 'number'
      ? initialSettings.bg_music_volume
      : 55
  );
  const [tracks, setTracks] = useState<BackgroundMusicTrack[]>(() =>
    Array.isArray(initialSettings?.bg_music_tracks) ? initialSettings.bg_music_tracks : []
  );
  const [activeTrackId, setActiveTrackId] = useState<string>(
    initialSettings?.bg_music_active_id ||
      (Array.isArray(initialSettings?.bg_music_tracks)
        ? initialSettings.bg_music_tracks[0]?.id || ''
        : '')
  );

  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [uploadingMp3, setUploadingMp3] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [deletingTrackId, setDeletingTrackId] = useState<string | null>(null);
  const [confirmDeleteTrackId, setConfirmDeleteTrackId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [missingTrackIds, setMissingTrackIds] = useState<string[]>(() =>
    Array.isArray(initialSettings?.missingMusicTrackIds)
      ? initialSettings.missingMusicTrackIds
      : []
  );

  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // مزامنة القيم من قاعدة بيانات Supabase (مصدر الحقيقة الوحيد — بما فيها القائمة الفارغة عند الحذف)
  useEffect(() => {
    if (!initialSettings) return;
    if (typeof initialSettings.bg_music_enabled === 'boolean') {
      setMusicEnabled(initialSettings.bg_music_enabled);
    }
    if (typeof initialSettings.bg_music_volume === 'number') {
      setVolume(initialSettings.bg_music_volume);
    }
    if (Array.isArray(initialSettings.bg_music_tracks)) {
      setTracks(initialSettings.bg_music_tracks);
      const nextActive =
        typeof initialSettings.bg_music_active_id === 'string' &&
        initialSettings.bg_music_tracks.some((t) => t.id === initialSettings.bg_music_active_id)
          ? initialSettings.bg_music_active_id
          : initialSettings.bg_music_tracks[0]?.id || '';
      setActiveTrackId(nextActive);
    } else if (typeof initialSettings.bg_music_active_id === 'string') {
      setActiveTrackId(initialSettings.bg_music_active_id);
    }
    if (Array.isArray(initialSettings.missingMusicTrackIds)) {
      setMissingTrackIds(initialSettings.missingMusicTrackIds);
    }
  }, [initialSettings]);

  // إيقاف المعاينة عند مغادرة لوحة الإدارة
  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  // تحديث مستوى صوت المعاينة لحظياً عند تحريك السلايدر
  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
  }, [volume]);

  const handleTogglePreview = async (track: BackgroundMusicTrack) => {
    playHapticFeedback('tap');
    if (previewTrackId === track.id && previewAudioRef.current && !previewAudioRef.current.paused) {
      previewAudioRef.current.pause();
      setPreviewTrackId(null);
      return;
    }

    const playableUrl = resolvePlayableAudioUrl(track.url);
    if (!playableUrl) {
      setPreviewTrackId(null);
      setNotice({
        type: 'err',
        text: isAr
          ? `رابط المقطع "${track.title}" غير صالح.`
          : `Invalid audio URL for "${track.title}".`,
      });
      return;
    }

    try {
      if (!previewAudioRef.current) {
        previewAudioRef.current = new Audio();
        previewAudioRef.current.setAttribute('playsinline', 'true');
        previewAudioRef.current.setAttribute('webkit-playsinline', 'true');
        previewAudioRef.current.onended = () => setPreviewTrackId(null);
        previewAudioRef.current.onerror = () => {
          const code = previewAudioRef.current?.error?.code;
          setPreviewTrackId(null);
          setNotice({
            type: 'err',
            text:
              code === 4
                ? isAr
                  ? 'تعذر تشغيل الملف الصوتي: الرابط غير مدعوم أو غير متاح (تأكد من استخدام رابط HTTPS عام من Supabase Storage).'
                  : 'Unsupported or unreachable audio source URL.'
                : code === 2
                  ? isAr
                    ? 'فشل تحميل الملف الصوتي بسبب انقطاع الشبكة.'
                    : 'Network error while loading audio file.'
                  : isAr
                    ? 'تعذر معاينة الملف الصوتي.'
                    : 'Could not preview audio track.',
          });
        };
      }
      previewAudioRef.current.src = playableUrl;
      previewAudioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
      await previewAudioRef.current.play();
      setPreviewTrackId(track.id);
    } catch {
      setPreviewTrackId(null);
      setNotice({
        type: 'err',
        text: isAr
          ? 'تعذر بدء تشغيل المعاينة. تأكد من السماح بالصوت وصحة رابط MP3.'
          : 'Could not start audio preview.',
      });
    }
  };

  const handleAddDirectUrlTrack = () => {
    const title = newTrackTitle.trim();
    const url = newTrackUrl.trim();
    if (!title || !url) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'يرجى إدخال اسم المقطع والرابط المباشر لملف MP3.'
          : 'Please provide both track title and direct MP3 URL.',
      });
      return;
    }

    const isValidLocal = url.startsWith('/assets/audio/') || url.startsWith('/api/media/music/');
    let isValidRemote = false;
    try {
      const parsed = new URL(url);
      isValidRemote = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      isValidRemote = false;
    }

    if (!isValidLocal && !isValidRemote) {
      setNotice({
        type: 'err',
        text: isAr
          ? 'يرجى إدخال رابط صوتي صحيح يبدأ بـ https:// أو مسار محلي.'
          : 'Please enter a valid audio URL.',
      });
      return;
    }

    playHapticFeedback('success');
    const created: BackgroundMusicTrack = {
      id: `custom_${Date.now()}`,
      title,
      url,
    };
    setTracks((prev) => [...prev, created]);
    setActiveTrackId(created.id);
    setNewTrackTitle('');
    setNewTrackUrl('');
    setNotice({
      type: 'ok',
      text: isAr
        ? 'تمت إضافة المقطع وتحديده كنشط — اضغط «حفظ إعدادات الموسيقى» لتطبيقه للجميع.'
        : 'Track added and selected — click Save Music Settings to publish.',
    });
  };

  const uploadBinaryAudioFile = (
    file: File,
    onProgress: (pct: number) => void
  ): Promise<{ ok?: boolean; url?: string; error?: string; status: number }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/music/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.setRequestHeader('X-Music-Filename', encodeURIComponent(file.name));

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

  const handleUploadMp3File = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    const validFiles: File[] = [];
    for (const file of selectedFiles) {
      const lowerName = file.name.toLowerCase();
      const hasAudioExt =
        lowerName.endsWith('.mp3') ||
        lowerName.endsWith('.wav') ||
        lowerName.endsWith('.ogg') ||
        lowerName.endsWith('.m4a');
      if (!hasAudioExt && !file.type.includes('audio')) {
        setNotice({
          type: 'err',
          text: isAr
            ? `الملف "${file.name}" ليس ملفاً صوتياً بصيغة MP3 أو صوت قياسي.`
            : `"${file.name}" is not a valid audio file.`,
        });
        return;
      }
      if (file.size > 14 * 1024 * 1024) {
        setNotice({
          type: 'err',
          text: isAr
            ? `الحد الأقصى لحجم الملف الصوتي هو 14 ميجابايت (${file.name}).`
            : `Max audio file size is 14MB (${file.name}).`,
        });
        return;
      }
      validFiles.push(file);
    }

    setUploadingMp3(true);
    setUploadProgress(0);
    setNotice(null);

    try {
      const perFileProgress = new Array<number>(validFiles.length).fill(0);
      const uploadedTracks = await Promise.all(
        validFiles.map(async (file, idx) => {
          const res = await uploadBinaryAudioFile(file, (pct) => {
            perFileProgress[idx] = pct;
            const total = perFileProgress.reduce((sum, p) => sum + p, 0);
            setUploadProgress(Math.round(total / validFiles.length));
          });
          if (res.status === 401) {
            throw new Error('UNAUTHORIZED');
          }
          if (res.status < 200 || res.status >= 300 || !res.url) {
            throw new Error(res.error || 'UPLOAD_FAILED');
          }
          const cleanName = file.name.replace(/\.(mp3|wav|ogg|m4a)$/i, '');
          return {
            id: `upload_${Date.now()}_${idx}`,
            title: cleanName,
            url: res.url,
          } satisfies BackgroundMusicTrack;
        })
      );

      setUploadProgress(100);
      const nextTracks = [...tracks, ...uploadedTracks];
      const nextActiveId = uploadedTracks[0]?.id || activeTrackId;
      setTracks(nextTracks);
      setActiveTrackId(nextActiveId);

      // مزامنة وحفظ القائمة الجديدة تلقائياً فور انتهاء الرفع لتعمل في التطبيق فوراً
      const saveRes = await fetch('/api/admin/app-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          bg_music_enabled: musicEnabled,
          bg_music_volume: volume,
          bg_music_active_id: nextActiveId,
          bg_music_tracks: nextTracks,
        }),
      });
      if (saveRes.ok) {
        const saveData = (await saveRes.json()) as { settings?: AppMaintenanceSettings };
        if (saveData.settings) {
          onSettingsSaved?.(saveData.settings);
        }
      }

      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: isAr
          ? uploadedTracks.length === 1
            ? `تم رفع وحفظ المقطع (${uploadedTracks[0].title}) بسرعة وتفعيله فوراً.`
            : `تم رفع وحفظ ${uploadedTracks.length} مقاطع صوتية بسرعة وتفعيلها في القائمة.`
          : `Uploaded and published ${uploadedTracks.length} track(s) instantly.`,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        onAuthExpired?.();
        return;
      }
      setNotice({
        type: 'err',
        text:
          err instanceof Error && err.message !== 'UPLOAD_FAILED' && err.message !== 'Network error'
            ? err.message
            : isAr
              ? 'حدث خطأ أثناء رفع ملف MP3.'
              : 'Error uploading MP3 file.',
      });
    } finally {
      setUploadingMp3(false);
      setUploadProgress(null);
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    if (!adminToken || deletingTrackId) return;
    playHapticFeedback('tap');
    setDeletingTrackId(trackId);
    setNotice(null);

    if (previewTrackId === trackId && previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewTrackId(null);
    }

    try {
      const res = await fetch(`/api/admin/music/tracks/${encodeURIComponent(trackId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: AppMaintenanceSettings;
        error?: string;
        storageDeleted?: boolean;
      };

      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }

      if (!res.ok || !data.settings) {
        setNotice({
          type: 'err',
          text:
            data.error ||
            (isAr
              ? 'تعذر حذف المقطع من قاعدة بيانات Supabase. تأكد من صلاحيات RLS.'
              : 'Failed to delete track from Supabase.'),
        });
        return;
      }

      const nextTracks = Array.isArray(data.settings.bg_music_tracks)
        ? data.settings.bg_music_tracks
        : [];
      setTracks(nextTracks);
      setMissingTrackIds((prev) => prev.filter((id) => id !== trackId && nextTracks.some((t) => t.id === id)));
      setActiveTrackId(data.settings.bg_music_active_id || nextTracks[0]?.id || '');
      onSettingsSaved?.(data.settings);
      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: isAr
          ? data.storageDeleted
            ? 'تم حذف المقطع من قاعدة البيانات وملف الصوت من Supabase Storage نهائياً.'
            : 'تم حذف المقطع من قاعدة البيانات نهائياً ولن يعود عند إعادة التحميل.'
          : 'Track permanently deleted from database.',
      });
    } catch {
      setNotice({
        type: 'err',
        text: isAr
          ? 'حدث خطأ أثناء الاتصال بالخادم لحذف المقطع.'
          : 'Network error while deleting track.',
      });
    } finally {
      setDeletingTrackId(null);
    }
  };

  const handleSaveMusicSettings = async () => {
    playHapticFeedback('tap');
    setSaving(true);
    setNotice(null);

    try {
      const res = await fetch('/api/admin/app-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          bg_music_enabled: musicEnabled,
          bg_music_volume: volume,
          bg_music_active_id: activeTrackId,
          bg_music_tracks: tracks,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        settings?: AppMaintenanceSettings;
        error?: string;
      };

      if (res.status === 401) {
        onAuthExpired?.();
        return;
      }

      if (!res.ok || !data.settings) {
        setNotice({
          type: 'err',
          text:
            data.error ||
            (isAr ? 'تعذر حفظ إعدادات موسيقى التطبيق.' : 'Failed to save music settings.'),
        });
        return;
      }

      playHapticFeedback('success');
      onSettingsSaved?.(data.settings);
      setNotice({
        type: 'ok',
        text: isAr
          ? musicEnabled
            ? `تم حفظ إعدادات موسيقى التطبيق في app_settings بنجاح (مستوى الصوت ${volume}%).`
            : 'تم حفظ الإعدادات وإيقاف موسيقى الخلفية على مستوى التطبيق بالكامل.'
          : 'Background music settings saved and synced to all clients.',
      });
    } catch {
      setNotice({
        type: 'err',
        text: isAr
          ? 'حدث خطأ أثناء الاتصال بالخادم لحفظ إعدادات الموسيقى.'
          : 'Network error while saving music settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      dir={dir}
      aria-label={isAr ? 'إدارة موسيقى التطبيق' : 'App Background Music Management'}
      className="rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-gradient-to-l from-[#FFF9F2] via-white to-[#F2FBF8] dark:from-[#0B2933] dark:via-[#081F26] dark:to-[#072420] p-5 sm:p-6 space-y-5 hm-shadow-card"
    >
      {/* العنوان ومفتاح التفعيل/الإيقاف الشامل */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-orange-100 dark:border-teal-800/70 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF5E1A] to-[#FF8A00] text-white shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? 'إدارة موسيقى التطبيق' : 'App Background Music Manager'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5">
              {isAr
                ? 'التحكم في موسيقى الخلفية لجميع المستخدمين وربطها لحظياً بجدول app_settings في Supabase.'
                : 'Manage global background music tracks, volume, and status synced via Supabase app_settings.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
          <span
            className={`text-xs font-extrabold whitespace-nowrap ${
              musicEnabled
                ? 'text-[#059669] dark:text-emerald-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {musicEnabled
              ? isAr
                ? 'الموسيقى مفعّلة'
                : 'Music Enabled'
              : isAr
                ? 'الموسيقى متوقفة'
                : 'Music Disabled'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={musicEnabled}
            aria-label={isAr ? 'تفعيل أو إيقاف موسيقى الخلفية' : 'Enable or disable background music'}
            onClick={() => {
              playHapticFeedback('tap');
              setMusicEnabled((prev) => !prev);
            }}
            className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              musicEnabled
                ? 'bg-[#059669] focus:ring-emerald-500'
                : 'bg-slate-400 focus:ring-slate-400'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                musicEnabled
                  ? dir === 'rtl'
                    ? '-translate-x-8'
                    : 'translate-x-8'
                  : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* شريط التحكم في مستوى الصوت الافتراضي */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-teal-800 bg-white dark:bg-[#0B2832] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
          <span className="inline-flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#FF5E1A]" />
            <span>{isAr ? 'مستوى الصوت الافتراضي للتطبيق' : 'Default App Music Volume'}</span>
          </span>
          <span dir="ltr" className="font-mono text-[#059669] dark:text-emerald-300 tabular-nums">
            {volume}%
          </span>
        </div>
        <div dir="ltr" className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-slate-400">0%</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label={isAr ? 'مستوى الصوت الافتراضي' : 'Default music volume'}
            className="w-full h-2 rounded-full appearance-none cursor-pointer accent-[#FF5E1A] bg-slate-200 dark:bg-teal-900"
          />
          <span className="text-[11px] font-mono text-slate-400">100%</span>
        </div>
      </div>

      {/* قائمة المقاطع الصوتية واختيار المقطع النشط */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-100">
            {isAr
              ? 'قائمة المقاطع المتتابعة (تشتغل ورا بعض تلقائياً من المقطع المختار):'
              : 'Sequential Playlist (Tracks auto-advance continuously from selected):'}
          </h3>
          <span className="text-[11px] font-bold text-slate-500 dark:text-teal-300 tabular-nums">
            {tracks.length} {isAr ? 'مقاطع متتالية' : 'tracks'}
          </span>
        </div>

        {tracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-orange-200 dark:border-teal-800 bg-white/80 dark:bg-[#0B2832] p-6 text-center text-xs font-semibold text-slate-600 dark:text-teal-200/80">
            {isAr
              ? 'لا توجد مقاطع موسيقية في قائمة التشغيل حالياً. ارفع ملف MP3 من الأسفل أو أضف رابط HTTPS مباشر.'
              : 'No background music tracks in the playlist yet. Upload an MP3 or add an HTTPS URL below.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tracks.map((track) => {
              const isActive = track.id === activeTrackId;
              const isPreviewing = previewTrackId === track.id;
              const isDeleting = deletingTrackId === track.id;
              const isMissingFile = missingTrackIds.includes(track.id);
              return (
                <div
                  key={track.id}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition-all ${
                    isMissingFile
                      ? 'border-red-300 bg-red-50/75 dark:bg-red-950/30 dark:border-red-700'
                      : isActive
                        ? 'border-[#059669] bg-[#ECFDF5]/80 dark:bg-emerald-950/35 dark:border-emerald-600'
                        : 'border-slate-200 dark:border-teal-800 bg-white dark:bg-[#0B2832]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setActiveTrackId(track.id);
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-start"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 shrink-0 ${
                        isMissingFile
                          ? 'border-red-500 bg-red-500 text-white'
                          : isActive
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-300 dark:border-teal-600'
                      }`}
                    >
                      {isActive && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50 truncate">
                        {track.title}
                      </p>
                      <p dir="ltr" className="text-[11px] font-mono text-slate-500 dark:text-teal-300 truncate">
                        {track.url}
                      </p>
                      {isMissingFile && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isAr
                              ? 'الملف غير موجود على الخادم (404) — أعد رفعه أو استخدم رابط HTTPS دائم.'
                              : 'File missing on server (404) — re-upload or use a permanent HTTPS URL.'}
                          </span>
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTogglePreview(track)}
                      aria-label={isPreviewing ? 'إيقاف المعاينة' : 'معاينة المقطع'}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                        isPreviewing
                          ? 'border-[#FF5E1A] bg-[#FF5E1A] text-white'
                          : 'border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#081F26] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
                      }`}
                    >
                      {isPreviewing ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current" />
                      )}
                    </button>

                    {confirmDeleteTrackId === track.id ? (
                      <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                        <span className="text-[10px] font-bold text-red-800">
                          {isAr ? 'حذف نهائي؟' : 'Delete?'}
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(deletingTrackId)}
                          onClick={() => {
                            setConfirmDeleteTrackId(null);
                            void handleDeleteTrack(track.id);
                          }}
                          className="rounded-lg bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          {isAr ? 'نعم' : 'Yes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTrackId(null)}
                          className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                        >
                          {isAr ? 'إلغاء' : 'No'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(deletingTrackId)}
                        aria-busy={isDeleting}
                        onClick={() => setConfirmDeleteTrackId(track.id)}
                        aria-label={isAr ? 'حذف المقطع نهائياً' : 'Delete track permanently'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#081F26] text-red-600 dark:text-red-300 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className={`w-4 h-4 ${isDeleting ? 'animate-pulse' : ''}`} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* إضافة مقطع جديد (رفع ملف MP3 أو إدخال رابط مباشر) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 rounded-2xl border border-orange-200/70 dark:border-teal-800 bg-white/90 dark:bg-[#0B2832] p-4">
        <div className="lg:col-span-4">
          <label className="block text-[11px] font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
            {isAr ? 'اسم المقطع الموسيقي' : 'Track Title'}
          </label>
          <input
            type="text"
            value={newTrackTitle}
            onChange={(e) => setNewTrackTitle(e.target.value)}
            placeholder={isAr ? 'مثال: موسيقى صباحية هادئة' : 'e.g. Morning Calm Track'}
            className="w-full rounded-xl border border-slate-200 dark:border-teal-700 bg-[#FFFCF8] dark:bg-[#081F26] px-3 py-2.5 text-xs font-semibold text-[#0F4C5C] dark:text-teal-50 focus:border-[#FF5E1A] focus:outline-none min-h-[42px]"
          />
        </div>

        <div className="lg:col-span-5">
          <label className="block text-[11px] font-bold text-[#0F4C5C] dark:text-teal-100 mb-1">
            {isAr ? 'رابط مباشر لملف MP3' : 'Direct MP3 URL'}
          </label>
          <div className="relative">
            <Link2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              dir="ltr"
              value={newTrackUrl}
              onChange={(e) => setNewTrackUrl(e.target.value)}
              placeholder="https://.../music.mp3"
              className="w-full rounded-xl border border-slate-200 dark:border-teal-700 bg-[#FFFCF8] dark:bg-[#081F26] pl-3 pr-9 py-2.5 text-xs font-mono text-[#0F4C5C] dark:text-teal-50 focus:border-[#FF5E1A] focus:outline-none min-h-[42px]"
            />
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-wrap sm:flex-nowrap items-end gap-2">
          <button
            type="button"
            onClick={handleAddDirectUrlTrack}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F4C5C]/25 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#081F26] px-3 py-2.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[42px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#FF5E1A]" />
            <span>{isAr ? 'إضافة رابط' : 'Add URL'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.ogg,.m4a"
            onChange={(e) => void handleUploadMp3File(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingMp3}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-300 bg-[#FFF5EA] dark:bg-amber-950/30 dark:border-amber-700 px-3 py-2.5 text-xs font-extrabold text-[#FF5E1A] dark:text-amber-300 hover:bg-[#FFEAD2] min-h-[42px] whitespace-nowrap disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>
              {uploadingMp3
                ? isAr
                  ? `جاري الرفع ${uploadProgress ?? 0}%`
                  : `Uploading ${uploadProgress ?? 0}%`
                : isAr
                  ? 'رفع MP3 سريع'
                  : 'Fast MP3 Upload'}
            </span>
          </button>
        </div>

        {uploadingMp3 && uploadProgress !== null && (
          <div className="lg:col-span-12 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#0F4C5C] dark:text-teal-200">
              <span>{isAr ? 'جاري رفع الملف الصوتي وحفظه مباشرة...' : 'Uploading and publishing audio...'}</span>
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
      </div>

      {/* زر الحفظ والرسالة التوضيحية */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          {notice && (
            <div
              role="status"
              className={`rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
                notice.type === 'ok'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 border border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
              }`}
            >
              {notice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{notice.text}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveMusicSettings()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-6 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:brightness-105 active:scale-[0.98] transition-all min-h-[46px] disabled:opacity-60 shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>
            {saving
              ? isAr
                ? 'جاري الحفظ في Supabase...'
                : 'Saving...'
              : isAr
                ? 'حفظ إعدادات الموسيقى'
                : 'Save Music Settings'}
          </span>
        </button>
      </div>
    </section>
  );
}
