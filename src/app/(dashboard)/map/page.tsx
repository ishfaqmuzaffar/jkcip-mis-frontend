"use client";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight, Copy, Crosshair, Layers, LocateFixed, MapPin, Navigation, SatelliteDish, ScanSearch, X,
} from "lucide-react";
import { gisApi, GisFilterParams, schemesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn, formatCurrency } from "@/lib/utils";
import { GisMap, GisMapHandle, Highlight, MapLayer } from "@/components/gis/gis-map";
import type { GisArea, GisDuplicateResult, GisNearResult } from "@/types";

type Tab = "map" | "duplicates" | "gps";
const STATUSES = ["APPROVED", "PENDING", "REVERTED", "REJECTED"];
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("en-IN");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const fmtRadius = (r: number) => (r >= 1000 ? `${r / 1000} km` : `${r} m`);

export default function GisPage() {
  const { user } = useAuth();
  const districtLocked = user?.accessLevel === "DISTRICT" || user?.accessLevel === "FIELD";
  const mapRef = useRef<GisMapHandle>(null);
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<Tab>((searchParams.get("tab") as Tab) || "map");
  const [district, setDistrict] = useState<string>("");
  const [block, setBlock] = useState<string>("");
  const [schemeId, setSchemeId] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [layer, setLayer] = useState<"areas" | "points">("areas");
  const [radiusMode, setRadiusMode] = useState(false);
  const [radius, setRadius] = useState(1000);
  const [near, setNear] = useState<{ lat: number; lng: number; radius: number } | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  const effDistrict = districtLocked ? user?.district ?? "" : district;
  const base: GisFilterParams = { schemeId: schemeId ? Number(schemeId) : undefined, status: status || undefined };
  const filters: GisFilterParams = { ...base, district: effDistrict || undefined, block: block || undefined };

  const { data: schemes = [] } = useQuery({ queryKey: ["schemes"], queryFn: schemesApi.list });
  const districts = useQuery({ queryKey: ["gis", "districts", base], queryFn: () => gisApi.districts(base) });
  const blocks = useQuery({
    queryKey: ["gis", "blocks", base, effDistrict],
    queryFn: () => gisApi.blocks({ ...base, district: effDistrict }),
    enabled: !!effDistrict,
  });
  const villages = useQuery({
    queryKey: ["gis", "villages", base, effDistrict, block],
    queryFn: () => gisApi.villages({ ...base, district: effDistrict, block }),
    enabled: !!block,
  });
  const nearRes = useQuery({
    queryKey: ["gis", "near", near, base],
    queryFn: () => gisApi.near({ ...base, ...near! }),
    enabled: !!near,
  });

  // Areas on the map: districts → blocks of the chosen district → villages of the chosen block.
  const level: Exclude<MapLayer, "points"> = block ? "villages" : effDistrict ? "blocks" : "districts";
  const areas: GisArea[] = (level === "villages" ? villages.data : level === "blocks" ? blocks.data : districts.data) ?? [];
  const current: GisArea | undefined = block
    ? blocks.data?.find((b) => b.name === block)
    : effDistrict
      ? districts.data?.find((d) => d.name === effDistrict)
      : undefined;
  const totals = useMemo(
    () =>
      (districts.data ?? []).reduce(
        (a, d) => ({ total: a.total + d.total, approved: a.approved + d.approved, gps: a.gps + d.withGps, released: a.released + d.released }),
        { total: 0, approved: 0, gps: 0, released: 0 },
      ),
    [districts.data],
  );
  const shown = current ? { total: current.total, approved: current.approved, gps: current.withGps, released: current.released } : totals;

  function chooseArea(a: GisArea) {
    if (level === "districts") {
      if (districtLocked) return;
      setDistrict(a.name);
      setBlock("");
    } else if (level === "blocks") {
      setBlock(a.name);
    }
    if (a.lat !== null && a.lng !== null) mapRef.current?.flyTo(a.lat, a.lng, level === "districts" ? 10 : level === "blocks" ? 12 : 15);
  }

  function showOnMap(h: Highlight) {
    setTab("map");
    setLayer("points");
    setNear(null);
    setHighlight(h); // the map fits itself to highlighted records
  }

  return (
    <div className="flex flex-col gap-3 max-w-[1500px] h-full">
      {/* Tabs + filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          {([
            ["map", "Map", Layers],
            ["duplicates", "Duplicate check", Copy],
            ["gps", "GPS quality", SatelliteDish],
          ] as const).map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium",
                tab === k ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50")}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>
        <select aria-label="District" className="form-select w-auto py-1.5 text-sm" value={effDistrict} disabled={districtLocked}
          onChange={(e) => { setDistrict(e.target.value); setBlock(""); }}>
          <option value="">All districts</option>
          {districtLocked && effDistrict && <option value={effDistrict}>{effDistrict}</option>}
          {!districtLocked && (districts.data ?? []).map((d) => d.name).sort().map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select aria-label="Block" className="form-select w-auto py-1.5 text-sm" value={block} disabled={!effDistrict}
          onChange={(e) => setBlock(e.target.value)}>
          <option value="">{effDistrict ? "All blocks" : "Block (choose a district)"}</option>
          {(blocks.data ?? []).map((b) => b.name).sort().map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select aria-label="Scheme" className="form-select w-auto max-w-[260px] py-1.5 text-sm" value={schemeId}
          onChange={(e) => setSchemeId(e.target.value)}>
          <option value="">All schemes</option>
          {[...schemes].sort((a, b) => a.title.localeCompare(b.title)).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        {tab === "map" && (
          <select aria-label="Status" className="form-select w-auto py-1.5 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
          </select>
        )}
      </div>

      {tab === "map" && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["Applications", n(shown.total)],
              ["Approved", `${n(shown.approved)} (${pct(shown.approved, shown.total)}%)`],
              ["Geo-tagged", `${n(shown.gps)} (${pct(shown.gps, shown.total)}%)`],
              ["Subsidy released", formatCurrency(shown.released)],
            ].map(([label, value]) => (
              <div key={label} className="stat-card py-3">
                <p className="text-lg font-bold text-slate-900 font-display">{value}</p>
                <p className="text-xs text-slate-500">{label}{current ? ` · ${current.name}` : ""}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-3" style={{ height: "calc(100vh - 290px)", minHeight: 480 }}>
            <div className="flex-1 card overflow-hidden relative">
              {/* Map controls */}
              <div className="absolute top-3 left-14 z-[1000] flex flex-wrap gap-2">
                <div className="bg-white rounded-lg shadow border border-slate-200 p-0.5 flex">
                  {([["areas", "Areas"], ["points", "Beneficiaries"]] as const).map(([k, label]) => (
                    <button key={k} onClick={() => setLayer(k)}
                      className={cn("px-2.5 py-1 rounded-md text-xs font-medium",
                        layer === k ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50")}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="bg-white rounded-lg shadow border border-slate-200 p-0.5 flex items-center">
                  <button onClick={() => setRadiusMode(!radiusMode)}
                    className={cn("flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium",
                      radiusMode ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50")}>
                    <Crosshair className="w-3.5 h-3.5" />Radius search
                  </button>
                  <select aria-label="Radius" className="text-xs border-0 bg-transparent py-1 pr-6 focus:ring-0" value={radius}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      setRadius(r);
                      if (near) setNear({ ...near, radius: r });
                    }}>
                    {[100, 250, 500, 1000, 2000, 5000, 10000].map((r) => <option key={r} value={r}>{fmtRadius(r)}</option>)}
                  </select>
                </div>
                {(highlight || near) && (
                  <button className="bg-white rounded-lg shadow border border-slate-200 px-2.5 py-1 text-xs text-slate-600 flex items-center gap-1"
                    onClick={() => { setHighlight(null); setNear(null); }}>
                    <X className="w-3.5 h-3.5" />Clear
                  </button>
                )}
              </div>
              {radiusMode && (
                <div className="absolute top-14 left-14 z-[1000] bg-blue-600 text-white text-xs rounded-lg px-2.5 py-1 shadow">
                  Click anywhere on the map to list applications within {fmtRadius(radius)}
                </div>
              )}
              <div className="absolute bottom-8 right-2 z-[1000] bg-white/95 rounded-lg shadow px-2.5 py-2 text-[10px] text-slate-600 space-y-1">
                {layer === "areas" ? (
                  <>
                    <p className="font-semibold uppercase tracking-wider text-slate-400">Approval rate</p>
                    {[["#15803d", "75% or more"], ["#d97706", "50–74%"], ["#dc2626", "under 50%"]].map(([c, l]) => (
                      <div key={l} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: c }} />{l}</div>
                    ))}
                    <p className="text-slate-400">Size = applications</p>
                  </>
                ) : (
                  [["#16a34a", "Approved"], ["#d97706", "Pending"], ["#7c3aed", "Reverted"], ["#dc2626", "Rejected"]].map(([c, l]) => (
                    <div key={l} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />{l}</div>
                  ))
                )}
              </div>
              <GisMap
                ref={mapRef}
                layer={layer === "points" ? "points" : level}
                areas={areas}
                filters={filters}
                onAreaClick={chooseArea}
                radiusMode={radiusMode}
                near={near}
                onPick={(lat, lng) => { setNear({ lat, lng, radius }); setRadiusMode(false); }}
                highlight={highlight}
              />
            </div>

            {/* Side panel */}
            <div className="w-80 flex flex-col gap-3 overflow-hidden">
              {near ? (
                <NearPanel data={nearRes.data} loading={nearRes.isLoading} radius={near.radius} onClose={() => setNear(null)}
                  onShow={(lat, lng) => mapRef.current?.flyTo(lat, lng, 18)} />
              ) : (
                <div className="card overflow-hidden flex-1 flex flex-col">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <div className="flex items-center gap-1 text-xs text-slate-500 flex-wrap">
                      <button className="hover:text-brand-700" disabled={districtLocked}
                        onClick={() => { setDistrict(""); setBlock(""); mapRef.current?.flyTo(33.7, 75.1, 8); }}>
                        {districtLocked ? effDistrict : "All J&K"}
                      </button>
                      {effDistrict && !districtLocked && <><ChevronRight className="w-3 h-3" />
                        <button className="hover:text-brand-700" onClick={() => setBlock("")}>{effDistrict}</button></>}
                      {block && <><ChevronRight className="w-3 h-3" /><span className="text-slate-700">{block}</span></>}
                    </div>
                    <p className="text-sm font-semibold text-slate-800 mt-0.5 capitalize">{level}</p>
                    <p className="text-[11px] text-slate-400">
                      {level === "villages" ? "Placed at the middle of their geo-tagged applications" : "Click one to zoom in"}
                    </p>
                  </div>
                  <div className="overflow-y-auto flex-1">
                    {areas.length === 0 && (
                      <p className="text-center text-xs text-slate-400 py-10">
                        {districts.isLoading || blocks.isLoading || villages.isLoading ? "Loading…" : "Nothing to show"}
                      </p>
                    )}
                    {areas.map((a, i) => (
                      <button key={a.name} onClick={() => chooseArea(a)}
                        className="w-full flex items-center gap-3 px-4 py-2 border-b border-slate-50 hover:bg-slate-50 text-left">
                        <span className="text-[10px] text-slate-400 w-5 font-mono">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{a.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {pct(a.approved, a.total)}% approved · {pct(a.withGps, a.total)}% geo-tagged
                            {a.lat === null ? " · not on map" : ""}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-brand-700">{n(a.total)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "duplicates" && <DuplicatesPanel filters={filters} onShow={showOnMap} />}
      {tab === "gps" && <GpsQualityPanel filters={filters} onShow={showOnMap} />}
    </div>
  );
}

// ── Radius search results ────────────────────────────────────────────────────
function NearPanel({ data, loading, radius, onClose, onShow }: {
  data?: GisNearResult; loading: boolean; radius: number; onClose: () => void; onShow: (lat: number, lng: number) => void;
}) {
  return (
    <div className="card overflow-hidden flex-1 flex flex-col">
      <div className="px-4 py-3 border-b border-slate-100 flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5"><ScanSearch className="w-4 h-4" />Within {fmtRadius(radius)}</p>
          {data && <p className="text-xs text-slate-500">{n(data.total)} applications · {formatCurrency(data.released)} released</p>}
        </div>
        <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
      </div>
      {loading || !data ? <p className="text-center text-xs text-slate-400 py-10">Searching…</p> : (
        <div className="overflow-y-auto flex-1">
          <div className="px-4 py-2 flex flex-wrap gap-1 border-b border-slate-50">
            {Object.entries(data.byStatus).map(([s, c]) => (
              <span key={s} className="badge bg-slate-100 text-slate-700">{s.toLowerCase()} {n(c)}</span>
            ))}
          </div>
          {data.byScheme.slice(0, 5).map((s) => (
            <div key={s.scheme} className="px-4 py-1 flex justify-between text-[11px] text-slate-600">
              <span className="truncate pr-2">{s.scheme}</span><span className="font-semibold">{n(s.n)}</span>
            </div>
          ))}
          <div className="border-t border-slate-100 mt-1" />
          {data.items.map((x) => (
            <button key={x.id} onClick={() => onShow(x.latitude, x.longitude)}
              className="w-full text-left px-4 py-2 border-b border-slate-50 hover:bg-slate-50">
              <div className="flex justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800 truncate">{x.fullName}</p>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">{n(x.distance)} m</span>
              </div>
              <p className="text-[10px] text-slate-500 truncate">{x.scheme ?? "No scheme"} · {x.applicationStatus.toLowerCase()}</p>
              <p className="text-[10px] text-slate-400 truncate">{x.uhid} · {[x.village, x.block].filter(Boolean).join(", ")}</p>
            </button>
          ))}
          {data.total > data.items.length && <p className="text-center text-[10px] text-slate-400 py-2">Showing the nearest {data.items.length}</p>}
          {data.total === 0 && <p className="text-center text-xs text-slate-400 py-8">No geo-tagged applications here.</p>}
        </div>
      )}
    </div>
  );
}

// ── Duplicate-investment check ───────────────────────────────────────────────
const CHECKS = [
  { kind: "same-scheme", label: "Same person, same scheme", tone: "text-red-700",
    hint: "One person (Aadhaar, or phone + name) approved more than once under one scheme." },
  { kind: "same-site", label: "Same spot, same scheme", tone: "text-red-700",
    hint: "Different people approved under the same scheme at the same spot: possibly one asset funded twice." },
  { kind: "multi-scheme", label: "Same person, several schemes", tone: "text-amber-700",
    hint: "One person approved under more than one scheme. Often legitimate convergence, but worth a check." },
  { kind: "meeting", label: "Meeting points", tone: "text-amber-700",
    hint: "Large groups recorded at one spot under one scheme: usually geo-tagged at a meeting place, not at the field." },
] as const;
type CheckKind = (typeof CHECKS)[number]["kind"];

function DuplicatesPanel({ filters, onShow }: { filters: GisFilterParams; onShow: (h: Highlight) => void }) {
  const [kind, setKind] = useState<CheckKind>("same-scheme");
  const [radius, setRadius] = useState(10);
  const [page, setPage] = useState(1);
  const f = { ...filters, status: undefined };
  const summary = useQuery({ queryKey: ["gis", "dup-summary", f, radius], queryFn: () => gisApi.duplicateSummary({ ...f, radius }) });
  const list = useQuery({
    queryKey: ["gis", "dups", f, kind, radius, page],
    queryFn: () => gisApi.duplicates({
      ...f, kind: kind === "meeting" ? "same-site" : kind, meetingPoints: kind === "meeting", radius, page, pageSize: 20,
    }),
    placeholderData: (p) => p,
  });
  const s = summary.data;
  const counts: Record<CheckKind, number | undefined> = {
    "same-scheme": s?.sameScheme, "same-site": s?.sameSite, "multi-scheme": s?.multiScheme, meeting: s?.sameSiteMeetingPoints,
  };
  const data: GisDuplicateResult | undefined = list.data;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 20));
  const check = CHECKS.find((c) => c.kind === kind)!;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {CHECKS.map((c) => (
          <button key={c.kind} onClick={() => { setKind(c.kind); setPage(1); }}
            className={cn("card p-3 text-left transition", kind === c.kind ? "ring-2 ring-brand-600" : "hover:bg-slate-50")}>
            <p className={cn("text-xl font-bold font-display", c.tone)}>{counts[c.kind] === undefined ? "…" : n(counts[c.kind])}</p>
            <p className="text-xs font-semibold text-slate-700">{c.label}</p>
            <p className="text-[10px] text-slate-400">groups of approved applications</p>
          </button>
        ))}
      </div>

      <div className="card p-3 flex flex-wrap items-center gap-3 text-sm">
        <p className="text-slate-600 flex-1 min-w-[260px]">{check.hint}</p>
        {(kind === "same-site" || kind === "meeting") && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            Same spot means within
            <select className="form-select w-auto py-1 text-xs" value={radius} onChange={(e) => { setRadius(Number(e.target.value)); setPage(1); }}>
              {[5, 10, 15, 30, 50].map((r) => <option key={r} value={r}>{r} m</option>)}
            </select>
          </label>
        )}
        <span className="text-xs text-slate-500">{n(data?.total)} groups{list.isFetching ? " · loading…" : ""}</span>
      </div>

      <div className="space-y-2">
        {data?.groups.length === 0 && <div className="card p-10 text-center text-sm text-slate-400">No groups found for this check.</div>}
        {data?.groups.map((g, i) => {
          const located = g.items.filter((m) => m.latitude !== null && m.longitude !== null);
          return (
            <div key={`${page}-${i}`} className="card overflow-hidden">
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-3 text-xs">
                <span className="font-semibold text-slate-700">Group {(page - 1) * 20 + i + 1}</span>
                <span className="text-slate-500">{g.size} applications · {formatCurrency(g.released)} released</span>
                {located.length > 0 && (
                  <button className="ml-auto flex items-center gap-1 text-brand-700 hover:underline"
                    onClick={() => onShow(located.map((m) => ({ lat: m.latitude!, lng: m.longitude!, label: `${m.fullName} · ${m.scheme ?? ""}` })))}>
                    <MapPin className="w-3.5 h-3.5" />Show on map
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <tbody>
                    {g.items.map((m) => (
                      <tr key={m.id} className="border-b border-slate-50 last:border-0">
                        <td className="table-td text-xs"><p className="font-medium text-slate-800">{m.fullName}</p><p className="text-slate-400">{m.uhid}</p></td>
                        <td className="table-td text-xs text-slate-600">{m.phone ?? "—"}</td>
                        <td className="table-td text-xs text-slate-600 max-w-[280px]">{m.scheme ?? "—"}</td>
                        <td className="table-td text-xs text-slate-600">{[m.village, m.block, m.district].filter(Boolean).join(", ")}</td>
                        <td className="table-td text-xs text-slate-600 whitespace-nowrap">{formatCurrency(m.sanctionedAmount)}</td>
                        <td className="table-td text-xs text-slate-400 whitespace-nowrap">
                          {m.latitude !== null && m.longitude !== null ? `${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}` : "no GPS"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
      <Pager page={page} pages={pages} setPage={setPage} />
    </div>
  );
}

// ── GPS quality ──────────────────────────────────────────────────────────────
function GpsQualityPanel({ filters, onShow }: { filters: GisFilterParams; onShow: (h: Highlight) => void }) {
  const [page, setPage] = useState(1);
  const f = { ...filters, status: undefined };
  const q = useQuery({ queryKey: ["gis", "gps", f], queryFn: () => gisApi.gpsQuality(f) });
  const far = useQuery({ queryKey: ["gis", "far", f, page], queryFn: () => gisApi.far({ ...f, page, pageSize: 25 }), placeholderData: (p) => p });
  const d = q.data;
  const cards = d
    ? ([
        ["No GPS", d.noGps, "Applications without coordinates", "text-slate-700"],
        ["Placeholder GPS", d.placeholder, "Round numbers such as 33.0, 75.0: typed in, not captured", "text-red-700"],
        ["At crowded spots", d.crowded, `${n(d.crowdedSpots)} spots with ${d.hotspotMin}+ applications each`, "text-amber-700"],
        ["Far from block", d.farFromBlock, `More than ${d.farKm} km from the rest of their block`, "text-red-700"],
      ] as const)
    : [];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map(([label, value, hint, color]) => (
          <div key={label} className="card p-3">
            <p className={cn("text-xl font-bold font-display", color)}>{n(value)}</p>
            <p className="text-xs font-semibold text-slate-700">{label}{d ? ` · ${pct(value, d.total)}%` : ""}</p>
            <p className="text-[10px] text-slate-400">{hint}</p>
          </div>
        ))}
        {!d && <div className="card p-6 col-span-4 text-center text-sm text-slate-400">Loading…</div>}
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800">Crowded spots</p>
            <p className="text-xs text-slate-400">Many applications recorded at one point (about 11 m): the visit may not have been at the field.</p>
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full">
              <thead><tr className="bg-slate-50">{["Applications", "Schemes", "Where", ""].map((h) => <th key={h} className="table-th">{h}</th>)}</tr></thead>
              <tbody>
                {d?.spots.map((s) => (
                  <tr key={`${s.lat},${s.lng}`} className="border-b border-slate-50">
                    <td className="table-td text-sm font-semibold text-slate-800">{n(s.n)}</td>
                    <td className="table-td text-xs text-slate-600">{s.schemes}</td>
                    <td className="table-td text-xs text-slate-600">{[s.block, s.district].filter(Boolean).join(", ")}<br />
                      <span className="text-slate-400">{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</span></td>
                    <td className="table-td text-right">
                      <button className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1"
                        onClick={() => onShow([{ lat: s.lat, lng: s.lng, label: `${s.n} applications here`, tone: "amber" }])}>
                        <LocateFixed className="w-3.5 h-3.5" />Map
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800">Far from their block</p>
            <p className="text-xs text-slate-400">Wrong block, or wrong coordinates. Furthest first.</p>
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full">
              <thead><tr className="bg-slate-50">{["Applicant", "Block", "Distance", ""].map((h) => <th key={h} className="table-th">{h}</th>)}</tr></thead>
              <tbody>
                {far.data?.items.map((x) => (
                  <tr key={x.id} className="border-b border-slate-50">
                    <td className="table-td text-xs"><p className="font-medium text-slate-800">{x.fullName}</p><p className="text-slate-400">{x.uhid}</p></td>
                    <td className="table-td text-xs text-slate-600">{x.block}, {x.district}</td>
                    <td className="table-td text-sm font-semibold text-red-700 whitespace-nowrap">{x.km} km</td>
                    <td className="table-td text-right">
                      <button className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1"
                        onClick={() => onShow([
                          { lat: x.latitude, lng: x.longitude, label: `${x.fullName} (recorded here)`, tone: "red" },
                          { lat: x.blockLat, lng: x.blockLng, label: `Middle of ${x.block}`, tone: "blue" },
                        ])}>
                        <Navigation className="w-3.5 h-3.5" />Map
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t border-slate-100">
            <Pager page={page} pages={Math.max(1, Math.ceil((far.data?.total ?? 0) / 25))} setPage={setPage} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 text-xs text-slate-600">
      <span>Page {page} of {n(pages)}</span>
      <button className="btn-secondary py-1 px-2" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="btn-secondary py-1 px-2" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}
