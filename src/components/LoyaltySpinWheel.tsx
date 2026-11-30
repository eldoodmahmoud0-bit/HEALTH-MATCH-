import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Check, Gift, RotateCcw, ShoppingBag, Sparkles } from 'lucide-react';
import { PRODUCTS_CATALOG } from '../data/catalog';
import type { FamilyProfile, Product } from '../types/healthMatch';
import { isHapticSoundEnabled, playHapticFeedback } from '../utils/haptics';

interface WheelSegment {
  id: string;
  title: string;
  wheelLabelTop: string;
  wheelLabelBottom: string;
  kind: 'product' | 'points' | 'retry';
  productId?: string;
  points?: number;
  weight: number;
  fill: string;
  textColor: string;
  description: string;
}

const WHEEL_SEGMENTS: WheelSegment[] = [
  {
    id: 'seg-almarai',
    title: 'حليب المراعي خالي لاكتوز',
    wheelLabelTop: 'منتج مجاني',
    wheelLabelBottom: 'حليب المراعي',
    kind: 'product',
    productId: 'prod-almarai-lactose-free',
    weight: 14,
    fill: '#0F4C5C',
    textColor: '#FFFFFF',
    description: 'هدية مجانية (0 ج.م): المراعي حليب طازج خالي من اللاكتوز 1 لتر.',
  },
  {
    id: 'seg-retry-1',
    title: 'حظ أوفر المرة القادمة',
    wheelLabelTop: 'حظ أوفر',
    wheelLabelBottom: 'جرب مجدداً',
    kind: 'retry',
    weight: 20,
    fill: '#E2E8F0',
    textColor: '#0F4C5C',
    description: 'لم يحالفك الحظ هذه المرة! يمكنك المحاولة مرة أخرى لفرصة ربح منتج أو نقاط.',
  },
  {
    id: 'seg-hawa',
    title: 'مكرونة حواء خالية جلوتين',
    wheelLabelTop: 'منتج مجاني',
    wheelLabelBottom: 'مكرونة حواء',
    kind: 'product',
    productId: 'prod-hawa-corn-pasta',
    weight: 14,
    fill: '#FF5E1A',
    textColor: '#FFFFFF',
    description: 'هدية مجانية (0 ج.م): مكرونة حواء بالذرة الذهبية الخالية من الجلوتين والبيض.',
  },
  {
    id: 'seg-pts-40',
    title: '+40 نقطة صحة',
    wheelLabelTop: '+40 نقطة',
    wheelLabelBottom: 'رصيد فوري',
    kind: 'points',
    points: 40,
    weight: 16,
    fill: '#059669',
    textColor: '#FFFFFF',
    description: 'مبروك! تمت إضافة 40 نقطة صحة فورية إلى رصيد كرت نقاطك.',
  },
  {
    id: 'seg-lipton',
    title: 'شاي ليبتون أخضر بالنعناع',
    wheelLabelTop: 'منتج مجاني',
    wheelLabelBottom: 'شاي ليبتون',
    kind: 'product',
    productId: 'prod-lipton-green-mint',
    weight: 12,
    fill: '#135E6E',
    textColor: '#FFFFFF',
    description: 'هدية مجانية (0 ج.م): شاي ليبتون أخضر بالنعناع الطبيعي المنعش 25 فتلة.',
  },
  {
    id: 'seg-retry-2',
    title: 'حظ أوفر المرة القادمة',
    wheelLabelTop: 'حظ أوفر',
    wheelLabelBottom: 'لف مجدداً',
    kind: 'retry',
    weight: 18,
    fill: '#F1F5F9',
    textColor: '#334155',
    description: 'حظ أوفر! استمر في لف العجلة للفوز بهدايا جلاكسي والمراعي وحواء وليبتون.',
  },
  {
    id: 'seg-galaxy',
    title: 'جلاكسي دارك 70%',
    wheelLabelTop: 'منتج مجاني',
    wheelLabelBottom: 'جلاكسي دارك',
    kind: 'product',
    productId: 'prod-galaxy-dark',
    weight: 10,
    fill: '#FF8A00',
    textColor: '#FFFFFF',
    description: 'هدية مجانية (0 ج.م): جلاكسي ريتش فيلفيت شوكولاتة داكنة 70% كاكاو.',
  },
  {
    id: 'seg-pts-75',
    title: '+75 نقطة ذهبية',
    wheelLabelTop: '+75 نقطة',
    wheelLabelBottom: 'مكافأة ذهبية',
    kind: 'points',
    points: 75,
    weight: 10,
    fill: '#0D9488',
    textColor: '#FFFFFF',
    description: 'جائزة كبرى! تمت إضافة 75 نقطة صحة ذهبية فوراً إلى حسابك.',
  },
];

const DAILY_FREE_SPINS = 3;
const EXTRA_SPIN_COST = 25;

interface LoyaltySpinWheelProps {
  profile: FamilyProfile;
  healthPoints: number;
  onPointsEarned: (points: number, reason: string) => void;
  onAddToCart: (product: Product) => void;
}

type WheelPhase = 'IDLE' | 'SPINNING' | 'RESULT';

interface SpinHistoryItem {
  id: string;
  label: string;
  kind: 'product' | 'points' | 'retry';
}

function getTodayKey(profileId: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `hm_wheel_free_count_${profileId}_${y}-${m}-${d}`;
}

function readTodayFreeSpinsUsed(profileId: string): number {
  try {
    const raw = window.localStorage.getItem(getTodayKey(profileId));
    if (!raw) return 0;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? Math.min(DAILY_FREE_SPINS, n) : 0;
  } catch {
    return 0;
  }
}

function playSpinTone(kind: 'tick' | 'win' | 'retry') {
  if (!isHapticSoundEnabled() || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.06, now + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.24);
      });
    } else {
      [340, 270].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.05, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.18);
      });
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context errors
  }
}

export function LoyaltySpinWheel({
  profile,
  healthPoints,
  onPointsEarned,
  onAddToCart,
}: LoyaltySpinWheelProps) {
  const [phase, setPhase] = useState<WheelPhase>('IDLE');
  const [rotation, setRotation] = useState(0);
  const [outcome, setOutcome] = useState<WheelSegment | null>(null);
  const [claimedGiftIds, setClaimedGiftIds] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);
  const [freeSpinsUsedToday, setFreeSpinsUsedToday] = useState<number>(() =>
    readTodayFreeSpinsUsed(profile.id)
  );

  const spinTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFreeSpinsUsedToday(readTodayFreeSpinsUsed(profile.id));
  }, [profile.id]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      if (tickTimerRef.current) window.clearInterval(tickTimerRef.current);
    };
  }, []);

  const remainingFreeSpins = Math.max(0, DAILY_FREE_SPINS - freeSpinsUsedToday);
  const hasFreeSpin = remainingFreeSpins > 0;
  const canSpin = phase !== 'SPINNING' && (hasFreeSpin || healthPoints >= EXTRA_SPIN_COST);

  const sliceAngle = 360 / WHEEL_SEGMENTS.length;
  const cx = 160;
  const cy = 160;
  const radius = 142;

  const segmentPaths = useMemo(() => {
    return WHEEL_SEGMENTS.map((seg, i) => {
      const startDeg = i * sliceAngle;
      const endDeg = (i + 1) * sliceAngle;
      const midDeg = startDeg + sliceAngle / 2;

      const radStart = (startDeg * Math.PI) / 180;
      const radEnd = (endDeg * Math.PI) / 180;

      const x1 = cx + radius * Math.sin(radStart);
      const y1 = cy - radius * Math.cos(radStart);
      const x2 = cx + radius * Math.sin(radEnd);
      const y2 = cy - radius * Math.cos(radEnd);

      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      return { seg, d, midDeg };
    });
  }, [sliceAngle]);

  const pickWeightedIndex = () => {
    const totalWeight = WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
      r -= WHEEL_SEGMENTS[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  };

  const handleSpin = () => {
    if (!canSpin) return;

    playHapticFeedback('tap');
    setOutcome(null);
    setPhase('SPINNING');

    if (hasFreeSpin) {
      const nextUsed = Math.min(DAILY_FREE_SPINS, freeSpinsUsedToday + 1);
      setFreeSpinsUsedToday(nextUsed);
      try {
        window.localStorage.setItem(getTodayKey(profile.id), String(nextUsed));
      } catch {
        // Ignore storage error
      }
    } else {
      onPointsEarned(-EXTRA_SPIN_COST, 'لفة إضافية في عجلة الحظ');
    }

    const winningIndex = pickWeightedIndex();
    const winner = WHEEL_SEGMENTS[winningIndex];
    const centerAngle = winningIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * 20; // Stays cleanly inside [-10, +10] of slice center
    const desiredMod = (360 - centerAngle + jitter + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = rotation + 5 * 360 + delta;

    setRotation(nextRotation);

    let ticks = 0;
    if (tickTimerRef.current) window.clearInterval(tickTimerRef.current);
    tickTimerRef.current = window.setInterval(() => {
      ticks += 1;
      playSpinTone('tick');
      if (ticks >= 16 && tickTimerRef.current) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
    }, 220);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const durationMs = reducedMotion ? 250 : 4250;

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      if (tickTimerRef.current) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      setPhase('RESULT');
      setOutcome(winner);
      setClaimedGiftIds((prev) => ({ ...prev, [winner.id]: false }));
      setHistory((prev) => [
        { id: `spin-${Date.now()}`, label: winner.title, kind: winner.kind },
        ...prev.slice(0, 4),
      ]);

      if (winner.kind === 'points' && winner.points) {
        onPointsEarned(winner.points, `جائزة عجلة الحظ: ${winner.title}`);
        playHapticFeedback('success');
        playSpinTone('win');
      } else if (winner.kind === 'product') {
        playHapticFeedback('success');
        playSpinTone('win');
      } else {
        playHapticFeedback('alert');
        playSpinTone('retry');
      }
    }, durationMs);
  };

  const wonProduct = useMemo(() => {
    if (!outcome?.productId) return null;
    return PRODUCTS_CATALOG.find((p) => p.id === outcome.productId) || null;
  }, [outcome]);

  const handleClaimWonProduct = () => {
    if (!wonProduct || !outcome) return;
    playHapticFeedback('success');
    onAddToCart({
      ...wonProduct,
      priceEgp: 0,
      name: `${wonProduct.name} (هدية عجلة الحظ)`,
    });
    setClaimedGiftIds((prev) => ({ ...prev, [outcome.id]: true }));
  };

  return (
    <div className="mt-5 pt-5 border-t border-white/15">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Wheel Interactive Stage */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center">
          <div className="relative w-full max-w-[300px] aspect-square flex items-center justify-center">
            {/* Top Fixed Pointer */}
            <div
              className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 drop-shadow-md"
              aria-hidden="true"
            >
              <svg width="28" height="28" viewBox="0 0 28 28">
                <polygon
                  points="14,26 2,4 26,4"
                  fill="#FBBF24"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                />
              </svg>
            </div>

            {/* Outer Rim Shadow */}
            <div className="w-[280px] h-[280px] sm:w-[296px] sm:h-[296px] rounded-full p-2 bg-gradient-to-br from-amber-300 via-orange-400 to-teal-300 shadow-[0_14px_38px_rgba(0,0,0,0.4)]">
              <div className="w-full h-full rounded-full overflow-hidden bg-white relative">
                <svg
                  viewBox="0 0 320 320"
                  className="w-full h-full"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition:
                      phase === 'SPINNING'
                        ? 'transform 4.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                        : 'none',
                  }}
                  aria-label="عجلة الحظ لبطاقة نقاط صحتي"
                >
                  {segmentPaths.map(({ seg, d, midDeg }) => (
                    <g key={seg.id}>
                      <path
                        d={d}
                        fill={seg.fill}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <g transform={`rotate(${midDeg} ${cx} ${cy})`}>
                        <text
                          x={cx}
                          y={54}
                          textAnchor="middle"
                          fill={seg.textColor}
                          fontSize="11.5"
                          fontWeight="800"
                          fontFamily="Cairo, Plus Jakarta Sans, sans-serif"
                        >
                          {seg.wheelLabelTop}
                        </text>
                        <text
                          x={cx}
                          y={71}
                          textAnchor="middle"
                          fill={seg.textColor}
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="Cairo, Plus Jakarta Sans, sans-serif"
                          opacity="0.95"
                        >
                          {seg.wheelLabelBottom}
                        </text>
                      </g>
                    </g>
                  ))}

                  {/* Center Hub Circle */}
                  <circle cx={cx} cy={cy} r="28" fill="#FFFFFF" stroke="#FF5E1A" strokeWidth="4" />
                </svg>

                {/* Center Spin Trigger */}
                <button
                  type="button"
                  disabled={!canSpin}
                  onClick={handleSpin}
                  aria-label="تدوير عجلة الحظ"
                  className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center font-display text-xs font-extrabold transition-transform ${
                    canSpin
                      ? 'bg-gradient-to-br from-[#FF5E1A] to-[#FF9500] text-white shadow-md hover:scale-105 active:scale-95 cursor-pointer'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {phase === 'SPINNING' ? '...' : 'لف'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Game Controls & Result Panel */}
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                <Gift className="w-4 h-4" />
                <span>لعبة عجلة الحظ · كرت نقاط صحتي</span>
              </span>
              <span className="text-xs font-bold text-teal-100 tabular-nums">
                {hasFreeSpin
                  ? `${remainingFreeSpins} من ${DAILY_FREE_SPINS} لفات مجانية هدية اليوم`
                  : `انتهت الـ 3 لفات المجانية اليوم · لفة إضافية: ${EXTRA_SPIN_COST} نقطة`}
              </span>
            </div>
            <h4 className="font-display text-lg font-extrabold text-white">
              لف العجلة 3 مرات مجاناً كل يوم واكسب هدايا أو نقاط!
            </h4>
            <p className="text-xs text-teal-100/90 leading-relaxed">
              تتضمن العجلة هدايا مجانية من المراعي، مكرونة حواء، شاي ليبتون، وشوكولاتة جلاكسي، أو نقاط صحة إضافية، أو حظ أوفر المرة القادمة.
            </p>
          </div>

          {/* Action Spin Button */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!canSpin}
              onClick={handleSpin}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold transition-all min-h-[44px] ${
                canSpin
                  ? 'bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] text-white shadow-[0_10px_24px_-8px_rgba(255,94,26,0.55)] hover:-translate-y-0.5 active:scale-[0.97]'
                  : 'bg-white/10 text-white/50 cursor-not-allowed'
              }`}
            >
              <RotateCcw className={`w-4 h-4 ${phase === 'SPINNING' ? 'animate-spin' : ''}`} />
              <span>
                {phase === 'SPINNING'
                  ? 'جاري لف العجلة...'
                  : hasFreeSpin
                    ? `لف العجلة مجاناً الآن (متبقي ${remainingFreeSpins} من 3)`
                    : healthPoints >= EXTRA_SPIN_COST
                      ? `لف مرة أخرى (-${EXTRA_SPIN_COST} نقطة)`
                      : `تحتاج ${EXTRA_SPIN_COST} نقطة للف`}
              </span>
            </button>

            <span className="text-xs font-mono text-amber-200 tabular-nums">
              رصيدك: {healthPoints} نقطة
            </span>
          </div>

          {/* Outcome Display */}
          {outcome && phase === 'RESULT' && (
            <div
              role="status"
              className={`rounded-2xl p-4 border space-y-3 ${
                outcome.kind === 'retry'
                  ? 'bg-white/10 border-white/25 text-white'
                  : 'bg-white text-slate-900 border-amber-300 shadow-md'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div
                    className={`flex items-center gap-1.5 text-xs font-extrabold ${
                      outcome.kind === 'retry' ? 'text-amber-200' : 'text-[#FF5E1A]'
                    }`}
                  >
                    {outcome.kind === 'points' ? (
                      <Award className="w-4 h-4" />
                    ) : outcome.kind === 'product' ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span>
                      {outcome.kind === 'retry'
                        ? 'نتيجة اللفة'
                        : outcome.kind === 'points'
                          ? 'مبروك رصيد النقاط!'
                          : 'مبروك فزت بمنتج مجاني!'}
                    </span>
                  </div>
                  <h5
                    className={`font-display text-base font-extrabold mt-0.5 ${
                      outcome.kind === 'retry' ? 'text-white' : 'text-[#0F4C5C]'
                    }`}
                  >
                    {outcome.title}
                  </h5>
                </div>
              </div>

              <p
                className={`text-xs leading-relaxed ${
                  outcome.kind === 'retry' ? 'text-teal-100' : 'text-slate-600'
                }`}
              >
                {outcome.description}
              </p>

              {wonProduct && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-orange-100">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {wonProduct.image && (
                      <img
                        src={wonProduct.image}
                        alt={wonProduct.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover shrink-0 bg-orange-50"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F4C5C] truncate">
                        {wonProduct.name}
                      </p>
                      <p className="text-[11px] font-bold text-[#059669]">
                        السعر: 0 ج.م (هدية)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(claimedGiftIds[outcome.id])}
                    onClick={handleClaimWonProduct}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[38px] transition-all ${
                      claimedGiftIds[outcome.id]
                        ? 'bg-emerald-100 text-emerald-800 cursor-default'
                        : 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white hover:from-[#E64D0D] hover:to-[#F57C00]'
                    }`}
                  >
                    {claimedGiftIds[outcome.id] ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>تمت الإضافة للسلة</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>أضف الجائزة للسلة</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Recent Spins */}
          {history.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-teal-200">آخر نتائجك في عجلة الحظ</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-teal-100/90">
                {history.map((item, idx) => (
                  <span key={item.id}>
                    {idx > 0 && <span className="ml-2 text-white/40">·</span>}
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
