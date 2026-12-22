import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { BranchGalleryPhoto } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface BranchGalleryCarouselProps {
  branchId: string;
  branchName: string;
  photos: BranchGalleryPhoto[];
}

export function BranchGalleryCarousel({
  branchId,
  branchName,
  photos,
}: BranchGalleryCarouselProps) {
  const { dir, t } = useI18n();
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);

  const safePhotos = photos.length > 0 ? photos : [];
  const total = safePhotos.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const currentPhoto = safePhotos[safeIndex];

  useEffect(() => {
    setActiveIndex(0);
  }, [branchId]);

  useEffect(() => {
    if (total <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIndex((idx) => (idx + 1) % total);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((idx) => (idx - 1 + total) % total);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [total]);

  const goPrev = () => {
    if (total <= 1) return;
    playHapticFeedback('tap');
    setActiveIndex((idx) => (idx - 1 + total) % total);
  };

  const goNext = () => {
    if (total <= 1) return;
    playHapticFeedback('tap');
    setActiveIndex((idx) => (idx + 1) % total);
  };

  const slideKey = `${branchId}-${safeIndex}-${currentPhoto?.url || 'none'}`;
  const slideFailed = !currentPhoto || Boolean(failedSlides[slideKey]);

  return (
    <div className="space-y-3" dir={dir}>
      {/* Main Carousel Stage with Swipe + RTL Arrows */}
      <div
        onTouchStart={(e) => {
          touchStartXRef.current = e.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null || total <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const deltaX = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(deltaX) < 36) return;
          if (deltaX > 0) {
            goNext();
          } else {
            goPrev();
          }
        }}
        className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f2f4f] to-[#0891b2] select-none touch-pan-y"
      >
        {!slideFailed && currentPhoto ? (
          <img
            src={currentPhoto.url}
            alt={currentPhoto.caption}
            referrerPolicy="no-referrer"
            loading="eager"
            onError={() =>
              setFailedSlides((prev) => ({
                ...prev,
                [slideKey]: true,
              }))
            }
            className="h-full w-full object-cover transition-opacity duration-200"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-white p-6 text-center">
            <Camera className="w-9 h-9 opacity-85" />
            <span className="text-sm font-bold">{branchName}</span>
          </div>
        )}

        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/20"
          aria-hidden="true"
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={t.common.back}
              className="absolute start-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 active:scale-95 transition-all"
            >
              {dir === 'rtl' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={t.common.next}
              className="absolute end-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 active:scale-95 transition-all"
            >
              {dir === 'rtl' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </>
        )}

        {currentPhoto && (
          <div className="absolute bottom-3 right-3 left-3 flex flex-col gap-2 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold truncate">
                {currentPhoto.caption}
              </p>
              <span className="font-mono text-xs font-bold bg-black/60 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                {safeIndex + 1} / {total}
              </span>
            </div>

            {total > 1 && (
              <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="شرائح صور الفرع">
                {safePhotos.map((_, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={`dot-${branchId}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`عرض الصورة ${idx + 1}`}
                      onClick={() => {
                        playHapticFeedback('tap');
                        setActiveIndex(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        isCurrent ? 'w-6 bg-[#0d9488]' : 'w-2 bg-white/55 hover:bg-white/85'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Clickable Offline-Ready Thumbnail Strip */}
      {total > 1 && (
        <div className="grid grid-cols-4 gap-2.5">
          {safePhotos.map((photo, idx) => {
            const active = idx === safeIndex;
            const thumbKey = `thumb-${branchId}-${idx}-${photo.url}`;
            const thumbFailed = Boolean(failedSlides[thumbKey]);
            return (
              <button
                key={`${photo.url}-${idx}`}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setActiveIndex(idx);
                }}
                aria-label={`عرض ${photo.caption}`}
                className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 bg-[#0f2f4f]/15 transition-all ${
                  active
                    ? 'border-[#0891b2] ring-2 ring-[#0891b2]/30 opacity-100'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {!thumbFailed ? (
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedSlides((prev) => ({
                        ...prev,
                        [thumbKey]: true,
                      }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-[#0f2f4f]/20 text-[#0f2f4f] dark:text-slate-300">
                    <Camera className="w-4 h-4" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
