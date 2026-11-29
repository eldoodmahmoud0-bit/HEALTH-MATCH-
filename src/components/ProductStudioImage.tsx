import { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn } from 'lucide-react';
import type { Product } from '../types/healthMatch';
import {
  encodeProductBarcodeModules,
  getBrandVisualMeta,
} from '../utils/productVisuals';

interface ProductStudioImageProps {
  product: Product;
  variant?: 'card' | 'thumb';
  onPreviewClick?: (product: Product) => void;
  priority?: boolean;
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
            className="w-10 h-10 shrink-0"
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

      {/* Bottom Barcode Sticker */}
      <div
        dir="ltr"
        className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 flex flex-col items-center justify-center self-center w-full max-w-[240px]"
      >
        <svg
          viewBox={`0 0 ${modules.length + 12} 36`}
          className="w-full h-9"
          role="img"
          aria-label={`Barcode ${product.barcode}`}
        >
          <rect x="0" y="0" width={modules.length + 12} height="36" fill="#FFFFFF" />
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
                height={isGuard ? 32 : 27}
                fill="#111111"
              />
            );
          })}
        </svg>
        <span className="font-mono text-[11px] font-bold tracking-[0.16em] text-neutral-900 tabular-nums mt-0.5">
          {product.barcode}
        </span>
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
  onPreviewClick,
  priority = false,
}: ProductStudioImageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    product.image ? 'loading' : 'error'
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!product.image) {
      setStatus('error');
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setStatus('loaded');
    } else {
      setStatus('loading');
    }
  }, [product.image, product.id]);

  if (!product.image || status === 'error') {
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
          src={product.image}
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
        src={product.image}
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
