"use client";

import { useEffect, useRef } from "react";

interface Marker {
  lat: number;
  lng: number;
  label: string;
  color: "blue" | "green" | "red";
}

interface Props {
  markers: Marker[];
  destLat: number;
  destLng: number;
}

export default function MapPreview({ markers, destLat, destLng }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Dynamically import Leaflet to avoid SSR issues
    import("leaflet").then((L) => {
      if (!containerRef.current || mapRef.current) return;

      // Fix default icon paths in Next.js
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const allLats = [...markers.map(m => m.lat), destLat];
      const allLngs = [...markers.map(m => m.lng), destLng];
      const centerLat = allLats.reduce((a, b) => a + b, 0) / allLats.length;
      const centerLng = allLngs.reduce((a, b) => a + b, 0) / allLngs.length;

      const map = L.map(containerRef.current!).setView([centerLat, centerLng], 11);
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const colorMap: Record<string, string> = {
        green: "#10b981",
        blue: "#6366f1",
        red: "#ef4444",
      };

      markers.forEach((m) => {
        const icon = L.divIcon({
          className: "",
          html: `<div style="width:12px;height:12px;border-radius:50%;background:${colorMap[m.color]};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3)"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        });
        L.marker([m.lat, m.lng], { icon })
          .addTo(map)
          .bindPopup(`<strong>${m.label}</strong>`);
      });

      // Destination marker (star)
      const destIcon = L.divIcon({
        className: "",
        html: `<div style="width:18px;height:18px;border-radius:50%;background:#f59e0b;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:10px">🏁</div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([destLat, destLng], { icon: destIcon }).addTo(map).bindPopup("<strong>Ziel</strong>");

      // Fit bounds
      if (markers.length > 0) {
        const bounds = L.latLngBounds([
          ...markers.map(m => [m.lat, m.lng] as [number, number]),
          [destLat, destLng],
        ]);
        map.fitBounds(bounds, { padding: [30, 30] });
      }
    });

    return () => {
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {/* Leaflet CSS */}
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      />
      <div ref={containerRef} className="w-full h-56 rounded-2xl overflow-hidden z-0" />
    </>
  );
}
