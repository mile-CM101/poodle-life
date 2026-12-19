"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapVetMarker {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  is24h: boolean;
  distanceKm: number | null;
}

interface VetInteractiveMapProps {
  center: { lat: number; lng: number };
  vets: MapVetMarker[];
  selectedVetId: string | null;
  favoriteIds: string[];
  onSelectVet: (vetId: string) => void;
}

export default function VetInteractiveMap({
  center,
  vets,
  selectedVetId,
  favoriteIds,
  onSelectVet,
}: VetInteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectVet);

  useEffect(() => {
    onSelectRef.current = onSelectVet;
  }, [onSelectVet]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // User location marker
    const userIcon = L.divIcon({
      className: "",
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 4px rgba(37,99,235,0.22);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker([center.lat, center.lng], { icon: userIcon })
      .bindTooltip("目前查詢位置", { direction: "top", offset: [0, -8] })
      .addTo(group);

    const bounds: Array<[number, number]> = [[center.lat, center.lng]];
    const validVets = vets.filter(
      (v): v is MapVetMarker & { lat: number; lng: number } =>
        typeof v.lat === "number" && typeof v.lng === "number"
    );

    for (const vet of validVets) {
      const isSelected = vet.id === selectedVetId;
      const isFav = favoriteIds.includes(vet.id);
      const bg = isSelected
        ? "#1B3B2B"
        : vet.is24h
          ? "#C95C42"
          : "#9A633A";
      const size = isSelected ? 36 : 26;
      const label = isFav ? "★" : vet.is24h ? "24" : "+";

      const icon = L.divIcon({
        className: "",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#FFFFFF;font-size:${
          isSelected ? 14 : vet.is24h ? 10 : 14
        }px;font-weight:700;border:${isSelected ? 3.5 : 2}px solid #FFFFFF;box-shadow:${
          isSelected
            ? "0 0 0 4px rgba(27,59,43,0.28), 0 4px 12px rgba(0,0,0,0.35)"
            : "0 3px 10px rgba(0,0,0,0.28)"
        };cursor:pointer;transition:transform 0.15s;">${label}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([vet.lat, vet.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : isFav ? 500 : 100,
      });

      marker.bindTooltip(
        `${vet.name}${vet.distanceKm !== null ? ` (${vet.distanceKm.toFixed(1)} km)` : ""}`,
        {
          direction: "top",
          offset: [0, -(size / 2)],
          permanent: isSelected,
        }
      );

      marker.on("click", () => {
        onSelectRef.current(vet.id);
      });

      marker.addTo(group);
      bounds.push([vet.lat, vet.lng]);
    }

    if (selectedVetId) {
      const sel = validVets.find((v) => v.id === selectedVetId);
      if (sel) {
        map.panTo([sel.lat, sel.lng], { animate: true });
        return;
      }
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
    } else {
      map.setView([center.lat, center.lng], 14);
    }
  }, [center.lat, center.lng, vets, selectedVetId, favoriteIds]);

  return (
    <div
      ref={containerRef}
      className="h-[290px] w-full bg-[#F5F9F6]"
      aria-label="附近獸醫院互動地圖"
    />
  );
}
