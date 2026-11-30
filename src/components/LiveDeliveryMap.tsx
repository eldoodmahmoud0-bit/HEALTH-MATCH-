/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Truck,
} from 'lucide-react';
import type { BranchSeed, DeliveryOrder } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

const ALEXANDRIA_DEFAULT_CENTER = { lat: 31.225, lng: 29.945 };

const STAGE_LABELS = [
  'تم استلام الطلب',
  'فحص الحساسية والتغليف',
  'خرج مع مندوب الدليفري',
  'تم التسليم بنجاح',
];

interface LiveDeliveryMapProps {
  mapsApiKey: string;
  branchSeed: BranchSeed;
  customerArea: string;
  customerAddress?: string;
  activeOrder: DeliveryOrder | null;
  onSyncOrderStage?: (orderId: string, nextStageIndex: number) => void;
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('quota')
  );
}

function interpolateAlongPath(
  path: Array<{ lat: number; lng: number }>,
  progress: number
): { lat: number; lng: number } | null {
  if (path.length === 0) return null;
  if (path.length === 1 || progress <= 0) return path[0];
  if (progress >= 1) return path[path.length - 1];

  // Compute cumulative segment lengths so courier speed is uniform along road segments
  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const dLat = path[i + 1].lat - path[i].lat;
    const dLng = path[i + 1].lng - path[i].lng;
    const len = Math.hypot(dLat, dLng);
    segmentLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return path[0];
  const targetDist = totalLength * Math.min(1, Math.max(0, progress));
  let accumulated = 0;

  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (accumulated + segLen >= targetDist && segLen > 0) {
      const localRatio = (targetDist - accumulated) / segLen;
      return {
        lat: path[i].lat + (path[i + 1].lat - path[i].lat) * localRatio,
        lng: path[i].lng + (path[i + 1].lng - path[i].lng) * localRatio,
      };
    }
    accumulated += segLen;
  }

  return path[path.length - 1];
}

function getTraveledSlice(
  path: Array<{ lat: number; lng: number }>,
  progress: number,
  currentPos: { lat: number; lng: number } | null
): Array<{ lat: number; lng: number }> {
  if (path.length === 0) return [];
  if (progress <= 0) return [path[0]];
  if (progress >= 1) return path;

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const len = Math.hypot(path[i + 1].lat - path[i].lat, path[i + 1].lng - path[i].lng);
    segmentLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return [path[0]];
  const targetDist = totalLength * progress;
  let accumulated = 0;
  const sliced: Array<{ lat: number; lng: number }> = [path[0]];

  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (accumulated + segLen <= targetDist) {
      sliced.push(path[i + 1]);
      accumulated += segLen;
    } else {
      break;
    }
  }
  if (currentPos) sliced.push(currentPos);
  return sliced;
}

function progressForStage(stageIndex: number): number {
  if (stageIndex <= 0) return 0.04;
  if (stageIndex === 1) return 0.25;
  if (stageIndex === 2) return 0.58;
  return 1;
}

interface LiveMapCanvasProps {
  branchSeed: BranchSeed;
  customerArea: string;
  customerAddress?: string;
  activeOrder: DeliveryOrder | null;
  onSyncOrderStage?: (orderId: string, nextStageIndex: number) => void;
}

function LiveMapCanvas({
  branchSeed,
  customerArea,
  customerAddress,
  activeOrder,
  onSyncOrderStage,
}: LiveMapCanvasProps) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [branchCoords, setBranchCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [branchAddress, setBranchAddress] = useState<string>(branchSeed.searchQuery);
  const [customerCoords, setCustomerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationSource, setLocationSource] = useState<'gps' | 'area'>('area');
  const [locationStatusMsg, setLocationStatusMsg] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const [routePath, setRoutePath] = useState<Array<{ lat: number; lng: number }>>([]);
  const [routeStats, setRouteStats] = useState<{
    distanceMeters: number;
    durationMillis: number;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [progress, setProgress] = useState<number>(() =>
    activeOrder ? progressForStage(activeOrder.stageIndex) : 0.35
  );
  const [liveTrackingActive, setLiveTrackingActive] = useState<boolean>(true);
  const [openInfo, setOpenInfo] = useState<'branch' | 'customer' | 'courier' | null>(null);

  const [branchMarkerRef, branchMarker] = useAdvancedMarkerRef();
  const [customerMarkerRef, customerMarker] = useAdvancedMarkerRef();
  const [courierMarkerRef, courierMarker] = useAdvancedMarkerRef();

  const [authOrQuotaFailed, setAuthOrQuotaFailed] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const fullPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const progressPolylineRef = useRef<google.maps.Polyline | null>(null);
  const geoWatchIdRef = useRef<number | null>(null);
  const lastStageSyncedRef = useRef<number>(activeOrder?.stageIndex ?? 0);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onQuotaOrAuth = () => setAuthOrQuotaFailed(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaOrAuth);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaOrAuth);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      setLoadTimedOut(false);
      return;
    }
    const t = window.setTimeout(() => {
      if (!isLoaded) setLoadTimedOut(true);
    }, 8500);
    return () => window.clearTimeout(t);
  }, [isLoaded]);

  useEffect(() => {
    if (!map) return;
    const triggerResize = () => {
      try {
        google.maps.event.trigger(map, 'resize');
      } catch {
        // Ignore if maps event helper is unavailable
      }
    };
    const t1 = window.setTimeout(triggerResize, 250);
    const t2 = window.setTimeout(triggerResize, 800);
    const el = mapWrapperRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => triggerResize());
      observer.observe(el);
    }
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
    };
  }, [map]);

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      if (geoWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
    };
  }, []);

  // Reset tracking progress when switching active order
  useEffect(() => {
    if (activeOrder) {
      lastStageSyncedRef.current = activeOrder.stageIndex;
      setProgress(progressForStage(activeOrder.stageIndex));
      setLiveTrackingActive(activeOrder.stageIndex < 3);
    } else {
      setProgress(0.35);
      setLiveTrackingActive(true);
    }
  }, [activeOrder?.id]);

  // Keep progress aligned if user advances stage externally
  useEffect(() => {
    if (!activeOrder) return;
    if (activeOrder.stageIndex > lastStageSyncedRef.current) {
      lastStageSyncedRef.current = activeOrder.stageIndex;
      const target = progressForStage(activeOrder.stageIndex);
      setProgress((prev) => Math.max(prev, target));
      if (activeOrder.stageIndex >= 3) {
        setLiveTrackingActive(false);
      }
    }
  }, [activeOrder?.stageIndex]);

  // 1. Resolve selected branch location from Places API (New)
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const resolveBranch = async () => {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: branchSeed.searchQuery,
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
          maxResultCount: 1,
          region: 'eg',
          language: 'ar',
        });
        if (cancelled) return;
        const place = places?.[0];
        if (place?.location) {
          const coords = { lat: place.location.lat(), lng: place.location.lng() };
          setBranchCoords(coords);
          setBranchAddress(place.formattedAddress || branchSeed.searchQuery);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    };

    void resolveBranch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, branchSeed.searchQuery]);

  // 2. Resolve customer destination via Places API (New) when not using live GPS
  const resolveCustomerAreaViaPlaces = useCallback(async () => {
    if (!placesLib) return;
    const regionPart = branchSeed.region === 'الساحل الشمالي' ? 'North Coast, Egypt' : 'Alexandria, Egypt';
    const areaQuery = customerAddress?.trim()
      ? `${customerAddress.trim()}, ${customerArea}, ${regionPart}`
      : `${customerArea}, ${regionPart}`;

    try {
      const { places } = await placesLib.Place.searchByText({
        textQuery: areaQuery,
        fields: ['formattedAddress', 'location'],
        maxResultCount: 1,
        region: 'eg',
        language: 'ar',
      });
      const place = places?.[0];
      if (place?.location) {
        setCustomerCoords({ lat: place.location.lat(), lng: place.location.lng() });
        setLocationSource('area');
        setLocationStatusMsg(null);
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  }, [placesLib, customerArea, customerAddress, branchSeed.region]);

  useEffect(() => {
    if (locationSource === 'area') {
      void resolveCustomerAreaViaPlaces();
    }
  }, [locationSource, resolveCustomerAreaViaPlaces]);

  // 3. Request user's real-time GPS location (explicit user consent click)
  const handleUseCurrentGps = () => {
    playHapticFeedback('tap');
    if (!('geolocation' in navigator)) {
      setLocationStatusMsg('متصفحك لا يدعم تحديد الموقع الجغرافي؛ يتم العرض حسب المنطقة المختارة.');
      return;
    }

    setGeoLoading(true);
    setLocationStatusMsg(null);

    if (geoWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }

    geoWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGeoLoading(false);
        setLocationSource('gps');
        setCustomerCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationStatusMsg('تم ربط مسار التوصيل بموقعك الحالي (GPS) بنجاح.');
      },
      () => {
        setGeoLoading(false);
        setLocationSource('area');
        setLocationStatusMsg('تعذر الوصول للـ GPS؛ تم رسم المسار إلى المنطقة المختارة بدلاً من ذلك.');
        void resolveCustomerAreaViaPlaces();
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    );
  };

  // 4. Compute Driving Route via modern Routes API (Route.computeRoutes)
  useEffect(() => {
    fullPolylinesRef.current.forEach((p) => p.setMap(null));
    fullPolylinesRef.current = [];

    if (!routesLib || !map || !branchCoords || !customerCoords) return;

    let cancelled = false;
    setRouteError(null);

    const compute = async () => {
      try {
        const RouteClass = routesLib.Route as unknown as {
          computeRoutes: (req: Record<string, unknown>) => Promise<{
            routes?: Array<{
              distanceMeters?: number;
              durationMillis?: number;
              viewport?: google.maps.LatLngBounds;
              createPolylines: () => google.maps.Polyline[];
            }>;
          }>;
        };

        const { routes } = await RouteClass.computeRoutes({
          origin: branchCoords,
          destination: customerCoords,
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        });

        if (cancelled) return;
        const primary = routes?.[0];
        if (!primary) {
          setRouteError('لم يتم العثور على مسار قيادة بين الفرع والموقع المحدد.');
          return;
        }

        const lines = primary.createPolylines();
        const extractedPath: Array<{ lat: number; lng: number }> = [];
        lines.forEach((line) => {
          line.setOptions({
            strokeColor: '#FDBA74',
            strokeWeight: 5,
            strokeOpacity: 0.75,
          });
          line.setMap(map);
          const pts = line.getPath().getArray();
          pts.forEach((pt) => {
            extractedPath.push({ lat: pt.lat(), lng: pt.lng() });
          });
        });

        fullPolylinesRef.current = lines;
        setRoutePath(
          extractedPath.length > 0 ? extractedPath : [branchCoords, customerCoords]
        );
        setRouteStats({
          distanceMeters: primary.distanceMeters ?? 0,
          durationMillis: primary.durationMillis ?? 0,
        });

        if (primary.viewport) {
          map.fitBounds(primary.viewport, 48);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          setRouteError('تعذر حساب مسار التوصيل الآن. يرجى التحقق من الاتصال.');
        }
      }
    };

    void compute();

    return () => {
      cancelled = true;
      fullPolylinesRef.current.forEach((p) => p.setMap(null));
      fullPolylinesRef.current = [];
    };
  }, [routesLib, map, branchCoords, customerCoords]);

  // 5. Real-time courier movement & automatic order stage progression
  useEffect(() => {
    if (!liveTrackingActive || routePath.length < 2) return;
    if (activeOrder && activeOrder.stageIndex >= 3) return;

    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 1) return 1;
        // Preview loop if no order submitted yet, or progress to delivery for active order
        const next = Math.min(1, prev + 0.02);
        return next;
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [liveTrackingActive, routePath.length, activeOrder]);

  // Sync live progress to activeOrder.stageIndex in real time
  useEffect(() => {
    if (!activeOrder || !onSyncOrderStage) return;
    let derivedStage = 0;
    if (progress >= 0.99) derivedStage = 3;
    else if (progress >= 0.42) derivedStage = 2;
    else if (progress >= 0.18) derivedStage = 1;

    if (derivedStage > activeOrder.stageIndex) {
      lastStageSyncedRef.current = derivedStage;
      onSyncOrderStage(activeOrder.id, derivedStage);
      if (derivedStage === 3) {
        playHapticFeedback('success');
        setLiveTrackingActive(false);
      }
    }
  }, [progress, activeOrder, onSyncOrderStage]);

  const courierCoords = useMemo(() => {
    if (routePath.length >= 2) {
      return interpolateAlongPath(routePath, progress);
    }
    return branchCoords;
  }, [routePath, progress, branchCoords]);

  // Draw traveled Royal Orange polyline up to courierCoords
  useEffect(() => {
    if (progressPolylineRef.current) {
      progressPolylineRef.current.setMap(null);
      progressPolylineRef.current = null;
    }
    if (!map || routePath.length < 2) return;

    const traveledPath = getTraveledSlice(routePath, progress, courierCoords);
    if (traveledPath.length < 2) return;

    const poly = new google.maps.Polyline({
      path: traveledPath,
      strokeColor: '#FF5E1A',
      strokeWeight: 6,
      strokeOpacity: 1,
      zIndex: 20,
      map,
    });
    progressPolylineRef.current = poly;

    return () => {
      poly.setMap(null);
    };
  }, [map, routePath, progress, courierCoords]);

  const totalKm = routeStats ? routeStats.distanceMeters / 1000 : 0;
  const remainingKm = Math.max(0, totalKm * (1 - progress));
  const totalMins = routeStats ? Math.max(1, Math.round(routeStats.durationMillis / 60000)) : 0;
  const remainingMins =
    progress >= 0.99 ? 0 : Math.max(1, Math.round(totalMins * (1 - progress)));

  const currentStageIdx = activeOrder
    ? activeOrder.stageIndex
    : progress >= 0.99
      ? 3
      : progress >= 0.42
        ? 2
        : progress >= 0.18
          ? 1
          : 0;

  const mapFailed =
    authOrQuotaFailed ||
    loadTimedOut ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE;

  if (mapFailed) {
    const query = encodeURIComponent(branchSeed.searchQuery);
    return (
      <div className="space-y-3">
        <div className="relative h-[340px] md:h-[420px] w-full overflow-hidden rounded-2xl border border-orange-200/70 bg-[#FFF9F2]">
          <iframe
            title={`خريطة توصيل فرع ${branchSeed.name}`}
            src={`https://maps.google.com/maps?q=${query}&hl=ar&z=13&output=embed`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/70 bg-[#FFF9F2] px-3.5 py-2.5 text-xs">
          <span className="font-bold text-[#0F4C5C]">
            فرع الانطلاق: {branchSeed.name} → {customerArea}
          </span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${query}&destination=${encodeURIComponent(
              `${customerArea}, Alexandria, Egypt`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>عرض المسار في خرائط جوجل</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Map Controls & Telemetry Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-orange-200/70 bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <Navigation className="w-4 h-4" />
            <span>
              {activeOrder
                ? `تتبع حي للطلب #${activeOrder.id} · ${STAGE_LABELS[currentStageIdx]}`
                : `معاينة مسار الدليفري من فرع ${branchSeed.name} إلى ${customerArea}`}
            </span>
          </div>
          {routeStats ? (
            <p className="text-xs sm:text-sm text-[#0F4C5C] tabular-nums">
              المسافة الكلية: <strong>{totalKm.toFixed(1)} كم</strong> · المتبقي:{' '}
              <strong className="text-[#FF5E1A]">{remainingKm.toFixed(1)} كم</strong> · الوقت المتبقي للوصول:{' '}
              <strong>
                {remainingMins === 0 ? 'وصل المندوب للموقع' : `${remainingMins} دقيقة`}
              </strong>
            </p>
          ) : (
            <p className="text-xs text-slate-600">
              جارٍ حساب مسار القيادة الفعلي عبر خرائط جوجل...
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={geoLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0F4C5C] hover:border-[#FF5E1A] hover:text-[#FF5E1A] transition-colors min-h-[38px] whitespace-nowrap"
          >
            {geoLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF5E1A]" />
            ) : (
              <Crosshair className="w-3.5 h-3.5 text-[#FF5E1A]" />
            )}
            <span>
              {locationSource === 'gps' ? 'تحديث موقعي (GPS)' : 'تحديد موقعي الحالي (GPS)'}
            </span>
          </button>

          {locationSource === 'gps' && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setLocationSource('area');
                void resolveCustomerAreaViaPlaces();
              }}
              className="rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs font-bold text-[#0F4C5C] hover:border-[#FF5E1A] min-h-[38px] whitespace-nowrap"
            >
              استخدام عنوان المنطقة
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              if (progress >= 1 && !activeOrder) {
                setProgress(0.05);
                setLiveTrackingActive(true);
              } else {
                setLiveTrackingActive((v) => !v);
              }
            }}
            disabled={Boolean(activeOrder && activeOrder.stageIndex >= 3)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] disabled:from-slate-300 disabled:to-slate-300 transition-all min-h-[38px] whitespace-nowrap"
          >
            {liveTrackingActive ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>إيقاف الحركة مؤقتاً</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>استئناف التتبع الحي</span>
              </>
            )}
          </button>

          {!activeOrder && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setProgress(0.04);
                setLiveTrackingActive(true);
              }}
              aria-label="إعادة عرض مسار المندوب"
              className="inline-flex items-center justify-center rounded-xl border border-orange-200 bg-white h-[38px] w-[38px] text-[#0F4C5C] hover:border-[#FF5E1A]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {locationStatusMsg && (
        <p className="rounded-xl border border-orange-200 bg-white px-4 py-2.5 text-xs text-[#0F4C5C]">
          {locationStatusMsg}
        </p>
      )}

      {routeError && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {routeError}
        </p>
      )}

      {/* Map Container with explicit non-zero height (CF2) */}
      <div
        ref={mapWrapperRef}
        className="relative h-[360px] sm:h-[380px] md:h-[440px] w-full overflow-hidden rounded-2xl border border-orange-200/70 touch-pan-y"
      >
        {!isLoaded && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#FFF9F2]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F4C5C]">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF5E1A]" />
              <span>جارٍ تحميل خريطة التتبع الحية للدليفري...</span>
            </div>
          </div>
        )}

        <GoogleMap
          defaultCenter={ALEXANDRIA_DEFAULT_CENTER}
          defaultZoom={12}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onClick={() => setOpenInfo(null)}
          style={{ width: '100%', height: '100%', minHeight: '360px' }}
        >
          {/* Branch Origin Marker */}
          {branchCoords && (
            <AdvancedMarker
              ref={branchMarkerRef}
              position={branchCoords}
              zIndex={10}
              title={`فرع HEALTH MATCH ${branchSeed.name}`}
              onClick={() => {
                playHapticFeedback('tap');
                setOpenInfo('branch');
              }}
            >
              <Pin
                background="#0F4C5C"
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                scale={1.05}
              />
            </AdvancedMarker>
          )}

          {/* Customer Destination Marker */}
          {customerCoords && (
            <AdvancedMarker
              ref={customerMarkerRef}
              position={customerCoords}
              zIndex={20}
              title="موقع العميل للتوصيل"
              onClick={() => {
                playHapticFeedback('tap');
                setOpenInfo('customer');
              }}
            >
              <Pin
                background="#059669"
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                scale={1.05}
              />
            </AdvancedMarker>
          )}

          {/* Live Moving Courier Marker */}
          {courierCoords && (
            <AdvancedMarker
              ref={courierMarkerRef}
              position={courierCoords}
              zIndex={100}
              title="مندوب توصيل HEALTH MATCH"
              onClick={() => {
                playHapticFeedback('tap');
                setOpenInfo('courier');
              }}
            >
              <div className="relative flex items-center justify-center">
                {liveTrackingActive && currentStageIdx < 3 && (
                  <span className="absolute inline-flex h-11 w-11 rounded-full bg-[#FF5E1A]/35 animate-ping" />
                )}
                <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#FF5E1A] to-[#FF8A00] text-white border-2 border-white shadow-lg">
                  <Truck className="w-5 h-5" />
                </div>
              </div>
            </AdvancedMarker>
          )}

          {openInfo === 'branch' && branchMarker && (
            <InfoWindow anchor={branchMarker} onCloseClick={() => setOpenInfo(null)}>
              <div className="p-1 max-w-[220px] space-y-1 text-[#17252A]" dir="rtl">
                <p className="font-display text-xs font-extrabold text-[#0F4C5C]">
                  نقطة الانطلاق · فرع {branchSeed.name}
                </p>
                <p className="text-[11px] text-slate-600">{branchAddress}</p>
              </div>
            </InfoWindow>
          )}

          {openInfo === 'customer' && customerMarker && (
            <InfoWindow anchor={customerMarker} onCloseClick={() => setOpenInfo(null)}>
              <div className="p-1 max-w-[220px] space-y-1 text-[#17252A]" dir="rtl">
                <p className="font-display text-xs font-extrabold text-[#059669]">موقع الاستلام</p>
                <p className="text-[11px] text-slate-600">
                  {locationSource === 'gps'
                    ? 'موقعك الحالي عبر GPS'
                    : `${customerArea}${customerAddress ? ` · ${customerAddress}` : ''}`}
                </p>
              </div>
            </InfoWindow>
          )}

          {openInfo === 'courier' && courierMarker && (
            <InfoWindow anchor={courierMarker} onCloseClick={() => setOpenInfo(null)}>
              <div className="p-1 max-w-[220px] space-y-1 text-[#17252A]" dir="rtl">
                <p className="font-display text-xs font-extrabold text-[#FF5E1A]">
                  مندوب توصيل HEALTH MATCH · 15260
                </p>
                <p className="text-[11px] font-bold text-[#0F4C5C]">
                  الحالة: {STAGE_LABELS[currentStageIdx]}
                </p>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  المتبقي: {remainingKm.toFixed(1)} كم ({remainingMins} دقيقة)
                </p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 px-1">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F4C5C] inline-block" />
            <span>فرع {branchSeed.name}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5E1A] inline-block" />
            <span>مندوب الدليفري المباشر</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669] inline-block" />
            <span>
              موقع العميل ({locationSource === 'gps' ? 'GPS' : customerArea})
            </span>
          </span>
        </div>

        <span className="tabular-nums font-bold text-[#0F4C5C]">
          تقدم الرحلة: {Math.round(progress * 100)}%
        </span>
      </div>
    </div>
  );
}

export function LiveDeliveryMap({
  mapsApiKey,
  branchSeed,
  customerArea,
  customerAddress,
  activeOrder,
  onSyncOrderStage,
}: LiveDeliveryMapProps) {
  if (!mapsApiKey) {
    const query = encodeURIComponent(branchSeed.searchQuery);
    return (
      <div className="space-y-3">
        <div className="h-[340px] md:h-[420px] w-full overflow-hidden rounded-2xl border border-orange-200/70 bg-[#FFF9F2]">
          <iframe
            title={`خريطة توصيل فرع ${branchSeed.name}`}
            src={`https://maps.google.com/maps?q=${query}&hl=ar&z=13&output=embed`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/70 bg-[#FFF9F2] px-3.5 py-2.5 text-xs">
          <span className="font-bold text-[#0F4C5C]">
            فرع الانطلاق: {branchSeed.name} → {customerArea}
          </span>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${query}&destination=${encodeURIComponent(
              `${customerArea}, Alexandria, Egypt`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>عرض المسار في خرائط جوجل</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      libraries={['places', 'marker', 'routes']}
      language="ar"
      region="EG"
    >
      <LiveMapCanvas
        branchSeed={branchSeed}
        customerArea={customerArea}
        customerAddress={customerAddress}
        activeOrder={activeOrder}
        onSyncOrderStage={onSyncOrderStage}
      />
    </APIProvider>
  );
}
