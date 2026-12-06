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
  };
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  residential?: string;
  quarter?: string;
  city_district?: string;
  road?: string;
  village?: string;
  town?: string;
  city?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
}

interface AddressLocatorProps {
  onSaveAddress: (address: SavedAddress) => Promise<void> | void;
  initialAddress?: SavedAddress | null;
  fallbackLocation?: string;
  autoDetectFirst?: boolean;
}

const DEFAULT_COORDS = { lat: 12.9716, lng: 77.5946 };

export const AddressLocator: React.FC<AddressLocatorProps> = ({
  onSaveAddress,
  initialAddress = null,
  autoDetectFirst = !initialAddress,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseTimerRef = useRef<number | null>(null);
  const hasUserEditedPinRef = useRef(false);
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

  // Top search bar (Photon)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PhotonFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // GPS state
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsDetected, setGpsDetected] = useState(false);

  // Reverse geocoded locality state (Nominatim)
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [detectedArea, setDetectedArea] = useState(initialAddress?.area || '');
  const [detectedCity, setDetectedCity] = useState(initialAddress?.city || '');
  const [detectedState, setDetectedState] = useState(initialAddress?.state || '');

  // Bottom form fields
  const [houseNo, setHouseNo] = useState(initialAddress?.houseNo || '');
  const [landmark, setLandmark] = useState(initialAddress?.landmark || '');
  const [pincode, setPincode] = useState(initialAddress?.pincode || '');
  const [label, setLabel] = useState<AddressLabel>(initialAddress?.label || 'Home');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort();
    }
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    setIsReverseGeocoding(true);
    setReverseError(null);

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat.toFixed(6)
      )}&lon=${encodeURIComponent(lng.toFixed(6))}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });
      if (!res.ok) {
        throw new Error(`Reverse geocode error: ${res.status}`);
      }
      const data = (await res.json()) as {
        address?: NominatimAddress;
        display_name?: string;
      };
      const addr = data.address || {};

      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.residential ||
        addr.quarter ||
        addr.city_district ||
        addr.village ||
        addr.road ||
        (data.display_name ? data.display_name.split(',')[0]?.trim() : '') ||
        '';
      const city =
        addr.city || addr.town || addr.state_district || addr.county || addr.village || '';
      const state = addr.state || '';
      const rawPin = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);

      setDetectedArea(area);
      setDetectedCity(city);
      setDetectedState(state);
      if (rawPin.length === 6 && !hasUserEditedPinRef.current) {
        setPincode(rawPin);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setReverseError('Unable to fetch exact street name. You can still enter your address below.');
    } finally {
      if (!controller.signal.aborted) {
        setIsReverseGeocoding(false);
      }
    }
  }, []);

  const requestLocationAndDetect = useCallback(
    (advanceOnSuccess: boolean) => {
      if (!navigator.geolocation) {
        setLocatingGps(false);
        setGpsError(
          'Location services are unavailable in this browser. Please enter your address manually.'
        );
        return;
      }

      setLocatingGps(true);
      setGpsError(null);
      hasUserEditedPinRef.current = false;

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setCenterCoords({ lat, lng });
          centerCoordsRef.current = { lat, lng };
          setGpsDetected(true);
          setLocatingGps(false);

          if (advanceOnSuccess) {
            setStep('address');
            void reverseGeocode(lat, lng);
          } else if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([lat, lng], 17, { duration: 0.75 });
          } else {
            void reverseGeocode(lat, lng);
          }
        },
        (geoErr) => {
          setLocatingGps(false);
          if (geoErr.code === geoErr.PERMISSION_DENIED) {
            setGpsError(
              'Location permission was denied. Allow location access in your browser or enter your address manually.'
            );
          } else if (geoErr.code === geoErr.TIMEOUT) {
            setGpsError(
              'Location detection timed out. Tap Retry or enter your address manually.'
            );
          } else {
            setGpsError(
              'Unable to auto-detect your GPS location. Tap Retry or enter your address manually.'
            );
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    },
    [reverseGeocode]
  );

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
    const map = L.map(container, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 16,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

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
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [step, reverseGeocode, initialAddress?.area, gpsDetected]);

  // Debounced (600ms) address search powered by Photon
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
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Search failed: ${res.status}`);
        }
        const data = (await res.json()) as { features?: PhotonFeature[] };
        setSearchResults(Array.isArray(data.features) ? data.features : []);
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
    const pickedPin = (props.postcode || '').replace(/\D/g, '').slice(0, 6);

    if (pickedArea) setDetectedArea(pickedArea);
    if (pickedCity) setDetectedCity(pickedCity);
    if (pickedState) setDetectedState(pickedState);
    if (pickedPin.length === 6) setPincode(pickedPin);

    setCenterCoords({ lat, lng });
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 16, { duration: 0.7 });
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

  // STEP 1: Ask for Location Permission & Auto-Detect First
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
            Step 1 of 2 • Location Access
          </div>
          <h3 className="text-base font-black text-text-main">
            {locatingGps
              ? 'Detecting Your Location...'
              : 'Allow Location Permission'}
          </h3>
          <p className="text-xs text-text-muted leading-relaxed">
            {locatingGps
              ? 'Please allow location permission when prompted so we can auto-detect your locality and PIN code before entering your address.'
              : 'Grant location access so we can auto-detect your delivery area first, then confirm your house and landmark details.'}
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
                Waiting for GPS...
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

  // STEP 2: Zepto-Style Map & Address Details Sheet
  return (
    <div className="space-y-4">
      {gpsDetected && (
        <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
          <Check className="w-4 h-4 shrink-0" />
          <span>Location auto-detected! Adjust the pin if needed and enter your address details below.</span>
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
            placeholder="Search locality, street, or PIN code..."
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
              Detecting GPS Location...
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

        {/* Fixed center delivery pin overlay */}
        <div className="pointer-events-none absolute inset-0 z-[450] flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div className="-translate-y-7 px-2.5 py-1 rounded-full bg-text-main text-bg-primary text-[10px] font-bold shadow-lg whitespace-nowrap mb-1">
              {isMapDragging ? 'Moving pin...' : 'Deliver here'}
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
                {isReverseGeocoding ? 'Detecting Area...' : 'Detected Location'}
              </span>
              <span className="text-[10px] font-mono text-text-muted">
                {centerCoords.lat.toFixed(4)}, {centerCoords.lng.toFixed(4)}
              </span>
            </div>
            <p className="text-xs font-bold text-text-main mt-0.5 leading-snug">
              {detectedArea || detectedCity
                ? [detectedArea, detectedCity, detectedState].filter(Boolean).join(', ')
                : 'Drag the map to auto-detect your locality'}
            </p>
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
