"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, ExternalLink, Layers } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export function PropertyMapView({
  latitude,
  longitude,
  title,
}: {
  latitude: number;
  longitude: number;
  title: string;
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [mapType, setMapType] = useState<"STREETS" | "SATELLITE">("STREETS");

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [latitude, longitude],
      zoom: 17,
      attributionControl: false,
      scrollWheelZoom: false,
    });

    const layer = L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&hl=ar&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
    }).addTo(map);
    tileLayerRef.current = layer;

    const icon = L.divIcon({
      className: "bayt-custom-pin",
      html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#047857;border:3px solid #47ecb5;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:9px;height:9px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 30],
    });

    L.marker([latitude, longitude], { icon }).addTo(map).bindPopup(title);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
    };
  }, [latitude, longitude, title]);

  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    const lyrs = mapType === "SATELLITE" ? "y" : "m";
    tileLayerRef.current.setUrl(`https://mt{s}.google.com/vt/lyrs=${lyrs}&hl=ar&x={x}&y={y}&z={z}`);
  }, [mapType]);

  return (
    <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-brand-700" />
          <span>الموقع الدقيق على خرائط جوجل</span>
        </h3>
        <a
          href={`https://www.google.com/maps?q=${latitude},${longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 bg-brand-800 hover:bg-brand-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm transition"
        >
          <span>فتح في خرائط جوجل</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-56 z-0" />
        <button
          type="button"
          onClick={() => setMapType((prev) => (prev === "STREETS" ? "SATELLITE" : "STREETS"))}
          className="absolute top-2.5 left-2.5 z-[400] inline-flex items-center gap-1.5 bg-white/95 hover:bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-700 shadow-sm transition cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-brand-700" />
          <span>{mapType === "STREETS" ? "قمر صناعي (Google)" : "خريطة الشوارع"}</span>
        </button>
      </div>
    </div>
  );
}
