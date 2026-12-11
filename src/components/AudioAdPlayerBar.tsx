import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  AUDIO_AD_TRACKS,
  clearAdVoiceError,
  dismissAudioAdBar,
  playTrackById,
  seekAdAudio,
  toggleActiveAdPlayPause,
  toggleAdMute,
  useAdVoicePlayer,
} from '../utils/adVoicePlayer';
import { playHapticFeedback } from '../utils/haptics';

/**
 * تنسيق المدة الزمنية إلى صيغة دقائق:ثواني (MM:SS) بشكل متسق مع الأرقام الثابتة.
 */
function formatAudioClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * شريط مشغل الإعلانات الصوتية البشرية (MP3 Audio Ad Player Bar)
 * - يدعم اللغة العربية واتجاه RTL بالكامل.
 * - يحتوي على زر تشغيل/إيقاف مؤقت، زر كتم/تفعيل الصوت، شريط تقدم تفاعلي،
 *   عداد المدة الزمنية، عنوان ووصف الإعلان، ومحدد سريع لملفات MP3 المسجلة.
 */
export function AudioAdPlayerBar() {
  const { lang, dir } = useI18n();
  const isAr = lang === 'ar';
  const voiceState = useAdVoicePlayer();

  const isPlaying = voiceState.status === 'playing';
  const isLoading = voiceState.status === 'loading';
  const duration = voiceState.duration > 0 ? voiceState.duration : 0;
  const currentTime = Math.min(voiceState.currentTime, duration || voiceState.currentTime);
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <AnimatePresence>
      {voiceState.isPlayerVisible && (
        <motion.aside
          key="hm-audio-ad-bar"
          dir={dir}
          data-hm-ad-player="true"
          aria-label={isAr ? 'مشغل الإعلانات الصوتية' : 'Audio Ad Player'}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-6 sm:w-[440px] z-40 rounded-2xl border border-orange-200/90 dark:border-teal-700 bg-white/95 dark:bg-[#092128]/95 backdrop-blur-md shadow-[0_20px_48px_-14px_rgba(15,76,92,0.42)] p-3.5 sm:p-4 space-y-3"
        >
          {/* الصف العلوي: عنوان الإعلان ووصفه مع زر الإغلاق */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{voiceState.title}</span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-teal-200/85 line-clamp-2 leading-relaxed">
                {voiceState.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                dismissAudioAdBar();
              }}
              aria-label={isAr ? 'إغلاق مشغل الإعلانات الصوتية' : 'Close audio ad player'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-100 dark:border-teal-700/70 text-slate-500 dark:text-teal-200 hover:bg-[#FFF5EA] dark:hover:bg-[#0D2B35] hover:text-[#0F4C5C] shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* تنبيه آمن في حال تعذر تحميل ملف MP3 */}
          {voiceState.error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-100"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate">{voiceState.error}</span>
              </div>
              <button
                type="button"
                onClick={clearAdVoiceError}
                className="text-[11px] font-bold underline shrink-0"
              >
                {isAr ? 'إخفاء' : 'Dismiss'}
              </button>
            </div>
          )}

          {/* أدوات التحكم الأساسية: تشغيل/إيقاف، شريط التقدم والوقت، كتم الصوت */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                void toggleActiveAdPlayPause();
              }}
              aria-label={
                isPlaying
                  ? isAr
                    ? 'إيقاف مؤقت'
                    : 'Pause'
                  : isAr
                    ? 'تشغيل الإعلان الصوتي'
                    : 'Play audio ad'
              }
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm hover:brightness-105 active:scale-[0.96] transition-all shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current" />
              )}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div dir="ltr" className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 1}
                  step={0.1}
                  value={currentTime}
                  disabled={duration <= 0}
                  onChange={(e) => seekAdAudio(Number(e.target.value))}
                  aria-label={isAr ? 'موضع التشغيل الصوتي' : 'Audio seek progress'}
                  style={{
                    background: `linear-gradient(to right, #FF5E1A ${progressPercent}%, rgba(148,163,184,0.28) ${progressPercent}%)`,
                  }}
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#FF5E1A] disabled:opacity-50"
                />
              </div>
              <div
                dir="ltr"
                className="flex items-center justify-between text-[10.5px] font-mono font-bold text-slate-500 dark:text-teal-300 tabular-nums"
              >
                <span>{formatAudioClock(currentTime)}</span>
                <span>{formatAudioClock(duration)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                toggleAdMute();
              }}
              aria-pressed={voiceState.isMuted}
              aria-label={
                voiceState.isMuted
                  ? isAr
                    ? 'تفعيل الصوت'
                    : 'Unmute audio'
                  : isAr
                    ? 'كتم الصوت'
                    : 'Mute audio'
              }
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors shrink-0 ${
                voiceState.isMuted
                  ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                  : 'border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
              }`}
            >
              {voiceState.isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* أزرار التبديل السريع بين الإعلانات الصوتية البشرية المسجلة (MP3) */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-teal-800/70 overflow-x-auto">
            {AUDIO_AD_TRACKS.map((track) => {
              const selected = voiceState.trackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    void playTrackById(track.id, isAr ? 'ar' : 'en');
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-[#0F4C5C] text-white dark:bg-[#FF5E1A]'
                      : 'bg-slate-100 dark:bg-[#0D2B35] text-[#0F4C5C] dark:text-teal-100 hover:bg-orange-50 dark:hover:bg-[#143945]'
                  }`}
                >
                  {track.id === 'app-promo'
                    ? isAr
                      ? 'إعلان التطبيق'
                      : 'App Promo'
                    : track.id === 'gaza-support'
                      ? isAr
                        ? 'دعم غزة'
                        : 'Gaza Support'
                      : isAr
                        ? 'فروعنا'
                        : 'Branches'}
                </button>
              );
            })}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
