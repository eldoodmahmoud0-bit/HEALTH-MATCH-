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
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Images,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { BRANCH_REGIONS, BRANCH_SEEDS, formatBranchName } from '../data/catalog';
import type { BranchRegion, ResolvedBranch } from '../types/healthMatch';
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

function getZoomForBranch(branch: ResolvedBranch): number {
  if (
    branch.id === 'branch-amwaj' ||
    branch.id === 'branch-riviera' ||
    branch.id === 'branch-marsa-matrouh'
  ) {
    return 12;
  }
  return 14;
}

function getEmbedQuery(branch?: ResolvedBranch): string {
  if (!branch) return encodeURIComponent('Alexandria, Egypt');
  if (branch.location) {
    return encodeURIComponent(`${branch.location.lat},${branch.location.lng}`);
  }
  return encodeURIComponent(branch.searchQuery);
}

function openGoogleMapsForBranch(branch?: ResolvedBranch): void {
  if (!branch) return;
  playHapticFeedback('tap');
  const lat = branch.location?.lat ?? branch.lat;
  const lng = branch.location?.lng ?? branch.lng;
  const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  try {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = url;
    }
  } catch {
    try {
      window.location.href = url;
    } catch {
      // Ignore navigation errors
    }
  }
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
      title={`HEALTH MATCH — ${formatBranchName(branch.name)}`}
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
        scale={isSelected ? 1.25 : 1.0}
      />
    </AdvancedMarker>
  );
}

interface MapWorkspaceProps {
  branches: ResolvedBranch[];
  visibleBranches: ResolvedBranch[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  userCoords: { lat: number; lng: number } | null;
  routeTargetId: string | null;
  onRouteComputed: (summary: { distanceKm: string; durationMin: string } | null, error: string | null) => void;
  onSelectBranchForOrder: (branchName: string) => void;
}

function MapWorkspace({
  branches,
  visibleBranches,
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
  const routesLib = useMapsLibrary('routes');

  const [activeMarker, setActiveMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [authOrQuotaFailed, setAuthOrQuotaFailed] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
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
    if (!map) return;
    const found = branches.find((b) => b.id === selectedBranchId);
    if (found?.location) {
      map.panTo(found.location);
      map.setZoom(getZoomForBranch(found));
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
    const query = getEmbedQuery(selectedBranch);
    return (
      <div className="space-y-3">
        <div className="relative h-[360px] sm:h-[460px] md:h-[520px] w-full overflow-hidden rounded-2xl border border-orange-200/70 dark:border-teal-800/70 bg-[#FFF9F2] dark:bg-[#081F26] shadow-[0_8px_28px_-12px_rgba(15,76,92,0.14)]">
          <iframe
            title={`خريطة ${formatBranchName(selectedBranch?.name || 'طوسون')}`}
            src={`https://maps.google.com/maps?q=${query}&hl=ar&z=14&output=embed`}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/80 dark:border-teal-800/70 bg-[#FFF9F2] dark:bg-[#0A252D] px-3.5 py-2.5 text-xs">
          <span className="font-bold text-[#0F4C5C] dark:text-teal-100">
            {formatBranchName(selectedBranch?.name || '')} · {selectedBranch?.formattedAddress}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openGoogleMapsForBranch(selectedBranch)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>افتح الخريطة</span>
            </button>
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
      className="relative h-[360px] sm:h-[460px] md:h-[560px] w-full overflow-hidden rounded-2xl border border-orange-200/70 dark:border-teal-800/70 shadow-[0_8px_28px_-12px_rgba(15,76,92,0.14)] touch-pan-y"
    >
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#FFF9F2] dark:bg-[#081F26]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F4C5C] dark:text-teal-100">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF5E1A]" />
            <span>جارٍ تحميل خريطة فروع HEALTH MATCH...</span>
          </div>
        </div>
      )}

      <GoogleMap
        defaultCenter={ALEXANDRIA_DEFAULT_CENTER}
        defaultZoom={11}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={() => setInfoOpen(false)}
        style={{ width: '100%', height: '100%', minHeight: '360px' }}
      >
        {visibleBranches.map((branch, idx) => (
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
            <div className="p-1 max-w-[240px] space-y-2 text-[#17252A]" dir="rtl">
              <div className="font-display text-sm font-extrabold text-[#0F4C5C]">
                HEALTH MATCH · {formatBranchName(selectedBranch.name)}
              </div>
              <p className="text-xs text-slate-600">{selectedBranch.formattedAddress}</p>
              <p className="text-xs text-slate-500">
                زمن التوصيل عبر {selectedBranch.phone || '15260'}: {selectedBranch.deliveryEta}
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('success');
                  onSelectBranchForOrder(selectedBranch.name);
                }}
                className="w-full rounded-lg bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-1.5 text-xs font-bold text-white hover:from-[#E64D0D] hover:to-[#F57C00]"
              >
                اطلب من {formatBranchName(selectedBranch.name)}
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
  const branches = useMemo<ResolvedBranch[]>(
    () =>
      BRANCH_SEEDS.map((b) => ({
        ...b,
        formattedAddress: b.address,
        location: { lat: b.lat, lng: b.lng },
        loading: false,
      })),
    []
  );

  const [activeRegion, setActiveRegion] = useState<'all' | BranchRegion>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    () => BRANCH_SEEDS.find((b) => b.name === selectedBranchName)?.id || BRANCH_SEEDS[0].id
  );
  const [geoEnabled, setGeoEnabled] = useState(false);
  const [locatingNearest, setLocatingNearest] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [nearestBranchBanner, setNearestBranchBanner] = useState<{
    branch: ResolvedBranch;
    distanceKm: string;
  } | null>(null);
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
  const [galleryBranchId, setGalleryBranchId] = useState<string | null>(null);
  const [gallerySlideIndex, setGallerySlideIndex] = useState(0);
  const [failedBranchImages, setFailedBranchImages] = useState<Record<string, boolean>>({});

  const watchIdRef = useRef<number | null>(null);

  const regionCounts = useMemo(() => {
    const counts: Record<BranchRegion, number> = {
      'شرق الإسكندرية': 0,
      'غرب الإسكندرية والساحل': 0,
      'الدلتا والقاهرة': 0,
    };
    for (const b of branches) {
      counts[b.region] = (counts[b.region] || 0) + 1;
    }
    return counts;
  }, [branches]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      const regionMatch = activeRegion === 'all' || b.region === activeRegion;
      if (!regionMatch) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.address.toLowerCase().includes(q) ||
        b.region.toLowerCase().includes(q)
      );
    });
  }, [branches, activeRegion, searchQuery]);

  const handleRegionChange = (nextRegion: 'all' | BranchRegion) => {
    playHapticFeedback('tap');
    setActiveRegion(nextRegion);
    const matching =
      nextRegion === 'all'
        ? branches
        : branches.filter((b) => b.region === nextRegion);
    if (matching.length > 0 && !matching.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(matching[0].id);
      setRouteSummary(null);
      setRouteError(null);
    }
  };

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
          const title = `HEALTH MATCH · ${formatBranchName(closest.name)} قريب منك`;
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
      setGeoError('تعذر تحديد إحداثيات الفرع المختار.');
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

  const findNearestBranch = () => {
    playHapticFeedback('tap');
    setGeoError(null);

    try {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setGeoError('جهازك أو المتصفح لا يدعم تحديد الموقع الجغرافي (GPS).');
        return;
      }

      setLocatingNearest(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          try {
            const coords = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            };
            setUserCoords(coords);
            let bestBranch: ResolvedBranch | null = null;
            let bestKm = Infinity;
            for (const branch of branches) {
              const target = branch.location || { lat: branch.lat, lng: branch.lng };
              const km = haversineDistanceKm(coords, target);
              if (km < bestKm) {
                bestKm = km;
                bestBranch = branch;
              }
            }

            if (bestBranch) {
              const distanceKm = bestKm.toFixed(1);
              setSelectedBranchId(bestBranch.id);
              setActiveRegion('all');
              setSearchQuery('');
              setRouteSummary(null);
              setRouteError(null);
              setNearestBranchBanner({ branch: bestBranch, distanceKm });
              playHapticFeedback('success');
            }
          } catch {
            setGeoError('حدث خطأ أثناء حساب المسافة لأقرب فرع.');
          } finally {
            setLocatingNearest(false);
          }
        },
        (err) => {
          setLocatingNearest(false);
          playHapticFeedback('alert');
          if (err?.code === 1) {
            setGeoError(
              'تم رفض إذن الموقع. يرجى تفعيل إذن الموقع (Location Permission) من إعدادات الهاتف أو المتصفح لعرض أقرب فرع لك.'
            );
          } else if (err?.code === 2) {
            setGeoError(
              'تعذر الوصول لإشارة الـ GPS — تأكد من فتح خدمة الموقع (Location Services) على هاتفك وحاول مجدداً.'
            );
          } else if (err?.code === 3) {
            setGeoError('انتهت مهلة تحديد الموقع. تأكد من فتح الـ GPS وحاول مرة أخرى.');
          } else {
            setGeoError('تعذر تحديد موقعك الحالي. تأكد من تفعيل GPS وإعطاء إذن الموقع.');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    } catch {
      setLocatingNearest(false);
      setGeoError('تعذر طلب الموقع الجغرافي في هذا المتصفح.');
    }
  };

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0],
    [branches, selectedBranchId]
  );

  const galleryBranch = useMemo(
    () => (galleryBranchId ? branches.find((b) => b.id === galleryBranchId) || null : null),
    [branches, galleryBranchId]
  );

  const openBranchGallery = (branchId: string) => {
    playHapticFeedback('tap');
    setGalleryBranchId(branchId);
    setGallerySlideIndex(0);
  };

  useEffect(() => {
    if (!galleryBranch) return;
    const photosCount = galleryBranch.gallery?.length || 1;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGalleryBranchId(null);
      } else if (e.key === 'ArrowLeft') {
        setGallerySlideIndex((idx) => (idx + 1) % photosCount);
      } else if (e.key === 'ArrowRight') {
        setGallerySlideIndex((idx) => (idx - 1 + photosCount) % photosCount);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [galleryBranch]);

  return (
    <div className="space-y-7 pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/70 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <MapPin className="w-4 h-4" />
            <span>شبكة فروع HEALTH MATCH المعتمدة في مصر</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-100 mt-1">
            فروع الإسكندرية والساحل والدلتا والقاهرة ({branches.length} فرعاً)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {branches.length} فرعاً معتمداً لمنتجات الحساسية عبر شرق وغرب الإسكندرية، الساحل الشمالي ومرسى مطروح، الدلتا والقاهرة مع معرض صور لكل فرع وخدمة التوصيل 15260.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={findNearestBranch}
            disabled={locatingNearest}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E64D0D] hover:to-[#F57C00] disabled:opacity-60 transition-all min-h-[44px]"
          >
            {locatingNearest ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span>{locatingNearest ? 'جارٍ تحديد موقعك...' : 'أقرب فرع لي'}</span>
          </button>

          <button
            type="button"
            onClick={toggleGeofencing}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors min-h-[44px] ${
              geoEnabled
                ? 'bg-[#0F4C5C] text-white'
                : 'border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0A252D] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
            }`}
          >
            {geoEnabled ? <Bell className="w-4 h-4 text-amber-300" /> : <BellOff className="w-4 h-4" />}
            <span>{geoEnabled ? 'تنبيهات القرب مفعّلة' : 'تنبيهات القرب'}</span>
          </button>

          <button
            type="button"
            onClick={simulateProximityNearSelected}
            className="inline-flex items-center gap-2 rounded-xl border border-[#FF5E1A]/40 bg-[#FFF5EA] dark:bg-[#19282F] px-4 py-2.5 text-sm font-bold text-[#FF5E1A] hover:bg-orange-100/70 dark:hover:bg-[#22353E] transition-colors min-h-[44px]"
          >
            <Compass className="w-4 h-4" />
            <span>تجربة تنبيه القرب</span>
          </button>
        </div>
      </div>

      {nearestBranchBanner && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 dark:border-emerald-600/50 bg-gradient-to-l from-emerald-50 via-white to-[#FFF7ED] dark:from-[#0C2B27] dark:via-[#0B232B] dark:to-[#18272D] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0">
              <LocateFixed className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-sm sm:text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
                أقرب فرع لك: {formatBranchName(nearestBranchBanner.branch.name)}{' '}
                <span className="text-[#FF5E1A] tabular-nums">
                  (يبعد {nearestBranchBanner.distanceKm} كم)
                </span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {nearestBranchBanner.branch.formattedAddress} · التوصيل {nearestBranchBanner.branch.deliveryEta}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openGoogleMapsForBranch(nearestBranchBanner.branch)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B3B49] min-h-[40px]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>افتح الخريطة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('success');
                onSelectBranchForOrder(nearestBranchBanner.branch.name);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3.5 py-2 text-xs font-bold text-white min-h-[40px]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>اطلب من الفرع</span>
            </button>
          </div>
        </div>
      )}

      {nearbyBranchAlert && (
        <div
          role="status"
          className="rounded-2xl border border-[#FF5E1A]/40 bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] dark:from-[#1A2A2F] dark:via-[#11252C] dark:to-[#0C2926] p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-[#FF5E1A] shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-100">
                تنبيه النطاق الجغرافي: أنت على بُعد {nearbyBranchAlert.distanceKm} كم من {formatBranchName(nearbyBranchAlert.branchName)}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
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
        <p className="rounded-xl border border-amber-200 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          {geoError}
        </p>
      )}

      {/* Region Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleRegionChange('all')}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all min-h-[40px] ${
              activeRegion === 'all'
                ? 'bg-[#0F4C5C] text-white shadow-sm'
                : 'border border-orange-200/80 dark:border-teal-800/80 bg-white dark:bg-[#0A2229] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
            }`}
          >
            الكل ({branches.length})
          </button>
          {BRANCH_REGIONS.map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => handleRegionChange(region)}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all min-h-[40px] ${
                activeRegion === region
                  ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm'
                  : 'border border-orange-200/80 dark:border-teal-800/80 bg-white dark:bg-[#0A2229] text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A]'
              }`}
            >
              {region} ({regionCounts[region]})
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن فرع أو مدينة..."
            className="w-full rounded-xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#0A2229] pr-10 pl-3.5 py-2 text-xs sm:text-sm text-[#0F4C5C] dark:text-teal-100 placeholder:text-slate-400 min-h-[40px] focus:border-[#FF5E1A] focus:outline-none"
          />
        </div>
      </div>

      {/* Quick Mobile Branch Chips */}
      <div className="flex lg:hidden gap-2 overflow-x-auto pb-1">
        {filteredBranches.map((branch) => {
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
                  : 'border border-orange-200 dark:border-teal-800 bg-white dark:bg-[#0A2229] text-[#0F4C5C] dark:text-teal-100'
              }`}
            >
              {formatBranchName(branch.name)}
            </button>
          );
        })}
      </div>

      {/* Main Split: Branch List (Right) + Interactive Map (Left) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="order-2 lg:order-1 lg:col-span-5 space-y-3 lg:max-h-[600px] lg:overflow-y-auto lg:pl-1.5">
          {filteredBranches.length === 0 ? (
            <div className="rounded-2xl border border-orange-200/70 dark:border-teal-800/70 bg-white dark:bg-[#0A2229] p-6 text-center text-sm text-slate-600 dark:text-slate-300">
              لا توجد فروع مطابقة لبحثك. جرّب اختيار «الكل» أو كتابة اسم منطقة أخرى.
            </div>
          ) : (
            filteredBranches.map((branch) => {
              const isSelected = branch.id === selectedBranchId;
              const distanceKm =
                userCoords && branch.location
                  ? haversineDistanceKm(userCoords, branch.location).toFixed(1)
                  : null;
              const coverPhoto = branch.heroImage || branch.gallery?.[0]?.url || '';
              const galleryCount = branch.gallery?.length || 0;
              const coverFailed = Boolean(failedBranchImages[`card-${branch.id}`]) || !coverPhoto;

              return (
                <div
                  key={branch.id}
                  className={`rounded-2xl border overflow-hidden transition-all ${
                    isSelected
                      ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FFF3E3] via-[#FFF9F0] to-[#ECFDF5] dark:from-[#1B2B30] dark:via-[#0F262E] dark:to-[#0C2B27] shadow-sm'
                      : 'border-orange-200/70 dark:border-teal-800/70 bg-white dark:bg-[#0A2229] hover:border-[#FF8A00]'
                  }`}
                >
                  {/* Branch Cover Photo + Gallery Trigger */}
                  <button
                    type="button"
                    onClick={() => openBranchGallery(branch.id)}
                    aria-label={`عرض صور وتفاصيل ${formatBranchName(branch.name)}`}
                    className="group relative block w-full aspect-[16/9] overflow-hidden bg-gradient-to-br from-[#0F4C5C] to-[#137868]"
                  >
                    {!coverFailed ? (
                      <img
                        src={coverPhoto}
                        alt={`${formatBranchName(branch.name)} — ${branch.region}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedBranchImages((prev) => ({
                            ...prev,
                            [`card-${branch.id}`]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-white/90">
                        <Camera className="w-7 h-7" />
                        <span className="text-xs font-bold">{formatBranchName(branch.name)}</span>
                      </div>
                    )}
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between gap-2 text-white">
                      <span className="text-xs font-extrabold truncate">
                        {formatBranchName(branch.name)} · {branch.region}
                      </span>
                      {galleryCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-black/55 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold tabular-nums shrink-0">
                          <Images className="w-3.5 h-3.5 text-amber-300" />
                          <span>{galleryCount} صور · عرض المعرض</span>
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="p-4">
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
                        <h2 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-100">
                          {formatBranchName(branch.name)}
                        </h2>
                        <span className="text-xs font-semibold text-[#FF5E1A] tabular-nums shrink-0">
                          {branch.region} · {branch.deliveryEta}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {branch.formattedAddress}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {branch.services.join(' · ')}
                        {distanceKm ? ` · يبعد ${distanceKm} كم` : ''}
                      </p>
                    </button>

                    <div className="mt-3 pt-3 border-t border-orange-200/60 dark:border-teal-800/60 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openGoogleMapsForBranch(branch)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B3B49] min-h-[40px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>افتح الخريطة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openBranchGallery(branch.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 dark:border-amber-600/50 bg-[#FFF7EB] dark:bg-[#19282F] px-3.5 py-2 text-xs font-bold text-[#B45309] dark:text-amber-200 hover:border-[#FF5E1A] min-h-[40px]"
                      >
                        <Images className="w-3.5 h-3.5" />
                        <span>صور وتفاصيل الفرع</span>
                      </button>

                      {isSelected && (
                        <>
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
                                  'اضغط «أقرب فرع لي» أو «تجربة تنبيه القرب» أولاً لتحديد موقعك وعرض المسار.'
                                );
                                return;
                              }
                              setRouteTargetId(branch.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0D2E36] px-3.5 py-2 text-xs font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[40px]"
                          >
                            <Navigation className="w-3.5 h-3.5 text-[#FF5E1A]" />
                            <span>رسم المسار</span>
                          </button>

                          <a
                            href={`tel:${branch.phone || '15260'}`}
                            onClick={() => playHapticFeedback('tap')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0A2229] px-3.5 py-2 text-xs font-mono font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[40px]"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#FF5E1A]" />
                            <span>{branch.phone || '15260'}</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7 space-y-4 lg:sticky lg:top-24">
          {mapsApiKey ? (
            <APIProvider
              apiKey={mapsApiKey}
              libraries={['marker', 'routes']}
              language="ar"
              region="EG"
            >
              <MapWorkspace
                branches={branches}
                visibleBranches={filteredBranches}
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
              <div className="h-[360px] sm:h-[460px] md:h-[520px] w-full overflow-hidden rounded-2xl border border-orange-200/70 dark:border-teal-800/70 bg-[#FFF9F2] dark:bg-[#081F26]">
                <iframe
                  title={`خريطة ${formatBranchName(selectedBranch.name)}`}
                  src={`https://maps.google.com/maps?q=${getEmbedQuery(selectedBranch)}&hl=ar&z=14&output=embed`}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/70 dark:border-teal-800/70 bg-[#FFF9F2] dark:bg-[#0A252D] px-3.5 py-2.5 text-xs">
                <span className="font-bold text-[#0F4C5C] dark:text-teal-100">
                  {formatBranchName(selectedBranch.name)} · {selectedBranch.formattedAddress}
                </span>
                <button
                  type="button"
                  onClick={() => openGoogleMapsForBranch(selectedBranch)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>افتح الخريطة</span>
                </button>
              </div>
            </div>
          )}

          {routeSummary && (
            <div className="rounded-xl border border-orange-200 dark:border-teal-800 bg-[#FFF5EA] dark:bg-[#102930] px-4 py-3 flex items-center justify-between text-sm">
              <span className="font-semibold text-[#0F4C5C] dark:text-teal-100">
                المسار إلى {formatBranchName(selectedBranch.name)}:{' '}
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
            <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200">
              {routeError}
            </div>
          )}
        </div>
      </div>

      {/* Branch Details & Offline Photo Gallery Modal */}
      {galleryBranch && (() => {
        const photos = galleryBranch.gallery && galleryBranch.gallery.length > 0
          ? galleryBranch.gallery
          : galleryBranch.heroImage
            ? [{ url: galleryBranch.heroImage, caption: formatBranchName(galleryBranch.name) }]
            : [];
        const safeIdx = photos.length > 0 ? gallerySlideIndex % photos.length : 0;
        const activePhoto = photos[safeIdx];
        const modalDist =
          userCoords && galleryBranch.location
            ? haversineDistanceKm(userCoords, galleryBranch.location).toFixed(1)
            : null;
        const slideFailed =
          !activePhoto || Boolean(failedBranchImages[`modal-${galleryBranch.id}-${safeIdx}`]);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`معرض صور وتفاصيل ${formatBranchName(galleryBranch.name)}`}
            onClick={() => setGalleryBranchId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#06181F]/75 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl rounded-3xl border border-orange-200/80 dark:border-teal-700/70 bg-white dark:bg-[#091F26] overflow-hidden my-auto max-h-[92vh] overflow-y-auto hm-shadow-hero"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-orange-100 dark:border-teal-800/70">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#FF5E1A]">
                    {galleryBranch.region} · التوصيل {galleryBranch.deliveryEta}
                    {modalDist ? ` · يبعد ${modalDist} كم` : ''}
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50 truncate">
                    {formatBranchName(galleryBranch.name)}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setGalleryBranchId(null)}
                  aria-label="إغلاق تفاصيل الفرع"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 dark:border-teal-700 text-[#0F4C5C] dark:text-teal-100 hover:bg-[#FFF5EA] dark:hover:bg-[#0F2F39] shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Photo Gallery Carousel */}
              <div className="p-4 sm:p-5 space-y-3">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F4C5C] to-[#137868]">
                  {!slideFailed && activePhoto ? (
                    <img
                      src={activePhoto.url}
                      alt={activePhoto.caption}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedBranchImages((prev) => ({
                          ...prev,
                          [`modal-${galleryBranch.id}-${safeIdx}`]: true,
                        }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-white">
                      <Camera className="w-9 h-9" />
                      <span className="text-sm font-bold">{formatBranchName(galleryBranch.name)}</span>
                    </div>
                  )}

                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20"
                    aria-hidden="true"
                  />

                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          setGallerySlideIndex((i) => (i - 1 + photos.length) % photos.length);
                        }}
                        aria-label="الصورة السابقة"
                        className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          setGallerySlideIndex((i) => (i + 1) % photos.length);
                        }}
                        aria-label="الصورة التالية"
                        className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {activePhoto && (
                    <div className="absolute bottom-3 right-3 left-3 flex items-center justify-between gap-2 text-white">
                      <p className="text-xs sm:text-sm font-bold truncate">
                        {activePhoto.caption}
                      </p>
                      <span className="font-mono text-xs font-bold bg-black/55 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                        {safeIdx + 1} / {photos.length}
                      </span>
                    </div>
                  )}
                </div>

                {/* Clickable Thumbnails */}
                {photos.length > 1 && (
                  <div className="grid grid-cols-4 gap-2.5">
                    {photos.map((photo, idx) => {
                      const active = idx === safeIdx;
                      return (
                        <button
                          key={`${photo.url}-${idx}`}
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            setGallerySlideIndex(idx);
                          }}
                          className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 transition-all ${
                            active
                              ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/30'
                              : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={photo.url}
                            alt={photo.caption}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Branch Address, Services & Direct Actions */}
                <div className="pt-2 border-t border-orange-100 dark:border-teal-800/70 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-bold text-[#0F4C5C] dark:text-teal-100">
                      {galleryBranch.formattedAddress}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      الأقسام والخدمات: {galleryBranch.services.join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openGoogleMapsForBranch(galleryBranch)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0B3B49] min-h-[42px]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>افتح الخريطة</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('success');
                        setSelectedBranchId(galleryBranch.id);
                        setGalleryBranchId(null);
                        onSelectBranchForOrder(galleryBranch.name);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs font-bold text-white shadow-sm min-h-[42px]"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>اطلب من هذا الفرع</span>
                    </button>

                    <a
                      href={`tel:${galleryBranch.phone || '15260'}`}
                      onClick={() => playHapticFeedback('tap')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-white dark:bg-[#0A2229] px-4 py-2.5 text-xs font-mono font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[42px]"
                    >
                      <Phone className="w-4 h-4 text-[#FF5E1A]" />
                      <span>اتصال {galleryBranch.phone || '15260'}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
