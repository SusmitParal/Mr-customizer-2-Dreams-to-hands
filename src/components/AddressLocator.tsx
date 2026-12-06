import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Search,
  Navigation,
  MapPin,
  Loader2,
  AlertCircle,
  Home,
  Briefcase,
  Bookmark,
  Check,
  X,
  ShieldCheck,
  Crosshair,
} from 'lucide-react';
import { AddressLabel, SavedAddress } from '../types';

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    countrycode?: string;
  };
}

interface NominatimAddress {
  house_number?: string;
  house_name?: string;
  building?: string;
  amenity?: string;
  shop?: string;
  office?: string;
  road?: string;
  pedestrian?: string;
  residential?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country_code?: string;
}

interface AddressLocatorProps {
  onSaveAddress: (address: SavedAddress) => Promise<void> | void;
  initialAddress?: SavedAddress | null;
  fallbackLocation?: string;
  autoDetectFirst?: boolean;
}

const DEFAULT_COORDS = { lat: 20.5937, lng: 78.9629 };
const TARGET_ACCURACY_METERS = 30;
const GPS_SETTLE_WINDOW_MS = 4500;

function extractIndianPincode(raw?: string | null): string {
  if (!raw) return '';
  const match = raw.match(/\b([1-9]\d{5})\b/);
  if (match?.[1]) return match[1];
  const digits = raw.replace(/\D/g, '');
  return digits.length === 6 ? digits : '';
}

export const AddressLocator: React.FC<AddressLocatorProps> = ({
  onSaveAddress,
  initialAddress = null,
  autoDetectFirst = !initialAddress,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseTimerRef = useRef<number | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);
  const gpsSettleTimerRef = useRef<number | null>(null);
  const hasUserEditedPinRef = useRef(false);
  const hasUserEditedLandmarkRef = useRef(Boolean(initialAddress?.landmark));
  const autoRequestedOnMountRef = useRef(false);

  const startCoords = initialAddress
    ? { lat: initialAddress.lat, lng: initialAddress.lng }
    : DEFAULT_COORDS;

  const [step, setStep] = useState<'permission' | 'address'>(
    autoDetectFirst ? 'permission' : 'address'
  );
  const [centerCoords, setCenterCoords] = useState<{ lat: number; lng: number }>(startCoords);
  const centerCoordsRef = useRef(centerCoords);
  centerCoordsRef.current = centerCoords;

  const [isMapDragging, setIsMapDragging] = useState(false);

  // Top search bar (Photon + Nominatim PIN lookup)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PhotonFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // GPS state
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsDetected, setGpsDetected] = useState(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const gpsAccuracyRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);

  // Reverse geocoded locality state
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [detectedArea, setDetectedArea] = useState(initialAddress?.area || '');
  const [detectedCity, setDetectedCity] = useState(initialAddress?.city || '');
  const [detectedState, setDetectedState] = useState(initialAddress?.state || '');
  const [detectedStreetHint, setDetectedStreetHint] = useState('');

  // Bottom form fields
  const [houseNo, setHouseNo] = useState(initialAddress?.houseNo || '');
  const [landmark, setLandmark] = useState(initialAddress?.landmark || '');
  const [pincode, setPincode] = useState(initialAddress?.pincode || '');
  const [label, setLabel] = useState<AddressLabel>(initialAddress?.label || 'Home');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const clearGpsWatch = useCallback(() => {
    if (gpsWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    if (gpsSettleTimerRef.current !== null) {
      window.clearTimeout(gpsSettleTimerRef.current);
      gpsSettleTimerRef.current = null;
    }
  }, []);

  const updateAccuracyOverlay = useCallback(
    (lat: number, lng: number, accuracy: number) => {
      const map = mapInstanceRef.current;
      if (!map) return;
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      if (Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 2500) {
        accuracyCircleRef.current = L.circle([lat, lng], {
          radius: accuracy,
          color: '#AD603D',
          weight: 1.5,
          opacity: 0.55,
          fillColor: '#CE8966',
          fillOpacity: 0.14,
        }).addTo(map);
      }
    },
    []
  );

  const applyReverseAddress = useCallback(
    (parsed: {
      area: string;
      city: string;
      state: string;
      pin: string;
      streetHint: string;
    }) => {
      if (parsed.area) setDetectedArea(parsed.area);
      if (parsed.city) setDetectedCity(parsed.city);
      if (parsed.state) setDetectedState(parsed.state);
      setDetectedStreetHint(parsed.streetHint);
      if (parsed.pin.length === 6 && !hasUserEditedPinRef.current) {
        setPincode(parsed.pin);
      }
      if (parsed.streetHint && !hasUserEditedLandmarkRef.current) {
        setLandmark(parsed.streetHint);
      }
    },
    []
  );

  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      if (reverseAbortRef.current) {
        reverseAbortRef.current.abort();
      }
      const controller = new AbortController();
      reverseAbortRef.current = controller;

      setIsReverseGeocoding(true);
      setReverseError(null);

      try {
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat.toFixed(7)
        )}&lon=${encodeURIComponent(
          lng.toFixed(7)
        )}&zoom=18&addressdetails=1&accept-language=en`;

        const res = await fetch(nomUrl, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });

        if (res.ok) {
          const data = (await res.json()) as {
            address?: NominatimAddress;
            display_name?: string;
            name?: string;
          };
          const addr = data.address || {};

          const buildingOrRoad = [
            addr.building || addr.house_name || addr.amenity || addr.shop || addr.office,
            addr.road || addr.pedestrian,
          ]
            .filter(Boolean)
            .join(', ');

          const area =
            addr.neighbourhood ||
            addr.suburb ||
            addr.quarter ||
            addr.residential ||
            addr.city_district ||
            addr.village ||
            addr.road ||
            (data.display_name ? data.display_name.split(',')[0]?.trim() : '') ||
            '';

          const city =
            addr.city ||
            addr.town ||
            addr.municipality ||
            addr.village ||
            addr.state_district ||
            addr.county ||
            '';

          const state = addr.state || '';
          const pin =
            extractIndianPincode(addr.postcode) ||
            extractIndianPincode(data.display_name);

          applyReverseAddress({
            area,
            city,
            state,
            pin,
            streetHint: buildingOrRoad || data.name || '',
          });
          return;
        }

        throw new Error(`Nominatim HTTP ${res.status}`);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;

        // Fallback to Photon reverse geocoder for high reliability
        try {
          const photonRes = await fetch(
            `https://photon.komoot.io/reverse?lat=${encodeURIComponent(
              lat.toFixed(6)
            )}&lon=${encodeURIComponent(lng.toFixed(6))}`,
            { signal: controller.signal }
          );
          if (!photonRes.ok) throw new Error(`Photon HTTP ${photonRes.status}`);
          const photonData = (await photonRes.json()) as { features?: PhotonFeature[] };
          const p = photonData.features?.[0]?.properties;
          if (p) {
            const area =
              p.suburb || p.locality || p.district || p.street || p.name || '';
            const city = p.city || p.town || p.village || p.county || '';
            const state = p.state || '';
            const pin = extractIndianPincode(p.postcode);
            const streetHint = [p.name, p.street].filter(Boolean).join(', ');
            applyReverseAddress({ area, city, state, pin, streetHint });
            return;
          }
        } catch (fallbackErr: unknown) {
          if (fallbackErr instanceof DOMException && fallbackErr.name === 'AbortError') return;
        }

        setReverseError(
          'Could not auto-fill exact street name. Drag the pin slightly or enter your landmark below.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsReverseGeocoding(false);
        }
      }
    },
    [applyReverseAddress]
  );

  // High-precision GPS lock using watchPosition + accuracy stabilization
  const requestLocationAndDetect = useCallback(
    (advanceOnSuccess: boolean) => {
      if (!navigator.geolocation) {
        setLocatingGps(false);
        setGpsError(
          'Location services are unavailable in this browser. Please search or enter your address manually.'
        );
        return;
      }

      clearGpsWatch();
      setLocatingGps(true);
      setGpsError(null);
      hasUserEditedPinRef.current = false;

      let bestReading: GeolocationPosition | null = null;
      let finalized = false;

      const finalizePosition = (pos: GeolocationPosition) => {
        if (finalized) return;
        finalized = true;
        clearGpsWatch();

        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 0);

        setCenterCoords({ lat, lng });
        centerCoordsRef.current = { lat, lng };
        setGpsAccuracyMeters(acc > 0 ? acc : null);
        gpsAccuracyRef.current = acc > 0 ? { lat, lng, accuracy: acc } : null;
        setGpsDetected(true);
        setLocatingGps(false);

        const targetZoom = acc > 0 && acc <= 80 ? 18 : acc > 0 && acc <= 300 ? 17 : 15;

        if (advanceOnSuccess) {
          setStep('address');
          void reverseGeocode(lat, lng);
        } else if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([lat, lng], targetZoom, { duration: 0.7 });
          updateAccuracyOverlay(lat, lng, acc);
          void reverseGeocode(lat, lng);
        } else {
          void reverseGeocode(lat, lng);
        }
      };

      const handleGeoFailure = (geoErr: GeolocationPositionError) => {
        if (finalized) return;
        // If we already got a coarse reading before timeout, use the best one we have
        if (bestReading && geoErr.code === geoErr.TIMEOUT) {
          finalizePosition(bestReading);
          return;
        }
        finalized = true;
        clearGpsWatch();
        setLocatingGps(false);

        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsError(
            'Location permission was denied. Allow location access in browser site settings or enter your address manually.'
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setGpsError(
            'GPS signal took too long. Tap Retry near a window or search your locality manually.'
          );
        } else {
          setGpsError(
            'Unable to lock onto GPS. Tap Retry or enter your address manually.'
          );
        }
      };

      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (
            !bestReading ||
            (Number.isFinite(pos.coords.accuracy) &&
              pos.coords.accuracy < bestReading.coords.accuracy)
          ) {
            bestReading = pos;
            setGpsAccuracyMeters(Math.round(pos.coords.accuracy));
          }

          // Lock immediately if we get a sharp GPS fix (<= 30m)
          if (Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy <= TARGET_ACCURACY_METERS) {
            finalizePosition(pos);
          }
        },
        handleGeoFailure,
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        }
      );

      gpsWatchIdRef.current = watchId;

      // After settle window, commit the sharpest reading obtained so far
      gpsSettleTimerRef.current = window.setTimeout(() => {
        if (bestReading && !finalized) {
          finalizePosition(bestReading);
        }
      }, GPS_SETTLE_WINDOW_MS);
    },
    [clearGpsWatch, reverseGeocode, updateAccuracyOverlay]
  );

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      clearGpsWatch();
    };
  }, [clearGpsWatch]);

  // Step 1: Automatically ask for location permission & auto-detect on open
  useEffect(() => {
    if (step !== 'permission' || autoRequestedOnMountRef.current) return;
    autoRequestedOnMountRef.current = true;
    requestLocationAndDetect(true);
  }, [step, requestLocationAndDetect]);

  // Step 2: Initialize Leaflet map with OpenStreetMap tiles once in 'address' step
  useEffect(() => {
    if (step !== 'address') return;
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const initialCenter = centerCoordsRef.current;
    const accInfo = gpsAccuracyRef.current;
    const initialZoom =
      accInfo && accInfo.accuracy <= 80
        ? 18
        : initialAddress
        ? 17
        : accInfo
        ? 16
        : 15;

    const map = L.map(container, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    if (accInfo) {
      updateAccuracyOverlay(accInfo.lat, accInfo.lng, accInfo.accuracy);
    }

    map.on('movestart', () => {
      setIsMapDragging(true);
      if (reverseTimerRef.current) {
        window.clearTimeout(reverseTimerRef.current);
        reverseTimerRef.current = null;
      }
    });

    map.on('moveend', () => {
      setIsMapDragging(false);
      const c = map.getCenter();
      setCenterCoords({ lat: c.lat, lng: c.lng });

      if (reverseTimerRef.current) {
        window.clearTimeout(reverseTimerRef.current);
      }
      reverseTimerRef.current = window.setTimeout(() => {
        void reverseGeocode(c.lat, c.lng);
      }, 800);
    });

    mapInstanceRef.current = map;

    const sizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    if (!initialAddress?.area && !gpsDetected) {
      void reverseGeocode(initialCenter.lat, initialCenter.lng);
    }

    return () => {
      window.clearTimeout(sizeTimer);
      if (reverseTimerRef.current) {
        window.clearTimeout(reverseTimerRef.current);
      }
      if (reverseAbortRef.current) {
        reverseAbortRef.current.abort();
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [step, reverseGeocode, initialAddress, gpsDetected, updateAccuracyOverlay]);

  // Debounced (600ms) biased search powered by Photon + exact Indian PIN code lookup
  useEffect(() => {
    if (step !== 'address') return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const bias = centerCoordsRef.current;
        const isIndianPin = /^[1-9]\d{5}$/.test(trimmed);

        const photonPromise = fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&lat=${encodeURIComponent(
            bias.lat.toFixed(4)
          )}&lon=${encodeURIComponent(bias.lng.toFixed(4))}&lang=en&limit=6`,
          { signal: controller.signal }
        ).then(async (r) => {
          if (!r.ok) return [] as PhotonFeature[];
          const d = (await r.json()) as { features?: PhotonFeature[] };
          return Array.isArray(d.features) ? d.features : [];
        });

        const pinPromise = isIndianPin
          ? fetch(
              `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
                trimmed
              )}&countrycodes=in&format=jsonv2&addressdetails=1&limit=4`,
              { signal: controller.signal }
            ).then(async (r) => {
              if (!r.ok) return [] as PhotonFeature[];
              const items = (await r.json()) as Array<{
                lat: string;
                lon: string;
                display_name?: string;
                address?: NominatimAddress;
              }>;
              return items.map(
                (item): PhotonFeature => ({
                  geometry: {
                    coordinates: [Number(item.lon), Number(item.lat)],
                  },
                  properties: {
                    name: item.display_name?.split(',')[0] || `PIN ${trimmed}`,
                    suburb: item.address?.suburb || item.address?.neighbourhood || item.address?.village,
                    city:
                      item.address?.city ||
                      item.address?.town ||
                      item.address?.state_district ||
                      item.address?.county,
                    state: item.address?.state,
                    postcode: trimmed,
                    countrycode: 'IN',
                  },
                })
              );
            })
          : Promise.resolve([] as PhotonFeature[]);

        const [pinHits, photonHits] = await Promise.all([pinPromise, photonPromise]);

        // Prioritize Indian / PIN hits first, then remaining Photon hits
        const indiaFirst = [
          ...pinHits,
          ...photonHits.filter((f) => f.properties?.countrycode?.toUpperCase() === 'IN'),
          ...photonHits.filter((f) => f.properties?.countrycode?.toUpperCase() !== 'IN'),
        ].slice(0, 6);

        setSearchResults(indiaFirst);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSearchResults([]);
        setSearchError('Could not search addresses right now. Try dragging the map.');
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 600);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [searchQuery, step]);

  const handleSelectPhotonFeature = (feature: PhotonFeature) => {
    const coords = feature.geometry?.coordinates;
    if (!coords || coords.length < 2) return;
    const [lng, lat] = coords;
    const props = feature.properties || {};

    hasUserEditedPinRef.current = false;
    setGpsError(null);
    setSearchQuery('');
    setSearchResults([]);

    const pickedArea =
      props.suburb || props.locality || props.district || props.street || props.name || '';
    const pickedCity = props.city || props.town || props.village || props.county || '';
    const pickedState = props.state || '';
    const pickedPin = extractIndianPincode(props.postcode);

    if (pickedArea) setDetectedArea(pickedArea);
    if (pickedCity) setDetectedCity(pickedCity);
    if (pickedState) setDetectedState(pickedState);
    if (pickedPin.length === 6) setPincode(pickedPin);

    setCenterCoords({ lat, lng });
    if (accuracyCircleRef.current) {
      accuracyCircleRef.current.remove();
      accuracyCircleRef.current = null;
    }
    setGpsAccuracyMeters(null);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 17, { duration: 0.7 });
    } else {
      void reverseGeocode(lat, lng);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHouseNo = houseNo.trim();
    const cleanLandmark = landmark.trim();
    const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);

    if (!cleanHouseNo) {
      setFormError('Please enter your House / Flat / Floor No.');
      return;
    }
    if (!cleanLandmark) {
      setFormError('Please enter your Apartment / Building / Landmark.');
      return;
    }
    if (!/^[1-9]\d{5}$/.test(cleanPin)) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    const areaVal = detectedArea.trim() || detectedCity.trim() || 'Selected Locality';
    const cityVal = detectedCity.trim();
    const stateVal = detectedState.trim();
    const formattedAddress = [cleanHouseNo, cleanLandmark, areaVal, cityVal, stateVal, cleanPin]
      .filter(Boolean)
      .join(', ')
      .slice(0, 300);

    const payload: SavedAddress = {
      id: initialAddress?.id || `addr_${Date.now()}`,
      houseNo: cleanHouseNo.slice(0, 120),
      landmark: cleanLandmark.slice(0, 160),
      area: areaVal.slice(0, 160),
      city: cityVal.slice(0, 100),
      state: stateVal.slice(0, 100),
      pincode: cleanPin,
      label,
      lat: Number(centerCoords.lat.toFixed(6)),
      lng: Number(centerCoords.lng.toFixed(6)),
      formattedAddress,
    };

    setFormError(null);
    setIsSaving(true);
    try {
      await onSaveAddress(payload);
    } catch {
      setFormError('Failed to save address. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const formatPhotonSuggestion = (f: PhotonFeature) => {
    const p = f.properties || {};
    const primary =
      p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.locality || 'Selected Place';
    const secondary = [p.suburb || p.district, p.city || p.town || p.village, p.state, p.postcode]
      .filter(Boolean)
      .join(', ');
    return { primary, secondary };
  };

  const labelOptions: { value: AddressLabel; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'Home', icon: Home },
    { value: 'Work', icon: Briefcase },
    { value: 'Other', icon: Bookmark },
  ];

  // STEP 1: Ask for Location Permission & High-Accuracy Multi-Sample GPS Lock
  if (step === 'permission') {
    return (
      <div className="py-4 space-y-5 text-center">
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
          {locatingGps && (
            <span className="absolute inset-0 rounded-full bg-accent-primary/20 animate-ping" />
          )}
          <div className="relative w-16 h-16 rounded-full copper-btn flex items-center justify-center shadow-lg">
            {locatingGps ? (
              <Loader2 className="w-7 h-7 animate-spin text-white" />
            ) : (
              <Navigation className="w-7 h-7 text-white" />
            )}
          </div>
        </div>

        <div className="space-y-1.5 max-w-sm mx-auto">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-primary/10 border border-accent-primary/25 text-[10px] font-black uppercase tracking-wider text-accent-border">
            <ShieldCheck className="w-3.5 h-3.5 text-accent-primary" />
            Step 1 of 2 • Precision Location
          </div>
          <h3 className="text-base font-black text-text-main">
            {locatingGps
              ? 'Locking Exact GPS Coordinates...'
              : 'Allow Location Permission'}
          </h3>
          <p className="text-xs text-text-muted leading-relaxed">
            {locatingGps
              ? gpsAccuracyMeters
                ? `Refining accuracy (currently within ±${gpsAccuracyMeters}m)...`
                : 'Please allow browser location permission so we can pinpoint your exact street and PIN code.'
              : 'Grant location access so we can pinpoint your exact delivery coordinates first, then confirm your address.'}
          </p>
        </div>

        {gpsError && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-text-main flex items-start gap-2.5 text-left"
          >
            <AlertCircle className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
            <span>{gpsError}</span>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => requestLocationAndDetect(true)}
            disabled={locatingGps}
            className="w-full h-11 rounded-xl copper-btn text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {locatingGps ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Calibrating High-Accuracy GPS...
              </>
            ) : (
              <>
                <Navigation className="w-4 h-4" />
                Allow &amp; Detect My Location
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              clearGpsWatch();
              setLocatingGps(false);
              setGpsError(null);
              setStep('address');
            }}
            className="w-full h-10 rounded-xl bg-bg-primary border border-border-main hover:border-accent-primary/50 text-text-main text-xs font-bold transition-colors"
          >
            Enter Address Manually Instead
          </button>
        </div>
      </div>
    );
  }

  const isLowAccuracy = gpsAccuracyMeters !== null && gpsAccuracyMeters > 150;

  // STEP 2: Zepto-Style Map & Address Details Sheet
  return (
    <div className="space-y-4">
      {gpsDetected && (
        <div
          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs font-semibold ${
            isLowAccuracy
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Check className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isLowAccuracy
                ? `Approximate location (±${gpsAccuracyMeters}m) — drag map to pinpoint your building.`
                : gpsAccuracyMeters
                ? `Precise GPS locked (±${gpsAccuracyMeters}m)! Drag pin to fine-tune.`
                : 'Location detected! Adjust pin if needed and enter address below.'}
            </span>
          </div>
        </div>
      )}

      {/* Top Search Bar & Use Current Location Button */}
      <div className="space-y-2.5 relative">
        <div className="relative">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search area, street, building, or 6-digit PIN..."
            aria-label="Search delivery locality"
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-bg-primary border border-border-main text-xs font-medium text-text-main placeholder:text-text-muted/70 focus:outline-none focus:border-accent-primary transition-colors"
          />
          {isSearching ? (
            <Loader2 className="w-4 h-4 animate-spin text-accent-primary absolute right-3 top-1/2 -translate-y-1/2" />
          ) : searchQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
              }}
              aria-label="Clear search"
              className="p-1 text-text-muted hover:text-text-main absolute right-2.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {/* Search suggestions dropdown */}
        {searchResults.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-12 z-[600] max-h-56 overflow-y-auto rounded-2xl bg-bg-secondary border border-border-main shadow-2xl divide-y divide-border-main/50"
          >
            {searchResults.map((feature, idx) => {
              const { primary, secondary } = formatPhotonSuggestion(feature);
              return (
                <li key={`${primary}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => handleSelectPhotonFeature(feature)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-bg-primary transition-colors flex items-start gap-2.5"
                  >
                    <MapPin className="w-4 h-4 text-accent-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-text-main truncate">{primary}</p>
                      {secondary && (
                        <p className="text-[11px] text-text-muted truncate">{secondary}</p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          onClick={() => requestLocationAndDetect(false)}
          disabled={locatingGps}
          className="w-full h-10 rounded-xl bg-accent-primary/12 border border-accent-primary/35 hover:bg-accent-primary/18 text-accent-border text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          {locatingGps ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-accent-primary" />
              {gpsAccuracyMeters
                ? `Refining GPS (±${gpsAccuracyMeters}m)...`
                : 'Detecting Exact GPS...'}
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4 text-accent-primary" />
              Use Current Location
            </>
          )}
        </button>

        {(gpsError || searchError) && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-text-main flex items-start gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 text-accent-primary shrink-0 mt-0.5" />
            <span>{gpsError || searchError}</span>
          </div>
        )}
      </div>

      {/* Zepto-Style Fixed Center Pin Leaflet Map */}
      <div className="relative h-60 sm:h-64 w-full rounded-2xl overflow-hidden border border-border-main bg-bg-primary shadow-inner">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Floating Quick Re-center GPS button */}
        <button
          type="button"
          onClick={() => requestLocationAndDetect(false)}
          disabled={locatingGps}
          title="Recenter to my GPS"
          aria-label="Recenter to my GPS"
          className="absolute bottom-3 right-3 z-[460] w-9 h-9 rounded-xl bg-bg-secondary/95 border border-border-main shadow-lg flex items-center justify-center text-accent-primary hover:border-accent-primary transition-colors disabled:opacity-60"
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Crosshair className="w-4 h-4" />
          )}
        </button>

        {/* Fixed center delivery pin overlay */}
        <div className="pointer-events-none absolute inset-0 z-[450] flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div className="-translate-y-7 px-2.5 py-1 rounded-full bg-text-main text-bg-primary text-[10px] font-bold shadow-lg whitespace-nowrap mb-1">
              {isMapDragging ? 'Move map to place pin' : 'Order will be delivered here'}
            </div>
            <div
              className={`-translate-y-5 transition-transform duration-150 ${
                isMapDragging ? '-translate-y-7 scale-110' : ''
              }`}
            >
              <div className="w-9 h-9 rounded-full copper-btn flex items-center justify-center shadow-lg ring-2 ring-white">
                <MapPin className="w-4 h-4 text-white" />
              </div>
              <div className="w-0.5 h-2.5 bg-accent-border mx-auto rounded-b-full" />
            </div>
            <div
              className={`w-2.5 h-1 rounded-full bg-black/35 blur-[1px] -translate-y-4 transition-transform ${
                isMapDragging ? 'scale-75 opacity-60' : 'scale-100 opacity-100'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Bottom Address Details Sheet & Save */}
      <form onSubmit={handleSave} className="space-y-3.5">
        {/* Detected Locality Summary */}
        <div className="rounded-2xl bg-bg-primary border border-border-main p-3.5 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-accent-primary/12 border border-accent-primary/25 flex items-center justify-center shrink-0 mt-0.5">
            {isReverseGeocoding ? (
              <Loader2 className="w-4 h-4 animate-spin text-accent-primary" />
            ) : (
              <MapPin className="w-4 h-4 text-accent-primary" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-accent-border">
                {isReverseGeocoding ? 'Detecting Exact Area...' : 'Detected Delivery Area'}
              </span>
              <span className="text-[10px] font-mono text-text-muted">
                {centerCoords.lat.toFixed(5)}, {centerCoords.lng.toFixed(5)}
              </span>
            </div>
            <p className="text-xs font-bold text-text-main mt-0.5 leading-snug">
              {detectedArea || detectedCity
                ? [detectedArea, detectedCity, detectedState].filter(Boolean).join(', ')
                : 'Drag the map to auto-detect your locality'}
            </p>
            {detectedStreetHint && (
              <p className="text-[11px] text-text-muted mt-0.5 truncate">
                Near: {detectedStreetHint}
              </p>
            )}
            {reverseError && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">{reverseError}</p>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-text-muted mb-1">
              House / Flat / Floor No. *
            </label>
            <input
              type="text"
              value={houseNo}
              onChange={(e) => {
                setHouseNo(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g., Flat 402, 4th Floor"
              maxLength={120}
              required
              className="w-full h-10 px-3.5 rounded-xl bg-bg-primary border border-border-main text-xs font-medium text-text-main placeholder:text-text-muted/70 focus:outline-none focus:border-accent-primary"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-text-muted mb-1">
              Apartment / Building / Landmark *
            </label>
            <input
              type="text"
              value={landmark}
              onChange={(e) => {
                hasUserEditedLandmarkRef.current = e.target.value.trim().length > 0;
                setLandmark(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g., Copper Crest Residency, Near Metro Gate"
              maxLength={160}
              required
              className="w-full h-10 px-3.5 rounded-xl bg-bg-primary border border-border-main text-xs font-medium text-text-main placeholder:text-text-muted/70 focus:outline-none focus:border-accent-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-text-muted mb-1">
                PIN Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={pincode}
                onChange={(e) => {
                  hasUserEditedPinRef.current = true;
                  setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (formError) setFormError(null);
                }}
                placeholder="6-digit PIN"
                maxLength={6}
                required
                className="w-full h-10 px-3.5 rounded-xl bg-bg-primary border border-border-main text-xs font-bold tracking-wider text-text-main placeholder:text-text-muted/70 focus:outline-none focus:border-accent-primary"
              />
            </div>

            <div>
              <span className="block text-[10px] font-black uppercase tracking-wider text-text-muted mb-1">
                Save As
              </span>
              <div className="grid grid-cols-3 gap-1.5 h-10">
                {labelOptions.map(({ value, icon: Icon }) => {
                  const active = label === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setLabel(value)}
                      className={`rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all ${
                        active
                          ? 'copper-btn border-accent-border shadow-xs'
                          : 'bg-bg-primary border-border-main text-text-muted hover:text-text-main'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span>{value}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-semibold text-red-600 dark:text-red-400"
          >
            {formError}
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="w-full h-11 rounded-xl copper-btn text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Address...
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              Save Address &amp; Continue
            </>
          )}
        </button>
      </form>
    </div>
  );
};
