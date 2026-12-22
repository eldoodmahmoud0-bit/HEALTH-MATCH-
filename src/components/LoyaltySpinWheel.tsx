import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, Coins, Gift, RotateCcw, ShoppingBag, Sparkles, Trophy } from 'lucide-react';
import { PRODUCTS_CATALOG } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import type { FamilyProfile, Product } from '../types/healthMatch';
import { isHapticSoundEnabled, playHapticFeedback } from '../utils/haptics';
import { ProductStudioImage } from './ProductStudioImage';

interface WheelSegment {
  id: string;
  title: string;
  wheelLabelTop: string;
  wheelLabelBottom: string;
  kind: 'product' | 'points' | 'retry';
  productId?: string;
  points?: number;
  weight: number;
  gradStart: string;
  gradEnd: string;
  textColor: string;
  badgeBg: string;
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
    gradStart: '#136D82',
    gradEnd: '#093440',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.16)',
    description: 'هدية مجانية: المراعي حليب طازج خالي من اللاكتوز 1 لتر.',
  },
  {
    id: 'seg-retry-1',
    title: 'حظ أوفر المرة القادمة',
    wheelLabelTop: 'حظ أوفر',
    wheelLabelBottom: 'جرب مجدداً',
    kind: 'retry',
    weight: 20,
    gradStart: '#F8FAFC',
    gradEnd: '#CBD5E1',
    textColor: '#0f2f4f',
    badgeBg: 'rgba(15,47,79,0.1)',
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
    gradStart: '#FF7624',
    gradEnd: '#C83E06',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.18)',
    description: 'هدية مجانية: مكرونة حواء بالذرة الذهبية الخالية من الجلوتين والبيض.',
  },
  {
    id: 'seg-pts-40',
    title: '+40 نقطة صحة',
    wheelLabelTop: '+40 نقطة',
    wheelLabelBottom: 'رصيد فوري',
    kind: 'points',
    points: 40,
    weight: 16,
    gradStart: '#10B981',
    gradEnd: '#046C4E',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.18)',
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
    gradStart: '#1D7874',
    gradEnd: '#0C3B38',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.16)',
    description: 'هدية مجانية: شاي ليبتون أخضر بالنعناع الطبيعي المنعش 25 فتلة.',
  },
  {
    id: 'seg-retry-2',
    title: 'حظ أوفر المرة القادمة',
    wheelLabelTop: 'حظ أوفر',
    wheelLabelBottom: 'لف مجدداً',
    kind: 'retry',
    weight: 18,
    gradStart: '#F1F5F9',
    gradEnd: '#CBD5E1',
    textColor: '#1E293B',
    badgeBg: 'rgba(30,41,59,0.09)',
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
    gradStart: '#F59E0B',
    gradEnd: '#B45309',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.2)',
    description: 'هدية مجانية: جلاكسي ريتش فيلفيت شوكولاتة داكنة 70% كاكاو.',
  },
  {
    id: 'seg-pts-75',
    title: '+75 نقطة ذهبية',
    wheelLabelTop: '+75 نقطة',
    wheelLabelBottom: 'جائزة كبرى',
    kind: 'points',
    points: 75,
    weight: 10,
    gradStart: '#D4AF37',
    gradEnd: '#854D0E',
    textColor: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.22)',
    description: 'جائزة كبرى! تمت إضافة 75 نقطة صحة ذهبية فوراً إلى حسابك.',
  },
];

const SEGMENT_EN_MAP: Record<
  string,
  { title: string; wheelLabelTop: string; wheelLabelBottom: string; description: string }
> = {
  'seg-almarai': {
    title: 'Almarai Lactose-Free Milk',
    wheelLabelTop: 'Free Gift',
    wheelLabelBottom: 'Almarai Milk',
    description: 'Free gift: Almarai Fresh Lactose-Free Milk 1L.',
  },
  'seg-retry-1': {
    title: 'Better Luck Next Time',
    wheelLabelTop: 'Try Again',
    wheelLabelBottom: 'Spin More',
    description: 'No prize on this spin! Try again to win a free product or health points.',
  },
  'seg-hawa': {
    title: 'Hawa Gluten-Free Pasta',
    wheelLabelTop: 'Free Gift',
    wheelLabelBottom: 'Hawa Pasta',
    description: 'Free gift: Hawa Golden Corn Gluten-Free & Egg-Free Pasta.',
  },
  'seg-pts-40': {
    title: '+40 Health Points',
    wheelLabelTop: '+40 PTS',
    wheelLabelBottom: 'Instant Win',
    description: 'Congrats! 40 health points were instantly credited to your loyalty balance.',
  },
  'seg-lipton': {
    title: 'Lipton Green Tea Mint',
    wheelLabelTop: 'Free Gift',
    wheelLabelBottom: 'Lipton Mint',
    description: 'Free gift: Lipton Natural Green Tea with Mint 25 Bags.',
  },
  'seg-retry-2': {
    title: 'Better Luck Next Time',
    wheelLabelTop: 'Try Again',
    wheelLabelBottom: 'Next Spin',
    description: 'Almost there! Spin again for Galaxy, Almarai, Hawa, or Lipton gifts.',
  },
  'seg-galaxy': {
    title: 'Galaxy Dark 70% Chocolate',
    wheelLabelTop: 'Free Gift',
    wheelLabelBottom: 'Galaxy 70%',
    description: 'Free gift: Galaxy Rich Velvet 70% Dark Cocoa Bar.',
  },
  'seg-pts-75': {
    title: '+75 Golden Points',
    wheelLabelTop: '+75 PTS',
    wheelLabelBottom: 'Grand Prize',
    description: 'Grand prize! 75 golden health points were added instantly to your account.',
  },
};

const DAILY_FREE_SPINS = 3;
const EXTRA_SPIN_COST = 25;
const RIM_BULBS = Array.from({ length: 24 }, (_, idx) => idx * 15);
const DECELERATION_TICK_OFFSETS_MS = [
  75, 155, 245, 345, 455, 580, 725, 890, 1080, 1295, 1545, 1835, 2175, 2575, 3045, 3590,
];

const CONFETTI_SPARKS = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = 118 + (idx % 3) * 26;
  return {
    id: idx,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    color: idx % 3 === 0 ? '#FCD34D' : idx % 3 === 1 ? '#0ea5e9' : '#34D399',
    size: idx % 2 === 0 ? 8 : 6,
  };
});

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

function playSpinTone(kind: 'tick' | 'win' | 'retry', pitchStep = 0) {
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
      osc.type = 'triangle';
      const freq = Math.max(460, 860 - pitchStep * 22);
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.065, now + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.26);
      });
    } else {
      [340, 270].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.045, now + i * 0.11);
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
  const { t, language } = useI18n();
  const isAr = language === 'ar';
  const [phase, setPhase] = useState<WheelPhase>('IDLE');
  const [rotation, setRotation] = useState(0);
  const [outcome, setOutcome] = useState<WheelSegment | null>(null);
  const [claimedGiftIds, setClaimedGiftIds] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);
  const [pointerKick, setPointerKick] = useState(false);
  const [bulbPulsePhase, setBulbPulsePhase] = useState(0);
  const [freeSpinsUsedToday, setFreeSpinsUsedToday] = useState<number>(() =>
    readTodayFreeSpinsUsed(profile.id)
  );

  const spinTimerRef = useRef<number | null>(null);
  const tickTimersRef = useRef<number[]>([]);
  const kickResetRef = useRef<number | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    setFreeSpinsUsedToday(readTodayFreeSpinsUsed(profile.id));
  }, [profile.id]);

  // Subtle rim marquee chase during spin
  useEffect(() => {
    if (prefersReducedMotion || phase !== 'SPINNING') return;
    const interval = window.setInterval(() => {
      setBulbPulsePhase((p) => (p + 1) % 3);
    }, 180);
    return () => window.clearInterval(interval);
  }, [phase, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      if (kickResetRef.current) window.clearTimeout(kickResetRef.current);
      tickTimersRef.current.forEach((id) => window.clearTimeout(id));
      tickTimersRef.current = [];
    };
  }, []);

  const remainingFreeSpins = Math.max(0, DAILY_FREE_SPINS - freeSpinsUsedToday);
  const hasFreeSpin = remainingFreeSpins > 0;
  const canSpin = phase !== 'SPINNING' && (hasFreeSpin || healthPoints >= EXTRA_SPIN_COST);

  const sliceAngle = 360 / WHEEL_SEGMENTS.length;
  const cx = 180;
  const cy = 180;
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

      // Divider pin at segment boundary
      const pinX = cx + 143 * Math.sin(radStart);
      const pinY = cy - 143 * Math.cos(radStart);

      return { seg, d, midDeg, pinX, pinY };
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

  const clearTickTimers = () => {
    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];
    if (kickResetRef.current) {
      window.clearTimeout(kickResetRef.current);
      kickResetRef.current = null;
    }
  };

  const handleSpin = () => {
    if (!canSpin) return;

    playHapticFeedback('tap');
    setOutcome(null);
    setPhase('SPINNING');
    clearTickTimers();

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
    const jitter = (Math.random() - 0.5) * 18;
    const desiredMod = (360 - centerAngle + jitter + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const nextRotation = rotation + 6 * 360 + delta;

    setRotation(nextRotation);

    if (!prefersReducedMotion) {
      DECELERATION_TICK_OFFSETS_MS.forEach((delayMs, idx) => {
        const tId = window.setTimeout(() => {
          playSpinTone('tick', idx);
          setPointerKick(true);
          if (kickResetRef.current) window.clearTimeout(kickResetRef.current);
          kickResetRef.current = window.setTimeout(() => setPointerKick(false), 75);
        }, delayMs);
        tickTimersRef.current.push(tId);
      });
    }

    const durationMs = prefersReducedMotion ? 220 : 4450;

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      clearTickTimers();
      setPointerKick(false);
      setPhase('RESULT');
      setOutcome(winner);
      setClaimedGiftIds((prev) => ({ ...prev, [winner.id]: false }));
      const localizedTitle = isAr ? winner.title : SEGMENT_EN_MAP[winner.id]?.title || winner.title;
      setHistory((prev) => [
        { id: `spin-${Date.now()}`, label: localizedTitle, kind: winner.kind },
        ...prev.slice(0, 4),
      ]);

      if (winner.kind === 'points' && winner.points) {
        onPointsEarned(
          winner.points,
          isAr ? `جائزة عجلة الحظ: ${winner.title}` : `Lucky Wheel Prize: ${localizedTitle}`
        );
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
      name: `${wonProduct.name} (${isAr ? 'هدية عجلة الحظ' : 'Lucky Wheel Gift'})`,
    });
    setClaimedGiftIds((prev) => ({ ...prev, [outcome.id]: true }));
  };

  const featuredPrizes = useMemo(
    () => WHEEL_SEGMENTS.filter((seg) => seg.kind !== 'retry'),
    []
  );

  return (
    <div className="mt-6 pt-6 border-t border-amber-300/25">
      <div className="rounded-[28px] border border-amber-300/30 bg-gradient-to-br from-[#0b2440] via-[#0B3D4A] to-[#0e1830] p-4 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_24px_48px_-20px_rgba(0,0,0,0.65)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          {/* Precision Architectural Wheel Stage */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center relative py-2">
            {/* Ambient Stage Backlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.22)_0%,rgba(16,185,129,0.12)_48%,transparent_72%)] blur-xl"
            />

            <div className="relative w-full max-w-[336px] aspect-square flex items-center justify-center">
              {/* Win Confetti Burst (GPU transform + opacity only) */}
              {phase === 'RESULT' && outcome && outcome.kind !== 'retry' && !prefersReducedMotion && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
                >
                  {CONFETTI_SPARKS.map((spark) => (
                    <motion.span
                      key={`${outcome.id}-${history[0]?.id || 'win'}-${spark.id}`}
                      initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                      animate={{ opacity: 0, x: spark.tx, y: spark.ty, scale: 1.15 }}
                      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        width: spark.size,
                        height: spark.size,
                        backgroundColor: spark.color,
                      }}
                      className="absolute rounded-full"
                    />
                  ))}
                </div>
              )}

              {/* Sculpted Gold & Crimson Clapper Pointer (Top 12 o'clock) */}
              <div
                aria-hidden="true"
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 origin-top transition-transform duration-75"
                style={{
                  transform: `translateX(-50%) rotate(${pointerKick ? -14 : 0}deg)`,
                }}
              >
                <svg width="40" height="44" viewBox="0 0 40 44" className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]">
                  <defs>
                    <linearGradient id="hmPointerGold" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FEF3C7" />
                      <stop offset="45%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#B45309" />
                    </linearGradient>
                    <linearGradient id="hmPointerCore" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#0ea5e9" />
                      <stop offset="100%" stopColor="#C2410C" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M20 42 L6 14 C4 8 10 2 20 2 C30 2 36 8 34 14 Z"
                    fill="url(#hmPointerGold)"
                    stroke="#FFFBEB"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M20 35 L11 14 C10 10 14 6 20 6 C26 6 30 10 29 14 Z"
                    fill="url(#hmPointerCore)"
                  />
                  <circle cx="20" cy="13" r="4" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.2" />
                </svg>
              </div>

              {/* Architectural SVG Wheel Assembly */}
              <div className="relative w-[304px] h-[304px] sm:w-[328px] sm:h-[328px] rounded-full shadow-[0_24px_54px_rgba(0,0,0,0.65)]">
                <svg
                  viewBox="0 0 360 360"
                  className="w-full h-full"
                  aria-label="عجلة الحظ الفاخرة لبطاقة نقاط صحتي"
                >
                  <defs>
                    {/* Machined Gold Outer Ring */}
                    <linearGradient id="hmBezelGold" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="28%" stopColor="#D4AF37" />
                      <stop offset="55%" stopColor="#78350F" />
                      <stop offset="80%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#FEF3C7" />
                    </linearGradient>

                    {/* Recessed Inner Shadow Overlay */}
                    <radialGradient id="hmInnerShadow" cx="50%" cy="50%" r="50%">
                      <stop offset="72%" stopColor="rgba(0,0,0,0)" />
                      <stop offset="94%" stopColor="rgba(0,0,0,0.22)" />
                      <stop offset="100%" stopColor="rgba(0,0,0,0.45)" />
                    </radialGradient>

                    {/* Subtle Top Specular Glass Arc */}
                    <linearGradient id="hmGlassSheen" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.24)" />
                      <stop offset="45%" stopColor="rgba(255,255,255,0.03)" />
                      <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                    </linearGradient>

                    {/* Segment Gradients */}
                    {WHEEL_SEGMENTS.map((seg) => (
                      <linearGradient
                        key={`grad-${seg.id}`}
                        id={`grad-${seg.id}`}
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor={seg.gradStart} />
                        <stop offset="100%" stopColor={seg.gradEnd} />
                      </linearGradient>
                    ))}
                  </defs>

                  {/* Outer Metallic Gold Bezel */}
                  <circle cx={cx} cy={cy} r="176" fill="url(#hmBezelGold)" />
                  <circle cx={cx} cy={cy} r="168" fill="#0f1a33" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r="146"
                    fill="none"
                    stroke="url(#hmBezelGold)"
                    strokeWidth="3"
                  />

                  {/* 24 Rim Marquee Bulbs / Pins */}
                  {RIM_BULBS.map((deg, idx) => {
                    const rad = (deg * Math.PI) / 180;
                    const bx = cx + 157 * Math.sin(rad);
                    const by = cy - 157 * Math.cos(rad);
                    const isLit =
                      phase === 'SPINNING'
                        ? idx % 3 === bulbPulsePhase
                        : phase === 'RESULT' && outcome?.kind !== 'retry'
                          ? idx % 2 === 0
                          : idx % 2 === 0;
                    return (
                      <g key={`bulb-${deg}`}>
                        <circle
                          cx={bx}
                          cy={by}
                          r={isLit ? 4 : 3}
                          fill={isLit ? '#FEF08A' : '#B45309'}
                          opacity={isLit ? 1 : 0.65}
                        />
                        {isLit && (
                          <circle
                            cx={bx}
                            cy={by}
                            r="6.2"
                            fill="#FDE047"
                            opacity="0.22"
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Rotating Disc Group */}
                  <g
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transformOrigin: `${cx}px ${cy}px`,
                      transition:
                        phase === 'SPINNING'
                          ? 'transform 4.4s cubic-bezier(0.12, 0.85, 0.18, 1)'
                          : 'none',
                    }}
                  >
                    {segmentPaths.map(({ seg, d, midDeg, pinX, pinY }) => (
                      <g key={seg.id}>
                        <path
                          d={d}
                          fill={`url(#grad-${seg.id})`}
                          stroke="#FEF3C7"
                          strokeWidth="1.4"
                        />

                        {/* Segment Label + Emblem Oriented Along Radius */}
                        <g transform={`rotate(${midDeg} ${cx} ${cy})`}>
                          {/* Emblem Crest */}
                          <circle cx={cx} cy={66} r="13" fill={seg.badgeBg} />
                          {seg.kind === 'product' && (
                            <g
                              transform={`translate(${cx - 6}, 60)`}
                              fill="none"
                              stroke={seg.textColor}
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect x="1.5" y="4.5" width="9" height="6.5" rx="1" />
                              <path d="M1 4.5h10M6 4.5V11M4 4.5C3 4.5 2.5 3.3 3.3 2.5C4.1 1.7 5.5 2.7 6 4.5C6.5 2.7 7.9 1.7 8.7 2.5C9.5 3.3 9 4.5 8 4.5" />
                            </g>
                          )}
                          {seg.kind === 'points' && (
                            <path
                              d={`M${cx} 59 L${cx + 2.2} 63.6 L${cx + 7.2} 64.3 L${cx + 3.6} 67.8 L${cx + 4.4} 72.8 L${cx} 70.4 L${cx - 4.4} 72.8 L${cx - 3.6} 67.8 L${cx - 7.2} 64.3 L${cx - 2.2} 63.6 Z`}
                              fill="#FEF08A"
                            />
                          )}
                          {seg.kind === 'retry' && (
                            <g
                              transform={`translate(${cx - 6}, 60)`}
                              fill="none"
                              stroke={seg.textColor}
                              strokeWidth="1.6"
                              strokeLinecap="round"
                            >
                              <path d="M2 5.5A4.5 4.5 0 0 1 10 4.5M10 2.5v2.5H7.5" />
                              <path d="M10 7A4.5 4.5 0 0 1 2 8M2 10V7.5h2.5" />
                            </g>
                          )}

                          {/* Segment Typography */}
                          <text
                            x={cx}
                            y={96}
                            textAnchor="middle"
                            fill={seg.textColor}
                            fontSize="11.5"
                            fontWeight="800"
                            fontFamily="Cairo, Plus Jakarta Sans, sans-serif"
                          >
                            {isAr ? seg.wheelLabelTop : SEGMENT_EN_MAP[seg.id]?.wheelLabelTop || seg.wheelLabelTop}
                          </text>
                          <text
                            x={cx}
                            y={113}
                            textAnchor="middle"
                            fill={seg.textColor}
                            fontSize="10"
                            fontWeight="700"
                            fontFamily="Cairo, Plus Jakarta Sans, sans-serif"
                            opacity="0.94"
                          >
                            {isAr
                              ? seg.wheelLabelBottom
                              : SEGMENT_EN_MAP[seg.id]?.wheelLabelBottom || seg.wheelLabelBottom}
                          </text>
                        </g>

                        {/* Brass Divider Pin */}
                        <circle
                          cx={pinX}
                          cy={pinY}
                          r="3.2"
                          fill="#FEF08A"
                          stroke="#78350F"
                          strokeWidth="1"
                        />
                      </g>
                    ))}
                  </g>

                  {/* Non-rotating Inner Recessed Depth + Top Specular Sheen */}
                  <circle cx={cx} cy={cy} r="142" fill="url(#hmInnerShadow)" pointerEvents="none" />
                  <path
                    d="M 54 130 A 136 136 0 0 1 306 130 A 160 110 0 0 0 54 130 Z"
                    fill="url(#hmGlassSheen)"
                    pointerEvents="none"
                  />

                  {/* Center Hub Housing */}
                  <circle cx={cx} cy={cy} r="34" fill="url(#hmBezelGold)" />
                  <circle cx={cx} cy={cy} r="29" fill="#072D38" stroke="#FEF08A" strokeWidth="1.5" />
                </svg>

                {/* Center Tactile Spin Medallion Button */}
                <button
                  type="button"
                  disabled={!canSpin}
                  onClick={handleSpin}
                  aria-label={t.loyalty.spinBtn}
                  className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center font-display transition-transform focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    canSpin
                      ? 'bg-gradient-to-br from-[#0ea5e9] via-[#0891b2] to-[#D9480F] text-white shadow-[0_6px_16px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:scale-105 active:scale-95 cursor-pointer'
                      : 'bg-slate-600/80 text-slate-200 cursor-not-allowed'
                  }`}
                >
                  <span className="text-xs font-extrabold leading-none">
                    {phase === 'SPINNING' ? '...' : isAr ? 'لف' : 'SPIN'}
                  </span>
                  {phase !== 'SPINNING' && (
                    <span className="text-[9px] font-bold text-amber-100 mt-0.5 leading-none">
                      {isAr ? 'الآن' : 'NOW'}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Grounding Stage Pedestal */}
            <div
              aria-hidden="true"
              className="w-40 h-3 rounded-full bg-gradient-to-r from-transparent via-amber-300/35 to-transparent blur-[1px] -mt-1"
            />
          </div>

          {/* Right Companion Game HUD & Prize Stage */}
          <div className="lg:col-span-6 space-y-4">
            {/* Title + 3 Daily Free Spin Tokens */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>{t.loyalty.spinWheelTitle}</span>
                </div>
                <h4 className="font-display text-lg sm:text-xl font-extrabold text-white text-balance">
                  {isAr
                    ? 'جرّب حظك واكسب هدايا مجانية أو نقاط فورية'
                    : 'Spin to win free allergy-safe gifts or instant health points'}
                </h4>
              </div>

              {/* 3 Daily Free Spin Tokens */}
              <div
                aria-label={
                  isAr
                    ? `اللفات المجانية المتبقية اليوم ${remainingFreeSpins} من ${DAILY_FREE_SPINS}`
                    : `Daily free spins left ${remainingFreeSpins} of ${DAILY_FREE_SPINS}`
                }
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2"
              >
                <div className="flex items-center gap-1">
                  {Array.from({ length: DAILY_FREE_SPINS }, (_, idx) => {
                    const activeToken = idx < remainingFreeSpins;
                    return (
                      <span
                        key={idx}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-mono font-extrabold tabular-nums transition-colors ${
                          activeToken
                            ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#0e1830] shadow-sm'
                            : 'bg-white/10 text-white/35'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    );
                  })}
                </div>
                <span className="text-[11px] font-bold text-slate-100 tabular-nums whitespace-nowrap">
                  {hasFreeSpin
                    ? isAr
                      ? `${remainingFreeSpins}/${DAILY_FREE_SPINS} مجاناً`
                      : `${remainingFreeSpins}/${DAILY_FREE_SPINS} Free`
                    : `${EXTRA_SPIN_COST} ${t.common.points}`}
                </span>
              </div>
            </div>

            {/* Featured Prizes Inside the Wheel */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {featuredPrizes.map((prize) => {
                const isWinner = phase === 'RESULT' && outcome?.id === prize.id;
                const enSeg = SEGMENT_EN_MAP[prize.id];
                return (
                  <div
                    key={`legend-${prize.id}`}
                    className={`rounded-xl border px-2.5 py-2 transition-colors ${
                      isWinner
                        ? 'border-amber-300 bg-amber-400/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-100/90'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-300">
                      {prize.kind === 'points' ? (
                        <Coins className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {isAr ? prize.wheelLabelTop : enSeg?.wheelLabelTop || prize.wheelLabelTop}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold truncate mt-0.5">
                      {isAr ? prize.title : enSeg?.title || prize.title}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Primary Spin Trigger & Current Points */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={!canSpin}
                onClick={handleSpin}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold transition-all min-h-[48px] ${
                  canSpin
                    ? 'bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#F59E0B] text-white shadow-[0_12px_28px_-8px_rgba(8,145,178,0.6)] hover:-translate-y-0.5 active:scale-[0.98]'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                <RotateCcw className={`w-4 h-4 ${phase === 'SPINNING' ? 'animate-spin' : ''}`} />
                <span>
                  {phase === 'SPINNING'
                    ? t.loyalty.spinningBtn
                    : hasFreeSpin
                      ? isAr
                        ? `لف العجلة مجاناً (${remainingFreeSpins} متبقية)`
                        : `${t.loyalty.spinBtn} (${remainingFreeSpins} free)`
                      : healthPoints >= EXTRA_SPIN_COST
                        ? isAr
                          ? `لف مرة إضافية (-${EXTRA_SPIN_COST} نقطة)`
                          : `Extra Spin (-${EXTRA_SPIN_COST} ${t.common.points})`
                        : isAr
                          ? `تحتاج ${EXTRA_SPIN_COST} نقطة للف`
                          : `Need ${EXTRA_SPIN_COST} ${t.common.points}`}
                </span>
              </button>

              <div className="text-end font-mono text-xs text-amber-200 tabular-nums">
                {isAr ? 'رصيدك:' : 'Balance:'}{' '}
                <strong className="text-sm text-amber-300">{healthPoints}</strong> {t.common.points}
              </div>
            </div>

            {/* Animated Result Card */}
            <AnimatePresence mode="wait">
              {outcome && phase === 'RESULT' && (
                <motion.div
                  key={`${outcome.id}-${history[0]?.id || 'res'}`}
                  role="status"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`rounded-2xl p-4 border space-y-3 ${
                    outcome.kind === 'retry'
                      ? 'bg-white/10 border-white/25 text-white'
                      : 'bg-white text-slate-900 border-amber-300 shadow-[0_14px_30px_-10px_rgba(251,191,36,0.45)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div
                        className={`flex items-center gap-1.5 text-xs font-extrabold ${
                          outcome.kind === 'retry' ? 'text-amber-200' : 'text-[#0891b2]'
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
                            ? isAr
                              ? 'نتيجة اللفة'
                              : 'Spin Result'
                            : outcome.kind === 'points'
                              ? isAr
                                ? 'مبروك رصيد النقاط!'
                                : 'Points Won!'
                              : isAr
                                ? 'مبروك فزت بمنتج مجاني!'
                                : 'You Won a Free Gift!'}
                        </span>
                      </div>
                      <h5
                        className={`font-display text-base font-extrabold mt-0.5 ${
                          outcome.kind === 'retry' ? 'text-white' : 'text-[#0f2f4f]'
                        }`}
                      >
                        {isAr ? outcome.title : SEGMENT_EN_MAP[outcome.id]?.title || outcome.title}
                      </h5>
                    </div>
                  </div>

                  <p
                    className={`text-xs leading-relaxed ${
                      outcome.kind === 'retry' ? 'text-slate-100' : 'text-slate-600'
                    }`}
                  >
                    {isAr
                      ? outcome.description
                      : SEGMENT_EN_MAP[outcome.id]?.description || outcome.description}
                  </p>

                  {wonProduct && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductStudioImage product={wonProduct} variant="thumb" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0f2f4f] truncate">
                            {wonProduct.name}
                          </p>
                          <p className="text-[11px] font-bold text-[#10b981]">
                            {isAr ? 'هدية مجانية' : 'Free Gift'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(claimedGiftIds[outcome.id])}
                        onClick={handleClaimWonProduct}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold min-h-[40px] transition-all ${
                          claimedGiftIds[outcome.id]
                            ? 'bg-emerald-100 text-emerald-800 cursor-default'
                            : 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] text-white hover:from-[#0e7490] hover:to-[#0891b2]'
                        }`}
                      >
                        {claimedGiftIds[outcome.id] ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.common.addedToCart}</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{t.common.addToCart}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Unboxed Recent Spins Trail */}
            {history.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-100/85 pt-1 border-t border-white/10">
                <span className="font-bold text-amber-200">
                  {isAr ? 'آخر النتائج:' : 'Recent Spins:'}
                </span>
                {history.map((item, idx) => (
                  <span key={item.id}>
                    {idx > 0 && <span className="ms-2 text-white/35">·</span>}
                    {item.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
