"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Loader2, X, CheckCircle2, Layers } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const SUDAN_CITY_COORDS: Record<string, [number, number]> = {
  "الخرطوم": [15.5007, 32.5599],
  "أم درمان": [15.6445, 32.4777],
  "بحري": [15.6358, 32.5363],
  "بورتسودان": [19.6158, 37.2164],
  "مدني": [14.4012, 33.5199],
  "عطبرة": [17.7022, 33.9864],
  "شندي": [16.6915, 33.4341],
  "كسلا": [15.4510, 36.3999],
  "القضارف": [14.0349, 35.3834],
  "الأبيض": [13.1842, 30.2167],
  "مروي": [18.4700, 31.8200],
  "دنقلا": [19.1698, 30.4749],
};

interface LocationPickerMapProps {
  city: string;
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number | null, lng: number | null) => void;
}

export function LocationPickerMap({ city, latitude, longitude, onChange }: LocationPickerMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [mapType, setMapType] = useState<"STREETS" | "SATELLITE">("STREETS");

  const createCustomIcon = () =>
    L.divIcon({
      className: "bayt-custom-pin",
      html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#047857;border:3px solid #47ecb5;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
    });

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const defaultCenter: [number, number] =
      latitude && longitude
        ? [latitude, longitude]
        : SUDAN_CITY_COORDS[city] || [15.5007, 32.5599];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: latitude && longitude ? 16 : 13,
      attributionControl: false,
    });

    const layer = L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&hl=ar&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
    }).addTo(map);
    tileLayerRef.current = layer;

    if (latitude && longitude) {
      const m = L.marker([latitude, longitude], {
        draggable: true,
        icon: createCustomIcon(),
      }).addTo(map);

      m.on("dragend", () => {
        const pos = m.getLatLng();
        onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      markerRef.current = m;
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        const m = L.marker([lat, lng], {
          draggable: true,
          icon: createCustomIcon(),
        }).addTo(map);
        m.on("dragend", () => {
          const pos = m.getLatLng();
          onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
        markerRef.current = m;
      }
      onChange(lat, lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Switch Google Maps layer between Streets and Satellite Hybrid
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    const lyrs = mapType === "SATELLITE" ? "y" : "m";
    tileLayerRef.current.setUrl(`https://mt{s}.google.com/vt/lyrs=${lyrs}&hl=ar&x={x}&y={y}&z={z}`);
  }, [mapType]);

  // Re-center map when city changes (only if no pin placed yet)
  useEffect(() => {
    if (!mapRef.current || (latitude && longitude)) return;
    const coords = SUDAN_CITY_COORDS[city];
    if (coords) {
      mapRef.current.setView(coords, 13);
    }
  }, [city]);

  // Sync external lat/lng updates (e.g. from GPS or Edit load)
  useEffect(() => {
    if (!mapRef.current) return;
    if (latitude && longitude) {
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        const m = L.marker([latitude, longitude], {
          draggable: true,
          icon: createCustomIcon(),
        }).addTo(mapRef.current);
        m.on("dragend", () => {
          const pos = m.getLatLng();
          onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
        markerRef.current = m;
      }
      mapRef.current.setView([latitude, longitude], 16);
    } else if (markerRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  const handleUseCurrentGPS = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("متصفحك أو جهازك لا يدعم تحديد الموقع GPS");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lng);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          setGpsError("يرجى السماح بالوصول إلى الموقع (GPS) أو تحديد الموقع يدوياً على الخريطة");
        } else {
          setGpsError("تعذر التقاط إشارة GPS حالياً، يمكنك النقر مباشرة على الخريطة لتحديد الموقع");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-brand-700" />
          <span>موقع الشقة على خرائط جوجل (GPS)</span>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentGPS}
            disabled={locating}
            className="inline-flex items-center gap-1.5 bg-brand-800 hover:bg-brand-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            {locating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>جاري تحديد موقعك...</span>
              </>
            ) : (
              <>
                <Navigation className="w-3.5 h-3.5 text-brand-300" />
                <span>التقاط موقعي الحالي (GPS)</span>
              </>
            )}
          </button>

          {latitude && longitude && (
            <button
              type="button"
              onClick={() => onChange(null, null)}
              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 px-2.5 py-1.5 rounded-xl text-xs font-bold transition"
              title="مسح الموقع"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {gpsError && (
        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] font-bold">
          {gpsError}
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-56 z-0" />

        {/* Google Maps View Switcher */}
        <button
          type="button"
          onClick={() => setMapType((prev) => (prev === "STREETS" ? "SATELLITE" : "STREETS"))}
          className="absolute top-2.5 left-2.5 z-[400] inline-flex items-center gap-1.5 bg-white/95 hover:bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-700 shadow-sm transition cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-brand-700" />
          <span>{mapType === "STREETS" ? "قمر صناعي (Google)" : "خريطة الشوارع"}</span>
        </button>

        {!latitude && !longitude && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-[400] bg-white/95 backdrop-blur-sm border border-slate-200 px-3 py-1 rounded-full text-[11px] font-bold text-slate-700 shadow-sm pointer-events-none whitespace-nowrap">
            اضغط على خريطة جوجل لوضع دبوس موقع الشقة أو استخدم زر GPS
          </div>
        )}
      </div>

      {latitude && longitude && (
        <div className="flex items-center justify-between text-[11px] bg-brand-50 border border-brand-200 px-3 py-2 rounded-xl text-brand-900 font-bold">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            تم تحديد الموقع الدقيق بنجاح
          </span>
          <span className="font-mono dir-ltr text-[10px] text-slate-600">
            {latitude}, {longitude}
          </span>
        </div>
      )}
    </div>
  );
}
