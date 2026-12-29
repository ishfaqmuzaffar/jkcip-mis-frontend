"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { auditApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;
const ACTIONS = ["LOGIN", "LOGIN_FAILED", "CREATE", "UPDATE", "DELETE", "EXPORT", "IMPORT", "WORKFLOW", "PASSWORD_CHANGE", "PASSWORD_RESET", "SYNC_START", "SYNC"];
const ACTION_STYLE: Record<string, string> = {
  LOGIN: "bg-green-100 text-green-700",
  LOGIN_FAILED: "bg-red-100 text-red-700",
  CREATE: "bg-blue-100 text-blue-700",
  UPDATE: "bg-amber-100 text-amber-800",
  DELETE: "bg-red-100 text-red-700",
  EXPORT: "bg-purple-100 text-purple-700",
  IMPORT: "bg-purple-100 text-purple-700",
  WORKFLOW: "bg-teal-100 text-teal-700",
  PASSWORD_CHANGE: "bg-slate-200 text-slate-700",
  PASSWORD_RESET: "bg-amber-100 text-amber-800",
  SYNC_START: "bg-indigo-100 text-indigo-700",
  SYNC: "bg-indigo-100 text-indigo-700",
};

const fmtTime = (s: string) =>
  new Date(s).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function AuditPage() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["audit", { page, action, entity }],
    queryFn: () => auditApi.list({ page, pageSize: PAGE_SIZE, action: action || undefined, entity: entity || undefined }),
    enabled: isAdmin,
    placeholderData: (prev) => prev,
  });

  if (!isAdmin) {
    router.replace("/dashboard");
    return null;
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4 max-w-[1400px]">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Action" className="form-select w-auto py-1.5 text-sm" value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="">All actions</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{a.replace(/_/g, " ")}</option>)}
        </select>
        <select aria-label="Area" className="form-select w-auto py-1.5 text-sm" value={entity}
          onChange={(e) => { setEntity(e.target.value); setPage(1); }}>
          <option value="">All areas</option>
          {["auth", "beneficiaries", "users", "awpb", "projects", "approvals", "schemes", "logframe", "surveys", "mpr", "portal-sync"].map((x) =>
            <option key={x} value={x}>{x}</option>)}
        </select>
        <span className="text-xs text-slate-500 ml-auto">
          {total.toLocaleString("en-IN")} entries{isFetching && !isLoading ? " · refreshing…" : ""}
        </span>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {["When", "User", "Action", "Area", "Request", "Result", "Details"].map((h) => <th key={h} className="table-th">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="table-td text-center py-12 text-slate-400">Loading…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={7} className="table-td text-center py-12 text-slate-400">No entries.</td></tr>
            ) : items.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50 align-top">
                <td className="table-td text-xs text-slate-600 whitespace-nowrap">{fmtTime(e.createdAt)}</td>
                <td className="table-td text-sm">
                  <p className="text-slate-800">{e.user?.fullName ?? "—"}</p>
                  <p className="text-xs text-slate-400">{e.userEmail ?? ""}</p>
                </td>
                <td className="table-td"><span className={cn("badge", ACTION_STYLE[e.action] ?? "bg-slate-100 text-slate-700")}>{e.action.replace(/_/g, " ")}</span></td>
                <td className="table-td text-sm text-slate-600">{e.entity ?? "—"}{e.entityId ? ` #${e.entityId}` : ""}</td>
                <td className="table-td text-xs font-mono text-slate-500">{e.method} {e.path}</td>
                <td className="table-td text-xs">
                  <span className={cn((e.statusCode ?? 0) >= 400 ? "text-red-600" : "text-slate-600")}>{e.statusCode ?? "—"}</span>
                  {e.ip && <p className="text-slate-400">{e.ip}</p>}
                </td>
                <td className="table-td text-xs text-slate-500 max-w-[360px]">
                  {e.details ? <code className="break-all">{JSON.stringify(e.details)}</code> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-end gap-2 text-sm text-slate-600">
        <span>Page {page} of {pages}</span>
        <button className="btn-secondary py-1 px-2" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button className="btn-secondary py-1 px-2" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
