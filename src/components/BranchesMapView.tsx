/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bell,
  BellOff,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  ShoppingBag,
} from 'lucide-react';
import { BRANCH_SEEDS } from '../data/catalog';
import type { ResolvedBranch } from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface BranchesMapViewProps {
  mapsApiKey: string;
  selectedBranchName: string;
  onSelectBranchForOrder: (branchName: string) => void;
}

const ALEXANDRIA_DEFAULT_CENTER = { lat: 31.225, lng: 29.945 };

function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const c =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return R * 2 * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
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

interface BranchMarkerProps {
  branch: ResolvedBranch;
  isSelected: boolean;
  zIndex: number;
  onSelect: (branch: ResolvedBranch, marker: google.maps.marker.AdvancedMarkerElement) => void;
}

function BranchMarker({ branch, isSelected, zIndex, onSelect }: BranchMarkerProps) {
  const [markerInstance, setMarkerInstance] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const markerRef = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setMarkerInstance(m);
  }, []);

  if (!branch.location) return null;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={branch.location}
      zIndex={zIndex}
      title={`HEALTH MATCH — فرع ${branch.name}`}
      onClick={() => {
        if (markerInstance) {
          playHapticFeedback('tap');
          onSelect(branch, markerInstance);
        }
      }}
    >
      <Pin
        background={isSelected ? '#0F4C5C' : '#FF5E1A'}
        borderColor="#FFFFFF"
        glyphColor="#FFFFFF"
        scale={isSelected ? 1.2 : 1.0}
      />
    </AdvancedMarker>
  );
}

interface MapWorkspaceProps {
  branches: ResolvedBranch[];
  setBranches: React.Dispatch<React.SetStateAction<ResolvedBranch[]>>;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  userCoords: { lat: number; lng: number } | null;
  routeTargetId: string | null;
  onRouteComputed: (summary: { distanceKm: string; durationMin: string } | null, error: string | null) => void;
  onSelectBranchForOrder: (branchName: string) => void;
}

function MapWorkspace({
  branches,
  setBranches,
  selectedBranchId,
  setSelectedBranchId,
  userCoords,
  routeTargetId,
  onRouteComputed,
  onSelectBranchForOrder,
}: MapWorkspaceProps) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [activeMarker, setActiveMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [authOrQuotaFailed, setAuthOrQuotaFailed] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const hasResolvedRef = useRef(false);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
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
    const timer = window.setTimeout(() => {
      if (!isLoaded) setLoadTimedOut(true);
    }, 8500);
    return () => window.clearTimeout(timer);
  }, [isLoaded]);

  // Mobile WebKit/Blink inside animated containers needs an explicit resize trigger once visible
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

  useEffect(() => {
    if (!placesLib || hasResolvedRef.current) return;
    hasResolvedRef.current = true;

    const resolveAll = async () => {
      const results = await Promise.all(
        BRANCH_SEEDS.map(async (seed): Promise<ResolvedBranch> => {
          try {
            const { places } = await placesLib.Place.searchByText({
              textQuery: seed.searchQuery,
              fields: ['displayName', 'formattedAddress', 'location', 'id'],
              maxResultCount: 1,
              region: 'eg',
              language: 'ar',
            });
            const place = places?.[0];
            if (place?.location) {
              return {
                ...seed,
                placeId: place.id,
                formattedAddress: place.formattedAddress || seed.searchQuery,
                location: {
                  lat: place.location.lat(),
                  lng: place.location.lng(),
                },
                loading: false,
              };
            }
            return {
              ...seed,
              formattedAddress: seed.searchQuery,
              location: null,
              loading: false,
              error: 'تفاصيل الموقع غير متوفرة حالياً.',
            };
          } catch (err) {
            if (isQuotaError(err)) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            }
            return {
              ...seed,
              formattedAddress: seed.searchQuery,
              location: null,
              loading: false,
              error: err instanceof Error ? err.message : 'خطأ في البحث',
            };
          }
        })
      );
      setBranches(results);

      if (map) {
        const firstWithCoords = results.find((r) => r.location !== null);
        if (firstWithCoords?.location) {
          map.panTo(firstWithCoords.location);
        }
      }
    };

    void resolveAll();
  }, [placesLib, setBranches, map]);

  useEffect(() => {
    if (!map) return;
    const found = branches.find((b) => b.id === selectedBranchId);
    if (found?.location) {
      map.panTo(found.location);
      map.setZoom(found.region === 'الساحل الشمالي' ? 12 : 13);
    }
  }, [map, selectedBranchId, branches]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!routesLib || !map || !routeTargetId || !userCoords) return;

    const targetBranch = branches.find((b) => b.id === routeTargetId);
    if (!targetBranch?.location) return;

    let cancelled = false;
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
          origin: userCoords,
          destination: targetBranch.location,
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        });

        if (cancelled) return;
        const primary = routes?.[0];
        if (!primary) {
          onRouteComputed(null, 'لم يتم العثور على مسار قيادة لهذا الفرع.');
          return;
        }

        const lines = primary.createPolylines();
        lines.forEach((line) => {
          line.setOptions({
            strokeColor: '#FF5E1A',
            strokeWeight: 5,
            strokeOpacity: 0.92,
          });
          line.setMap(map);
        });
        polylinesRef.current = lines;

        if (primary.viewport) {
          map.fitBounds(primary.viewport);
        }

        const km = ((primary.distanceMeters ?? 0) / 1000).toFixed(1);
        const mins = Math.max(1, Math.round((primary.durationMillis ?? 0) / 60000)).toString();
        onRouteComputed({ distanceKm: km, durationMin: mins }, null);
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          onRouteComputed(
            null,
            'تعذر تحميل بيانات المسار. يرجى التحقق من الاتصال أو الحصة المتاحة.'
          );
        }
      }
    };

    void compute();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, routeTargetId, userCoords, branches, onRouteComputed]);

  const selectedBranch = branches.find((b) => b.id === selectedBranchId) || branches[0];
  const mapFailed =
    authOrQuotaFailed ||
    loadTimedOut ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE;

  if (mapFailed) {
    const query = encodeURIComponent(selectedBranch?.searchQuery || 'Alexandria, Egypt');
    return (
      <div className="space-y-3">
        <div className="relative h-[360px] sm:h-[460px] md:h-[520px] w-full overflow-hidden rounded-2xl border border-orange-200/70 bg-[#FFF9F2] shadow-[0_8px_28px_-12px_rgba(15,76,92,0.14)]">
          <iframe
            title={`خريطة فرع ${selectedBranch?.name || 'الإسكندرية'}`}
            src={`https://maps.google.com/maps?q=${query}&hl=ar&z=13&output=embed`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/80 bg-[#FFF9F2] px-3.5 py-2.5 text-xs">
          <span className="font-bold text-[#0F4C5C]">
            فرع {selectedBranch?.name} · {selectedBranch?.formattedAddress}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${query}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح في خرائط جوجل</span>
            </a>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${query}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-1.5 text-[11px] font-bold text-white"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>الاتجاهات GPS</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mapWrapperRef}
      className="relative h-[360px] sm:h-[460px] md:h-[560px] w-full overflow-hidden rounded-2xl border border-orange-200/70 shadow-[0_8px_28px_-12px_rgba(15,76,92,0.14)] touch-pan-y"
    >
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#FFF9F2]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F4C5C]">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF5E1A]" />
            <span>جارٍ تحميل خريطة الإسكندرية والساحل الشمالي...</span>
          </div>
        </div>
      )}

      <GoogleMap
        defaultCenter={ALEXANDRIA_DEFAULT_CENTER}
        defaultZoom={12}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={() => setInfoOpen(false)}
        style={{ width: '100%', height: '100%', minHeight: '360px' }}
      >
        {branches.map((branch, idx) => (
          <BranchMarker
            key={branch.id}
            branch={branch}
            isSelected={branch.id === selectedBranchId}
            zIndex={branch.id === selectedBranchId ? 1000 : idx + 1}
            onSelect={(b, marker) => {
              setSelectedBranchId(b.id);
              setActiveMarker(marker);
              setInfoOpen(true);
            }}
          />
        ))}

        {userCoords && (
          <AdvancedMarker position={userCoords} title="موقعك الحالي" zIndex={1100}>
            <Pin background="#0F766E" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.9} />
          </AdvancedMarker>
        )}

        {infoOpen && activeMarker && selectedBranch && (
          <InfoWindow anchor={activeMarker} onCloseClick={() => setInfoOpen(false)}>
            <div className="p-1 max-w-[230px] space-y-2 text-[#17252A]" dir="rtl">
              <div className="font-display text-sm font-extrabold text-[#0F4C5C]">
                HEALTH MATCH · فرع {selectedBranch.name}
              </div>
              <p className="text-xs text-slate-600">{selectedBranch.formattedAddress}</p>
              <p className="text-xs text-slate-500">
                زمن التوصيل عبر 15260: {selectedBranch.deliveryEta}
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('success');
                  onSelectBranchForOrder(selectedBranch.name);
                }}
                className="w-full rounded-lg bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-1.5 text-xs font-bold text-white hover:from-[#E64D0D] hover:to-[#F57C00]"
              >
                اطلب من فرع {selectedBranch.name}
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export function BranchesMapView({
  mapsApiKey,
  selectedBranchName,
  onSelectBranchForOrder,
}: BranchesMapViewProps) {
  const [branches, setBranches] = useState<ResolvedBranch[]>(() =>
    BRANCH_SEEDS.map((b) => ({
      ...b,
      formattedAddress: b.searchQuery,
      location: null,
      loading: Boolean(mapsApiKey),
    }))
  );
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    () => BRANCH_SEEDS.find((b) => b.name === selectedBranchName)?.id || BRANCH_SEEDS[0].id
  );
  const [geoEnabled, setGeoEnabled] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [nearbyBranchAlert, setNearbyBranchAlert] = useState<{
    branchName: string;
    distanceKm: string;
  } | null>(null);
  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<{
    distanceKm: string;
    durationMin: string;
  } | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);

  const stopGeofencing = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGeoEnabled(false);
    setNearbyBranchAlert(null);
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const checkGeofence = useCallback(
    (coords: { lat: number; lng: number }, list: ResolvedBranch[]) => {
      let closest: { name: string; km: number } | null = null;
      for (const branch of list) {
        if (!branch.location) continue;
        const km = haversineDistanceKm(coords, branch.location);
        if (!closest || km < closest.km) {
          closest = { name: branch.name, km };
        }
      }
      if (closest && closest.km <= 1.5) {
        setNearbyBranchAlert({
          branchName: closest.name,
          distanceKm: closest.km.toFixed(2),
        });
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          const title = `فرع HEALTH MATCH ${closest.name} قريب منك`;
          const body = `أنت على بُعد ${closest.km.toFixed(2)} كم. اضغط للطلب أو الاستلام السريع.`;
          if ('serviceWorker' in navigator) {
            void navigator.serviceWorker
              .getRegistration()
              .then((reg) => {
                if (reg) {
                  return reg.showNotification(title, { body });
                }
                new Notification(title, { body });
              })
              .catch(() => {
                // Ignore mobile notification constructor restrictions
              });
          } else {
            try {
              new Notification(title, { body });
            } catch {
              // Ignore mobile notification constructor restrictions
            }
          }
        }
      } else {
        setNearbyBranchAlert(null);
      }
    },
    []
  );

  const toggleGeofencing = () => {
    playHapticFeedback('tap');
    if (geoEnabled) {
      stopGeofencing();
      return;
    }

    if (!('geolocation' in navigator)) {
      setGeoError('متصفحك لا يدعم تحديد الموقع الجغرافي.');
      return;
    }

    setGeoError(null);
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission();
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setGeoEnabled(true);
        checkGeofence(coords, branches);
      },
      () => {
        setGeoError(
          'تم رفض إذن الموقع. يمكنك الضغط على "تجربة تنبيه القرب" لاختبار إشعارات النطاق الجغرافي.'
        );
        setGeoEnabled(false);
      },
      { enableHighAccuracy: true, maximumAge: 15000 }
    );
  };

  const simulateProximityNearSelected = () => {
    playHapticFeedback('success');
    const target = branches.find((b) => b.id === selectedBranchId);
    if (!target?.location) {
      setGeoError('انتظر لحظة حتى تكتمل إحداثيات الفروع من خرائط جوجل.');
      return;
    }
    const simulated = {
      lat: target.location.lat + 0.004,
      lng: target.location.lng + 0.004,
    };
    setGeoError(null);
    setGeoEnabled(true);
    setUserCoords(simulated);
    checkGeofence(simulated, branches);
  };

  const handleRouteComputed = useCallback(
    (summary: { distanceKm: string; durationMin: string } | null, err: string | null) => {
      setRouteSummary(summary);
      setRouteError(err);
    },
    []
  );

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0],
    [branches, selectedBranchId]
  );

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
            فروع الإسكندرية والساحل الشمالي
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            7 فروع معتمدة لمنتجات الحساسية مع خريطة جوجل التفاعلية، المسارات المباشرة، وخدمة التوصيل 15260.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleGeofencing}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors min-h-[44px] ${
              geoEnabled
                ? 'bg-[#0F4C5C] text-white'
                : 'border border-teal-200 bg-[#F0FDFA] text-[#0F4C5C] hover:border-[#FF5E1A]'
            }`}
          >
            {geoEnabled ? <Bell className="w-4 h-4 text-amber-300" /> : <BellOff className="w-4 h-4" />}
            <span>{geoEnabled ? 'تنبيهات القرب مفعّلة' : 'تفعيل تنبيهات النطاق الجغرافي'}</span>
          </button>

          <button
            type="button"
            onClick={simulateProximityNearSelected}
            className="inline-flex items-center gap-2 rounded-xl border border-[#FF5E1A]/40 bg-[#FFF5EA] px-4 py-2.5 text-sm font-bold text-[#FF5E1A] hover:bg-orange-100/70 transition-colors min-h-[44px]"
          >
            <Compass className="w-4 h-4" />
            <span>تجربة تنبيه القرب</span>
          </button>
        </div>
      </div>

      {nearbyBranchAlert && (
        <div
          role="status"
          className="rounded-2xl border border-[#FF5E1A]/40 bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-[#FF5E1A] shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-sm font-extrabold text-[#0F4C5C]">
                تنبيه النطاق الجغرافي: أنت على بُعد {nearbyBranchAlert.distanceKm} كم من فرع {nearbyBranchAlert.branchName}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                مخبوزات شار الخالية من الجلوتين ومنتجات ألبرو جاهزة للاستلام الفوري أو التوصيل عبر 15260.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('success');
              onSelectBranchForOrder(nearbyBranchAlert.branchName);
            }}
            className="rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] whitespace-nowrap min-h-[40px]"
          >
            اطلب للاستلام السريع
          </button>
        </div>
      )}

      {geoError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {geoError}
        </p>
      )}

      {/* Quick Mobile Branch Chips so user can switch branches right above the map */}
      <div className="flex lg:hidden gap-2 overflow-x-auto pb-1">
        {branches.map((branch) => {
          const active = branch.id === selectedBranchId;
          return (
            <button
              key={branch.id}
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setSelectedBranchId(branch.id);
                setRouteSummary(null);
                setRouteError(null);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap shrink-0 min-h-[38px] transition-all ${
                active
                  ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-xs'
                  : 'border border-orange-200 bg-white text-[#0F4C5C]'
              }`}
            >
              فرع {branch.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="order-2 lg:order-1 lg:col-span-5 space-y-3">
          {branches.map((branch) => {
            const isSelected = branch.id === selectedBranchId;
            const distanceKm =
              userCoords && branch.location
                ? haversineDistanceKm(userCoords, branch.location).toFixed(1)
                : null;
            return (
              <div
                key={branch.id}
                className={`rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] shadow-sm'
                    : 'border-orange-200/70 bg-white hover:border-[#FF8A00]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setSelectedBranchId(branch.id);
                    setRouteSummary(null);
                    setRouteError(null);
                  }}
                  className="w-full text-right space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-extrabold text-[#0F4C5C]">
                      فرع {branch.name}
                    </h2>
                    <span className="text-xs font-semibold text-[#FF5E1A] tabular-nums">
                      {branch.region} · {branch.deliveryEta}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {branch.loading ? 'جارٍ تحديد العنوان من خرائط جوجل...' : branch.formattedAddress}
                  </p>
                  <p className="text-xs text-slate-500">
                    {branch.services.join(' · ')}
                    {distanceKm ? ` · يبعد ${distanceKm} كم` : ''}
                  </p>
                </button>

                {isSelected && (
                  <div className="mt-4 pt-3 border-t border-orange-200/60 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('success');
                        onSelectBranchForOrder(branch.name);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] min-h-[40px]"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>طلب مباشر من الفرع</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        if (!userCoords) {
                          setGeoError(
                            'فعّل تنبيهات الموقع أو اضغط "تجربة تنبيه القرب" أولاً لعرض المسار.'
                          );
                          return;
                        }
                        setRouteTargetId(branch.id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-[#F0FDFA] px-3.5 py-2 text-xs font-bold text-[#0F4C5C] hover:border-[#FF5E1A] min-h-[40px]"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#FF5E1A]" />
                      <span>رسم المسار</span>
                    </button>

                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.searchQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playHapticFeedback('tap')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0F4C5C] hover:border-[#0F4C5C] min-h-[40px]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#0F4C5C]" />
                      <span>خرائط جوجل</span>
                    </a>

                    <a
                      href="tel:15260"
                      onClick={() => playHapticFeedback('tap')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-3.5 py-2 text-xs font-mono font-bold text-[#0F4C5C] hover:border-[#FF5E1A] min-h-[40px]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#FF5E1A]" />
                      <span>15260</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7 space-y-4">
          {mapsApiKey ? (
            <APIProvider
              apiKey={mapsApiKey}
              libraries={['places', 'marker', 'routes']}
              language="ar"
              region="EG"
            >
              <MapWorkspace
                branches={branches}
                setBranches={setBranches}
                selectedBranchId={selectedBranchId}
                setSelectedBranchId={setSelectedBranchId}
                userCoords={userCoords}
                routeTargetId={routeTargetId}
                onRouteComputed={handleRouteComputed}
                onSelectBranchForOrder={onSelectBranchForOrder}
              />
            </APIProvider>
          ) : (
            <div className="space-y-3">
              <div className="h-[360px] sm:h-[460px] md:h-[520px] w-full overflow-hidden rounded-2xl border border-orange-200/70 bg-[#FFF9F2]">
                <iframe
                  title={`خريطة فرع ${selectedBranch.name}`}
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(selectedBranch.searchQuery)}&hl=ar&z=13&output=embed`}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/70 bg-[#FFF9F2] px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[#0F4C5C]">
                  فرع {selectedBranch.name} · {selectedBranch.formattedAddress}
                </span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedBranch.searchQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح في تطبيق الخرائط</span>
                </a>
              </div>
            </div>
          )}

          {routeSummary && (
            <div className="rounded-xl border border-orange-200 bg-[#FFF5EA] px-4 py-3 flex items-center justify-between text-sm">
              <span className="font-semibold text-[#0F4C5C]">
                المسار إلى فرع {selectedBranch.name}:{' '}
                <strong className="tabular-nums text-[#FF5E1A]">{routeSummary.distanceKm} كم</strong> ·{' '}
                <strong className="tabular-nums text-[#FF5E1A]">{routeSummary.durationMin} دقيقة</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setRouteTargetId(null);
                  setRouteSummary(null);
                }}
                className="text-xs font-bold text-[#FF5E1A] hover:underline"
              >
                مسح المسار
              </button>
            </div>
          )}

          {routeError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {routeError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
