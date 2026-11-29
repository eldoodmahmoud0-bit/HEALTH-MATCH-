import { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import type { Product } from '../types/healthMatch';
import {
  encodeProductBarcodeModules,
  getBrandVisualMeta,
  hashProductKey,
  inferPackagingShape,
  selectDiverseProductImage,
  type PackagingShape,
} from '../utils/productVisuals';

interface ProductStudioImageProps {
  product: Product;
  variant?: 'card' | 'thumb';
  listIndex?: number;
  avoidImages?: string[];
  resolvedImageOverride?: string | null;
  onPreviewClick?: (product: Product) => void;
  priority?: boolean;
}

function PackagingSvg({
  shape,
  accentHex,
  seed,
}: {
  shape: PackagingShape;
  accentHex: string;
  seed: number;
}) {
  const tintOpacity = 0.14 + (seed % 3) * 0.04;

  if (shape === 'carton') {
    return (
      <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
        <rect x="24" y="20" width="40" height="54" rx="5" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" />
        <path d="M24 26L44 13L64 26" fill={accentHex} fillOpacity={tintOpacity} stroke={accentHex} strokeWidth="2" strokeLinejoin="round" />
        <rect x="37" y="9" width="14" height="6" rx="2" fill={accentHex} />
        <rect x="30" y="34" width="28" height="22" rx="3" fill={accentHex} fillOpacity={tintOpacity} />
        <circle cx="44" cy="45" r="5" fill={accentHex} />
      </svg>
    );
  }

  if (shape === 'jar') {
    return (
      <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
        <rect x="27" y="14" width="34" height="10" rx="3" fill={accentHex} />
        <rect x="22" y="24" width="44" height="50" rx="10" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" />
        <rect x="27" y="35" width="34" height="26" rx="4" fill={accentHex} fillOpacity={tintOpacity} stroke={accentHex} strokeWidth="1.2" />
        <path d="M35 48H53" stroke={accentHex} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (shape === 'bottle') {
    return (
      <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
        <rect x="36" y="10" width="16" height="9" rx="2" fill={accentHex} />
        <path d="M36 19H52L58 31V70C58 73.3 55.3 76 52 76H36C32.7 76 30 73.3 30 70V31L36 19Z" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" strokeLinejoin="round" />
        <rect x="34" y="39" width="20" height="24" rx="3" fill={accentHex} fillOpacity={tintOpacity} />
        <path d="M44 45V57M38 51H50" stroke={accentHex} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (shape === 'bowl') {
    return (
      <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
        <ellipse cx="44" cy="39" rx="28" ry="8" fill={accentHex} fillOpacity={tintOpacity} stroke={accentHex} strokeWidth="2" />
        <path d="M16 39C16 58 28 70 44 70C60 70 72 58 72 39" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" />
        <circle cx="37" cy="36" r="4" fill={accentHex} />
        <circle cx="49" cy="35" r="3.5" fill={accentHex} fillOpacity="0.7" />
        <circle cx="44" cy="40" r="3" fill={accentHex} fillOpacity="0.5" />
      </svg>
    );
  }

  if (shape === 'cookies') {
    return (
      <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
        <ellipse cx="44" cy="65" rx="30" ry="7" fill={accentHex} fillOpacity={tintOpacity} stroke={accentHex} strokeWidth="1.8" />
        <circle cx="37" cy="44" r="15" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" />
        <circle cx="52" cy="48" r="14" fill={accentHex} fillOpacity={tintOpacity} stroke={accentHex} strokeWidth="2" />
        <circle cx="33" cy="40" r="2" fill={accentHex} />
        <circle cx="41" cy="46" r="2" fill={accentHex} />
        <circle cx="50" cy="45" r="2" fill={accentHex} />
        <circle cx="56" cy="52" r="2" fill={accentHex} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
      <ellipse cx="44" cy="66" rx="30" ry="7" fill={accentHex} fillOpacity={tintOpacity} />
      <path d="M20 56C20 39 30 27 44 27C58 27 68 39 68 56H20Z" fill="#FFFFFF" stroke={accentHex} strokeWidth="2" strokeLinejoin="round" />
      <path d="M36 33L40 43M46 31L48 43M55 35L53 44" stroke={accentHex} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function BrandBarcodeFallback({
  product,
  variant,
}: {
  product: Product;
  variant: 'card' | 'thumb';
}) {
  const brandMeta = useMemo(
    () => getBrandVisualMeta(product.brandId, product.brandName),
    [product.brandId, product.brandName]
  );

  const modules = useMemo(
    () => encodeProductBarcodeModules(product.barcode),
    [product.barcode]
  );

  const shape = useMemo(() => inferPackagingShape(product), [product]);
  const seed = useMemo(
    () => hashProductKey(`${product.id}:${product.barcode}`),
    [product.id, product.barcode]
  );

  const displayCompany = product.brandName.split('·')[1]?.trim() || product.brandName;

  if (variant === 'thumb') {
    return (
      <div
        className="w-14 h-14 rounded-xl border border-neutral-200 flex flex-col items-center justify-between p-1.5 relative overflow-hidden shrink-0"
        style={{ backgroundColor: brandMeta.tintHex }}
        aria-label={`${displayCompany} - ${product.barcode}`}
      >
        <span
          className="font-display text-xs font-extrabold tracking-tight leading-none mt-0.5"
          style={{ color: brandMeta.accentHex }}
        >
          {brandMeta.code}
        </span>
        <div className="w-full bg-white rounded px-1 py-0.5 flex flex-col items-center border border-neutral-200/80">
          <svg
            viewBox={`0 0 ${modules.length} 16`}
            className="w-full h-2.5"
            aria-hidden="true"
          >
            {Array.from(modules).map((bit, idx) =>
              bit === '1' ? (
                <rect key={idx} x={idx} y="0" width="1" height="16" fill="#171717" />
              ) : null
            )}
          </svg>
          <span dir="ltr" className="font-mono text-[7px] text-neutral-700 leading-none tabular-nums">
            {product.barcode.slice(-6)}
          </span>
        </div>
        {product.isEgyptian && (
          <div className="absolute inset-x-0 bottom-0 grid grid-cols-3 h-0.5" aria-hidden="true">
            <div className="bg-[#CE1126]" />
            <div className="bg-white" />
            <div className="bg-neutral-900" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="aspect-[4/3] w-full flex flex-col justify-between p-4 sm:p-5 relative overflow-hidden border-b border-neutral-100"
      style={{ backgroundColor: brandMeta.tintHex }}
    >
      {/* Top row: Brand Logo Emblem & Origin */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            viewBox="0 0 40 40"
            className="w-9 h-9 shrink-0"
            role="img"
            aria-label={`شعار ${displayCompany}`}
          >
            <rect
              x="1"
              y="1"
              width="38"
              height="38"
              rx="10"
              fill="#FFFFFF"
              stroke={brandMeta.accentHex}
              strokeWidth="1.5"
            />
            <text
              x="20"
              y="24.5"
              textAnchor="middle"
              fill={brandMeta.accentHex}
              fontSize="13"
              fontWeight="800"
              fontFamily="Cairo, sans-serif"
            >
              {brandMeta.code}
            </text>
          </svg>
          <div className="min-w-0">
            <p className="font-display text-xs sm:text-sm font-bold text-neutral-900 truncate">
              {displayCompany}
            </p>
            <p className="text-[11px] text-neutral-600 truncate">
              {product.isEgyptian ? 'منتج مصري معتمد · صنع في مصر' : 'منتج معتمد للحساسية'}
            </p>
          </div>
        </div>
      </div>

      {/* Center programmatic product packaging silhouette + Bottom Barcode Sticker */}
      <div className="flex items-center justify-between gap-3 my-auto pt-1">
        <PackagingSvg shape={shape} accentHex={brandMeta.accentHex} seed={seed} />

        <div
          dir="ltr"
          className="rounded-xl border border-neutral-200 bg-white px-3 py-2 flex flex-col items-center justify-center flex-1 max-w-[195px]"
        >
          <svg
            viewBox={`0 0 ${modules.length + 12} 32`}
            className="w-full h-8"
            role="img"
            aria-label={`Barcode ${product.barcode}`}
          >
            <rect x="0" y="0" width={modules.length + 12} height="32" fill="#FFFFFF" />
            {Array.from(modules).map((bit, idx) => {
              if (bit !== '1') return null;
              const isGuard =
                idx < 3 ||
                (idx >= 45 && idx < 50) ||
                idx >= modules.length - 3;
              return (
                <rect
                  key={idx}
                  x={idx + 6}
                  y="2"
                  width="1"
                  height={isGuard ? 28 : 23}
                  fill="#111111"
                />
              );
            })}
          </svg>
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-neutral-900 tabular-nums mt-0.5">
            {product.barcode}
          </span>
        </div>
      </div>

      {/* Egyptian Tricolor Accent */}
      {product.isEgyptian && (
        <div className="absolute inset-x-0 bottom-0 grid grid-cols-3 h-1 w-full" aria-hidden="true">
          <div className="bg-[#CE1126]" />
          <div className="bg-white" />
          <div className="bg-neutral-900" />
        </div>
      )}
    </div>
  );
}

export function ProductStudioImage({
  product,
  variant = 'card',
  listIndex = 0,
  avoidImages,
  resolvedImageOverride,
  onPreviewClick,
  priority = false,
}: ProductStudioImageProps) {
  // Automatically select a diverse non-repeating studio image when original image is absent or overridden for list diversity
  const targetImage = useMemo(() => {
    if (resolvedImageOverride !== undefined) {
      return resolvedImageOverride;
    }
    return selectDiverseProductImage(product, listIndex, avoidImages);
  }, [product, listIndex, avoidImages, resolvedImageOverride]);

  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    targetImage ? 'loading' : 'error'
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!targetImage) {
      setStatus('error');
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setStatus('loaded');
    } else {
      setStatus('loading');
    }
  }, [targetImage, product.id]);

  if (!targetImage || status === 'error') {
    if (variant === 'card' && onPreviewClick) {
      return (
        <button
          type="button"
          onClick={() => onPreviewClick(product)}
          className="w-full text-right block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E04F00]"
          aria-label={`عرض تفاصيل ${product.name}`}
        >
          <BrandBarcodeFallback product={product} variant={variant} />
        </button>
      );
    }
    return <BrandBarcodeFallback product={product} variant={variant} />;
  }

  if (variant === 'thumb') {
    return (
      <div className="w-14 h-14 rounded-xl border border-neutral-200 bg-neutral-100 overflow-hidden relative shrink-0">
        {status === 'loading' && (
          <div className="absolute inset-0 animate-pulse bg-neutral-200/70" aria-hidden="true" />
        )}
        <img
          ref={imgRef}
          src={targetImage}
          alt={product.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {product.isEgyptian && (
          <div className="absolute inset-x-0 bottom-0 grid grid-cols-3 h-0.5 w-full" aria-hidden="true">
            <div className="bg-[#CE1126]" />
            <div className="bg-white" />
            <div className="bg-neutral-900" />
          </div>
        )}
      </div>
    );
  }

  const innerContent = (
    <>
      {status === 'loading' && (
        <div
          className="absolute inset-0 animate-pulse bg-neutral-100 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="w-10 h-10 rounded-full border-2 border-neutral-200 border-t-[#E04F00] animate-spin" />
        </div>
      )}

      <img
        ref={imgRef}
        src={targetImage}
        alt={product.name}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={`h-full w-full object-cover transition-[opacity,transform] duration-200 ${
          status === 'loaded'
            ? 'opacity-100 group-hover/studio:scale-[1.03]'
            : 'opacity-0'
        }`}
      />

      {onPreviewClick && (
        <span
          className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-neutral-800 border border-neutral-200/80 shadow-xs sm:opacity-0 sm:group-hover/studio:opacity-100 sm:group-focus-visible/studio:opacity-100 transition-opacity duration-200"
          aria-hidden="true"
        >
          <ZoomIn className="w-4 h-4" />
        </span>
      )}

      {product.isEgyptian && (
        <div className="absolute inset-x-0 bottom-0 pointer-events-none">
          <div className="bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3.5 pt-7 pb-2 flex items-center justify-between gap-2 text-white">
            <span className="text-[11px] font-bold tracking-tight">
              صنع في مصر · 100% مصري
            </span>
            <span dir="ltr" className="font-mono text-[10px] text-white/95 tabular-nums">
              EG {product.barcode}
            </span>
          </div>
          <div className="grid grid-cols-3 h-1 w-full" aria-hidden="true">
            <div className="bg-[#CE1126]" />
            <div className="bg-white" />
            <div className="bg-neutral-900" />
          </div>
        </div>
      )}
    </>
  );

  if (onPreviewClick) {
    return (
      <button
        type="button"
        onClick={() => onPreviewClick(product)}
        className="aspect-[4/3] w-full bg-white overflow-hidden relative block text-right group/studio border-b border-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E04F00]"
        aria-label={`تكبير ومعاينة صورة ${product.name}`}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div className="aspect-[4/3] w-full bg-white overflow-hidden relative group/studio border-b border-neutral-100">
      {innerContent}
    </div>
  );
}
