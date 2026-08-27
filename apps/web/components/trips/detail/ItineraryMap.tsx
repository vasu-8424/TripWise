'use client';

import type { ItineraryItem } from '@tripwise/types';
import type * as Leaflet from 'leaflet';
import { useEffect, useRef } from 'react';

interface ItineraryMapProps {
  items: ItineraryItem[];
  destinationName: string;
}

export function ItineraryMap({ items, destinationName }: ItineraryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Leaflet.Map | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Dynamically import Leaflet only on client
    import('leaflet').then((L) => {
      if (!isMounted || !mapContainerRef.current) return;

      try {
        // Clean up previous map instance
        if (mapInstanceRef.current) {
          try {
            mapInstanceRef.current.off();
            mapInstanceRef.current.remove();
          } catch {
            // ignore
          }
          mapInstanceRef.current = null;
        }

        // Filter items with valid coordinates
        const validItems = items.filter(
          (item) => typeof item.lat === 'number' && typeof item.lng === 'number',
        );

        const defaultCenter: [number, number] = validItems[0]
          ? [validItems[0].lat!, validItems[0].lng!]
          : [35.0116, 135.7681]; // default Kyoto

        // Initialize map
        const map = L.map(mapContainerRef.current, {
          center: defaultCenter,
          zoom: 13,
          zoomControl: false,
          attributionControl: false,
        });
        mapInstanceRef.current = map;

        // Standard OpenStreetMap public tile server (100% free, zero watermarks, no API key required)
        const osmTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
        console.log('[ItineraryMap] Using OSM Tile Layer:', osmTileUrl);
        L.tileLayer(osmTileUrl, {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);

        // Add Zoom Control at bottom right
        L.control.zoom({ position: 'bottomright' }).addTo(map);

        if (validItems.length > 0) {
          const latLngs: [number, number][] = [];

          validItems.forEach((item, index) => {
            const latLng: [number, number] = [item.lat!, item.lng!];
            latLngs.push(latLng);

            // Custom circular numbered HTML marker
            const iconHtml = `
              <div style="
                background: #000000;
                color: #ffffff;
                width: 30px;
                height: 30px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: 700;
                font-size: 12px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                border: 2px solid #ffffff;
              ">
                ${index + 1}
              </div>
            `;

            const customIcon = L.divIcon({
              html: iconHtml,
              className: 'custom-leaflet-marker',
              iconSize: [30, 30],
              iconAnchor: [15, 15],
              popupAnchor: [0, -16],
            });

            const marker = L.marker(latLng, { icon: customIcon }).addTo(map);
            marker.bindPopup(`
              <div style="font-family: 'Times New Roman', Times, Georgia, serif; padding: 4px; max-width: 200px;">
                <strong style="display:block; font-size: 13px; color: #000000; margin-bottom: 2px;">
                  ${index + 1}. ${item.title}
                </strong>
                <span style="font-size: 11px; color: #767676; display:block;">
                  ⏰ ${item.startTime || 'Flexible'} • ⏱️ ${item.durationMinutes || 90}m
                </span>
                ${item.notes ? `<p style="font-size: 11px; color: #1a1a1a; margin-top: 4px; line-height: 1.3;">${item.notes.slice(0, 80)}...</p>` : ''}
              </div>
            `);
          });

          // Draw connecting polyline route
          if (latLngs.length > 1) {
            L.polyline(latLngs, {
              color: '#000000',
              weight: 3,
              opacity: 0.7,
              dashArray: '6, 8',
              lineCap: 'round',
              lineJoin: 'round',
            }).addTo(map);
          }

          // Fit map bounds to show all markers
          const bounds = L.latLngBounds(latLngs);
          map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
        }
      } catch (e) {
        console.warn('[ItineraryMap] Leaflet render warning:', e);
      }
    });

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.off();
          mapInstanceRef.current.remove();
        } catch {
          // ignore
        }
        mapInstanceRef.current = null;
      }
    };
  }, [items, destinationName]);

  return (
    <div className="relative h-full w-full min-h-[380px] rounded-[32px] overflow-hidden border border-black/10 shadow-soft bg-[#fafafa]">
      <div ref={mapContainerRef} className="h-full w-full min-h-[380px] z-10" />

      {/* Floating Info Overlay */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-full bg-black/80 text-white px-3 py-1 shadow-soft-sm backdrop-blur-md">
        <span className="text-[11px] font-bold flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          Route Preview • {items.length} Stops
        </span>
      </div>
    </div>
  );
}
