'use client';
import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';

export interface Pin { id: string; lat: number; lng: number; label: string; sub?: string; color: string; kind: 'member' | 'me' | 'sos'; accuracy?: number }
export interface MeetPin { id: string; lat: number; lng: number; name: string; desc: string; when?: string }
export interface Fly { lat: number; lng: number; zoom: number; key: number }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const ini = (n: string) => n.split(/\s+/).slice(0, 2).map((x) => x[0] ?? '').join('').toUpperCase();

export default function MapCanvas({ pins, points, fly, pickMode, picked, onPick }: {
  pins: Pin[]; points: MeetPin[]; fly: Fly | null; pickMode: boolean; picked: { lat: number; lng: number } | null; onPick: (lat: number, lng: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [L, setL] = useState<typeof Leaflet | null>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const pinLayer = useRef<Leaflet.LayerGroup | null>(null);
  const ptLayer = useRef<Leaflet.LayerGroup | null>(null);
  const pickMarker = useRef<Leaflet.Marker | null>(null);
  const pickRef = useRef({ pickMode, onPick });
  pickRef.current = { pickMode, onPick };

  useEffect(() => { import('leaflet').then((m) => setL((m as unknown as { default: typeof Leaflet }).default ?? m)); }, []);

  useEffect(() => {
    if (!L || !el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, preferCanvas: true }).setView([26.5, 79.5], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(m);
    const tilePane = m.getPane('tilePane');
    if (tilePane) tilePane.style.filter = 'invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%)';
    pinLayer.current = L.layerGroup().addTo(m);
    ptLayer.current = L.layerGroup().addTo(m);
    m.on('click', (e: Leaflet.LeafletMouseEvent) => { if (pickRef.current.pickMode) pickRef.current.onPick(e.latlng.lat, e.latlng.lng); });
    map.current = m;
    const resize = setTimeout(() => m.invalidateSize(), 200);
    // leaving the screen mid-resize or mid-flight must not touch a removed map
    return () => { clearTimeout(resize); m.stop(); m.remove(); map.current = null; };
  }, [L]);

  // member pins
  useEffect(() => {
    if (!L || !pinLayer.current) return;
    pinLayer.current.clearLayers();
    pins.forEach((p) => {
      const cls = `pin${p.kind === 'me' ? ' me' : ''}${p.kind === 'sos' ? ' pin-sos' : ''}`;
      const icon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], html: `<div class="${cls}" style="background:${p.color};color:${p.kind === 'sos' ? '#fff' : '#000000'}">${p.kind === 'sos' ? '!' : esc(ini(p.label))}</div>` });
      L.marker([p.lat, p.lng], { icon, zIndexOffset: p.kind === 'me' ? 1000 : p.kind === 'sos' ? 2000 : 0 })
        .bindPopup(`<b>${esc(p.label)}</b>${p.sub ? `<br><span style="opacity:.6">${esc(p.sub)}</span>` : ''}`)
        .addTo(pinLayer.current!);
      if (p.kind === 'me' && p.accuracy && p.accuracy > 0) {
        L.circle([p.lat, p.lng], { radius: p.accuracy, color: '#38bdf8', weight: 1, fillColor: '#38bdf8', fillOpacity: 0.12 }).addTo(pinLayer.current!);
      }
    });
  }, [L, pins]);

  // meeting points
  useEffect(() => {
    if (!L || !ptLayer.current) return;
    ptLayer.current.clearLayers();
    points.forEach((p) => {
      const icon = L.divIcon({ className: '', iconSize: [42, 42], iconAnchor: [8, 40], html: '<div class="pin-meet"><span></span></div>' });
      L.marker([p.lat, p.lng], { icon, zIndexOffset: 500 })
        .bindPopup(`<b>${esc(p.name)}</b>${p.when ? `<br><span style="color:#ff6a00">${esc(p.when)}</span>` : ''}<br><span style="opacity:.65">${esc(p.desc)}</span><br><a style="color:#ff8a1f" target="_blank" rel="noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}">Navigate →</a>`)
        .addTo(ptLayer.current!);
      L.circle([p.lat, p.lng], { radius: 250, color: '#ff6a00', weight: 1, fillColor: '#ff6a00', fillOpacity: 0.08 }).addTo(ptLayer.current!);
    });
  }, [L, points]);

  // picked marker
  useEffect(() => {
    if (!L || !map.current) return;
    pickMarker.current?.remove(); pickMarker.current = null;
    if (picked) {
      pickMarker.current = L.marker([picked.lat, picked.lng], { icon: L.divIcon({ className: '', iconSize: [42, 42], iconAnchor: [8, 40], html: '<div class="pin-meet" style="background:linear-gradient(135deg,#ff6a00,#ff6a00)"><span></span></div>' }) }).addTo(map.current);
    }
  }, [L, picked]);

  useEffect(() => { if (fly && map.current) map.current.flyTo([fly.lat, fly.lng], fly.zoom, { duration: 1.2 }); }, [fly, L]);
  useEffect(() => { if (el.current) el.current.style.cursor = pickMode ? 'crosshair' : ''; }, [pickMode]);

  return <div ref={el} className="h-full w-full" />;
}
