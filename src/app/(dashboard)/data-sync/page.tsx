"use client";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CalendarClock, CheckCircle2, Database, Loader2, Play, TriangleAlert } from "lucide-react";
import { getApiErrorMessage, portalSyncApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { PortalSyncRun, SyncStatus } from "@/types";

const STATUS_STYLE: Record<SyncStatus, string> = {
  RUNNING: "bg-blue-100 text-blue-700",
  SUCCESS: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-800",
  FAILED: "bg-red-100 text-red-700",
};
const STATUS_LABEL: Record<SyncStatus, string> = {
  RUNNING: "Running",
  SUCCESS: "Complete",
  PARTIAL: "Partial",
  FAILED: "Failed",
};

const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("en-IN");
const fmtTime = (s: string | null) =>
  s ? new Date(s).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const duration = (r: PortalSyncRun) => {
  const end = r.finishedAt ? new Date(r.finishedAt).getTime() : Date.now();
  const mins = Math.round((end - new Date(r.startedAt).getTime()) / 60000);
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
};

/** "30 1 * * *" → "every night at 01:30"; anything fancier is shown as-is. */
function describeCron(cron: string) {
  const m = cron.trim().match(/^(\d+) (\d+) \* \* \*$/);
  return m ? `every night at ${m[2].padStart(2, "0")}:${m[1].padStart(2, "0")}` : `cron "${cron}"`;
}

export default function DataSyncPage() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const status = useQuery({
    queryKey: ["portal-sync", "status"],
    queryFn: portalSyncApi.status,
    enabled: isAdmin,
    refetchInterval: (q) => (q.state.data?.running ? 5000 : 60000),
  });
  const running = !!status.data?.running;
  const runs = useQuery({
    queryKey: ["portal-sync", "runs"],
    queryFn: () => portalSyncApi.runs(30),
    enabled: isAdmin,
    refetchInterval: running ? 5000 : 60000,
  });

  const start = useMutation({
    mutationFn: portalSyncApi.run,
    onSuccess: () => {
      toast.success("Portal sync started. It runs in the background and can take up to an hour.");
      qc.invalidateQueries({ queryKey: ["portal-sync"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e)),
  });

  if (!isAdmin) {
    router.replace("/dashboard");
    return null;
  }

  const s = status.data;
  const current = running ? s?.last : null;

  return (
    <div className="space-y-4 max-w-[1400px]">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500"><CalendarClock className="w-4 h-4" />Schedule</div>
          {s ? (
            s.enabled && s.credentialsSet ? (
              <>
                <p className="mt-1 text-lg font-semibold text-slate-800 capitalize">{describeCron(s.schedule)}</p>
                <p className="text-xs text-slate-500">India time · next run {fmtTime(s.nextRunAt)}</p>
              </>
            ) : (
              <p className="mt-1 text-sm text-amber-700">
                {s.credentialsSet ? "Switched off (PORTAL_SYNC_ENABLED=false)" : "Not scheduled: portal credentials are missing on the server"}
              </p>
            )
          ) : <p className="mt-1 text-slate-400">…</p>}
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500"><Database className="w-4 h-4" />Portal applications in the MIS</div>
          <p className="mt-1 text-lg font-semibold text-slate-800">{s ? n(s.portalRows) : "…"}</p>
          <p className="text-xs text-slate-500">Last successful sync {fmtTime(s?.lastSuccessAt ?? null)}</p>
        </div>
        <div className="card p-4 flex flex-col">
          <div className="flex items-center gap-2 text-sm text-slate-500"><Play className="w-4 h-4" />Run now</div>
          <p className="text-xs text-slate-500 mt-1 flex-1">
            Fetches every application from the portal, adds new ones and updates changed ones. Records entered directly in the MIS are not touched.
          </p>
          <button
            className="btn-primary mt-2 self-start"
            disabled={running || start.isPending || !s?.credentialsSet}
            onClick={() => start.mutate()}
          >
            {running || start.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? "Sync running…" : "Sync now"}
          </button>
        </div>
      </div>

      {current && (
        <div className="card p-4 border-blue-200 bg-blue-50/40">
          <div className="flex items-center gap-2 text-sm font-medium text-blue-800">
            <Loader2 className="w-4 h-4 animate-spin" /> Run #{current.id} in progress · pass {Math.max(current.passes, 1)} of up to {s?.maxPasses} · {duration(current)}
          </div>
          <div className="mt-3 h-2 rounded bg-blue-100 overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${current.portalTotal ? Math.min(100, (current.seen / current.portalTotal) * 100) : 0}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {n(current.seen)} received{current.portalTotal ? ` of ${n(current.portalTotal)}` : ""} · {n(current.created)} new ·{" "}
            {n(current.updated)} updated · {n(current.unchanged)} unchanged
          </p>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {["Run", "Started", "Took", "Started by", "Result", "Received", "New", "Updated", "Unchanged", "UHIDs", "Notes"].map((h) => (
                <th key={h} className="table-th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {runs.isLoading ? (
              <tr><td colSpan={11} className="table-td text-center py-12 text-slate-400">Loading…</td></tr>
            ) : !runs.data?.length ? (
              <tr><td colSpan={11} className="table-td text-center py-12 text-slate-400">No sync has run yet.</td></tr>
            ) : runs.data.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50 align-top">
                <td className="table-td text-sm text-slate-500">#{r.id}</td>
                <td className="table-td text-xs text-slate-600 whitespace-nowrap">{fmtTime(r.startedAt)}</td>
                <td className="table-td text-xs text-slate-600 whitespace-nowrap">{duration(r)}</td>
                <td className="table-td text-xs text-slate-600">{r.trigger === "SCHEDULED" ? "Nightly schedule" : r.triggeredBy ?? "Manual"}</td>
                <td className="table-td">
                  <span className={cn("badge inline-flex items-center gap-1", STATUS_STYLE[r.status])}>
                    {r.status === "SUCCESS" && <CheckCircle2 className="w-3 h-3" />}
                    {(r.status === "FAILED" || r.status === "PARTIAL") && <TriangleAlert className="w-3 h-3" />}
                    {STATUS_LABEL[r.status]}
                  </span>
                </td>
                <td className="table-td text-sm text-slate-700 whitespace-nowrap">
                  {n(r.seen)}{r.portalTotal ? <span className="text-slate-400"> / {n(r.portalTotal)}</span> : null}
                </td>
                <td className="table-td text-sm text-slate-700">{n(r.created)}</td>
                <td className="table-td text-sm text-slate-700">{n(r.updated)}</td>
                <td className="table-td text-sm text-slate-500">{n(r.unchanged)}</td>
                <td className="table-td text-sm text-slate-500">{n(r.uhidsAssigned)}</td>
                <td className="table-td text-xs text-slate-500 max-w-[320px]">{r.message ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
