"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { gisApi, GisFilterParams } from "@/lib/api";
import type { GisArea } from "@/types";

export type MapLayer = "districts" | "blocks" | "villages" | "points";
export type Highlight = { lat: number; lng: number; label: string; tone?: "red" | "amber" | "blue" }[];

export interface GisMapHandle {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  fit: (pts: { lat: number; lng: number }[], maxZoom?: number) => void;
}

interface Props {
  layer: MapLayer;
  areas: GisArea[];
  filters: GisFilterParams;
  onAreaClick?: (a: GisArea) => void;
  selectedArea?: string | null;
  radiusMode?: boolean;
  near?: { lat: number; lng: number; radius: number } | null;
  onPick?: (lat: number, lng: number) => void;
  highlight?: Highlight | null;
}

const STATUS_COLOR: Record<string, string> = {
  APPROVED: "#16a34a",
  PENDING: "#d97706",
  REVERTED: "#7c3aed",
  REJECTED: "#dc2626",
};
const TONE: Record<string, string> = { red: "#dc2626", amber: "#d97706", blue: "#2563eb" };

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const inr = (n: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

/** Leaflet map for the GIS page. Leaflet is loaded on the client only. */
export const GisMap = forwardRef<GisMapHandle, Props>(function GisMap(props, ref) {
  const el = useRef<HTMLDivElement>(null);
  const L = useRef<any>(null);
  const map = useRef<any>(null);
  const areaLayer = useRef<any>(null);
  const pointLayer = useRef<any>(null);
  const overlay = useRef<any>(null);
  const reqId = useRef(0);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<string>("");
  const propsRef = useRef(props);
  propsRef.current = props;

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng, zoom = 16) => map.current?.flyTo([lat, lng], zoom, { duration: 0.8 }),
    fit: (pts, maxZoom = 17) => {
      if (!map.current || !pts.length) return;
      map.current.fitBounds(L.current.latLngBounds(pts.map((p) => [p.lat, p.lng])).pad(0.3), { maxZoom });
    },
  }));

  // ── Create the map once ────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const leaflet = (await import("leaflet" as any)).default;
      if (cancelled || !el.current || map.current) return;
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }
      L.current = leaflet;
      const m = leaflet.map(el.current, { center: [33.7, 75.1], zoom: 8, preferCanvas: true, zoomControl: true });
      const osm = leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors", maxZoom: 19,
      });
      const sat = leaflet.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Imagery © Esri", maxZoom: 19 },
      );
      osm.addTo(m);
      leaflet.control.layers({ Map: osm, Satellite: sat }, {}, { position: "topright" }).addTo(m);
      leaflet.control.scale({ imperial: false }).addTo(m);
      try {
        const res = await fetch("/jk-boundary.geojson");
        if (res.ok) {
          leaflet.geoJSON(await res.json(), {
            style: { color: "#15803d", weight: 2, fillOpacity: 0.04, fillColor: "#16a34a" },
            interactive: false,
          }).addTo(m);
        }
      } catch {
        /* boundary is optional */
      }
      areaLayer.current = leaflet.layerGroup().addTo(m);
      pointLayer.current = leaflet.layerGroup().addTo(m);
      overlay.current = leaflet.layerGroup().addTo(m);
      m.on("moveend", () => loadPoints());
      m.on("click", (e: any) => {
        if (propsRef.current.radiusMode) propsRef.current.onPick?.(e.latlng.lat, e.latlng.lng);
      });
      map.current = m;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Area bubbles (district / block / village) ──────────────────────────
  useEffect(() => {
    if (!ready) return;
    const leaflet = L.current;
    areaLayer.current.clearLayers();
    if (props.layer === "points") return;
    const placed = props.areas.filter((a) => a.lat !== null && a.lng !== null);
    const max = Math.max(1, ...placed.map((a) => a.total));
    for (const a of placed) {
      const rate = a.total ? a.approved / a.total : 0;
      const color = rate >= 0.75 ? "#15803d" : rate >= 0.5 ? "#d97706" : "#dc2626";
      const selected = props.selectedArea === a.name;
      const marker = leaflet.circleMarker([a.lat, a.lng], {
        radius: 6 + Math.sqrt(a.total / max) * 26,
        color: selected ? "#0f172a" : "#fff",
        weight: selected ? 3 : 1.5,
        fillColor: color,
        fillOpacity: 0.75,
      });
      marker.bindTooltip(
        `<b>${esc(a.name)}</b>${a.parent ? ` <span style="color:#64748b">· ${esc(a.parent)}</span>` : ""}<br/>` +
          `${a.total.toLocaleString("en-IN")} applications · ${Math.round(rate * 100)}% approved<br/>` +
          `${a.women.toLocaleString("en-IN")} women · ${a.youth.toLocaleString("en-IN")} youth · ${inr(a.released)} released`,
        { direction: "top" },
      );
      marker.on("click", (e: any) => {
        leaflet.DomEvent.stopPropagation(e);
        propsRef.current.onAreaClick?.(a);
      });
      marker.addTo(areaLayer.current);
      if (props.layer !== "villages" || placed.length <= 60) {
        leaflet
          .marker([a.lat, a.lng], {
            interactive: false,
            icon: leaflet.divIcon({
              className: "",
              html: `<div style="transform:translate(-50%,14px);white-space:nowrap;font:600 10px sans-serif;color:#0f172a;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff">${esc(a.name)}</div>`,
            }),
          })
          .addTo(areaLayer.current);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, props.layer, props.areas, props.selectedArea]);

  // ── Beneficiary points / clusters, reloaded on pan and zoom ────────────
  async function loadPoints() {
    const p = propsRef.current;
    if (!map.current || !pointLayer.current) return;
    if (p.layer !== "points") {
      pointLayer.current.clearLayers();
      setStatus("");
      return;
    }
    const leaflet = L.current;
    const b = map.current.getBounds();
    const id = ++reqId.current;
    setStatus("Loading…");
    try {
      const res = await gisApi.points({
        ...p.filters,
        zoom: map.current.getZoom(),
        south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast(),
      });
      if (id !== reqId.current) return; // a newer request is on its way
      pointLayer.current.clearLayers();
      if (res.mode === "clusters") {
        const total = res.clusters.reduce((a, c) => a + c[2], 0);
        for (const [lat, lng, n, approved] of res.clusters) {
          const size = 18 + Math.min(30, Math.log10(n + 1) * 11);
          const icon = leaflet.divIcon({
            className: "",
            iconSize: [size, size],
            html: `<div style="width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;
              background:rgba(22,163,74,${0.45 + (approved / n) * 0.45});border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3);
              font:700 10px sans-serif;color:#fff">${n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n}</div>`,
          });
          leaflet
            .marker([lat, lng], { icon })
            .on("click", () => map.current.flyTo([lat, lng], Math.min(map.current.getZoom() + 2, 16)))
            .addTo(pointLayer.current);
        }
        setStatus(`${total.toLocaleString("en-IN")} geo-tagged applications in view · zoom in for individual points`);
      } else {
        for (const [pid, lat, lng, st] of res.points) {
          leaflet
            .circleMarker([lat, lng], { radius: 5, color: "#fff", weight: 1, fillColor: STATUS_COLOR[st] ?? "#64748b", fillOpacity: 0.9 })
            .on("click", async (e: any) => {
              leaflet.DomEvent.stopPropagation(e);
              const pop = leaflet.popup().setLatLng([lat, lng]).setContent("Loading…").openOn(map.current);
              try {
                const d = await gisApi.point(pid);
                pop.setContent(
                  `<div style="min-width:220px;font:12px sans-serif">
                    <b style="font-size:13px">${esc(d.fullName)}</b><br/>
                    <span style="color:#64748b">${esc(d.uhid ?? d.referenceNumber)}</span><br/>
                    ${esc(d.scheme ?? "No scheme")}<br/>
                    ${esc([d.village, d.block, d.district].filter(Boolean).join(", "))}<br/>
                    <b style="color:${STATUS_COLOR[d.applicationStatus] ?? "#334155"}">${esc(d.applicationStatus)}</b>
                    · ${esc(d.status)} · ${inr(d.sanctionedAmount)} released<br/>
                    <span style="color:#94a3b8">${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}</span>
                  </div>`,
                );
              } catch {
                pop.setContent("Could not load this application.");
              }
            })
            .addTo(pointLayer.current);
        }
        setStatus(
          `${res.points.length.toLocaleString("en-IN")} applications in view` +
            (res.truncated ? " (first 5,000 — zoom in further to see all)" : ""),
        );
      }
    } catch {
      if (id === reqId.current) setStatus("Could not load points");
    }
  }

  useEffect(() => {
    if (ready) loadPoints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, props.layer, JSON.stringify(props.filters)]);

  // ── Radius search circle and highlighted records ───────────────────────
  useEffect(() => {
    if (!ready) return;
    const leaflet = L.current;
    overlay.current.clearLayers();
    if (props.near) {
      leaflet
        .circle([props.near.lat, props.near.lng], {
          radius: props.near.radius, color: "#2563eb", weight: 2, fillOpacity: 0.08, interactive: false,
        })
        .addTo(overlay.current);
      leaflet.circleMarker([props.near.lat, props.near.lng], { radius: 4, color: "#2563eb", fillOpacity: 1 }).addTo(overlay.current);
    }
    const hl = props.highlight ?? [];
    for (const h of hl) {
      leaflet
        .circleMarker([h.lat, h.lng], { radius: 9, color: TONE[h.tone ?? "red"], weight: 3, fillOpacity: 0.15 })
        .bindTooltip(h.label, { direction: "top" })
        .addTo(overlay.current);
    }
    if (hl.length) map.current.fitBounds(leaflet.latLngBounds(hl.map((h) => [h.lat, h.lng])).pad(0.3), { maxZoom: 18 });
  }, [ready, props.near, props.highlight]);

  useEffect(() => {
    if (el.current) el.current.style.cursor = props.radiusMode ? "crosshair" : "";
  }, [props.radiusMode]);

  return (
    <div className="relative w-full h-full">
      <div ref={el} className="w-full h-full" style={{ background: "#f8fafc" }} />
      {status && (
        <div className="absolute bottom-2 left-2 z-[1000] bg-white/95 rounded-lg shadow px-2.5 py-1 text-[11px] text-slate-600">
          {status}
        </div>
      )}
    </div>
  );
});
