"use client";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { KeyRound, MapPin, RefreshCw, WifiOff, CloudUpload, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChangePasswordForm } from "@/components/change-password-form";
import { useOfflineQueue } from "@/lib/offline-sync";
import { User } from "@/types";

/** What part of JKCIP the user's data is limited to. */
export function scopeLabel(user?: User | null): string {
  if (!user) return "";
  switch (user.accessLevel) {
    case "PIU": return `PIU · ${user.piu ?? "not set"}`;
    case "DISTRICT": return `${user.district ?? "No district"} district`;
    case "FIELD": return `${user.district ?? "No district"} · field`;
    default: return "PMU · all districts";
  }
}

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Dashboard", subtitle: "Project overview and key performance indicators" },
  "/logframe": { title: "Logframe Monitor", subtitle: "Track indicators against targets across all outcomes" },
  "/analytics": { title: "Analytics", subtitle: "Trends, breakdowns, and comparative analysis" },
  "/schemes": { title: "Schemes", subtitle: "Government scheme management and tracking" },
  "/projects": { title: "Projects", subtitle: "Field project implementation and monitoring" },
  "/beneficiaries": { title: "Beneficiaries", subtitle: "Farmer and household beneficiary records" },
  "/approvals": { title: "Approvals", subtitle: "Pending and completed approval workflows" },
  "/users": { title: "User Management", subtitle: "System users, roles and access levels" },
  "/audit": { title: "Audit Trail", subtitle: "Sign-ins, changes and exports, newest first" },
  "/data-sync": { title: "Portal Sync", subtitle: "Nightly pull of applications from the JKCIP portal" },
  "/map": { title: "GIS", subtitle: "Map, duplicate-investment check and GPS quality" },
  "/reports": { title: "Reports", subtitle: "Standard JKCIP reports and exports" },
  "/awpb": { title: "AWPB", subtitle: "Annual Work Plan & Budget workflow" },
  "/profile": { title: "My Profile", subtitle: "Account details, password and two-factor authentication" },
};

export function Header() {
  const pathname = usePathname();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [pwOpen, setPwOpen] = useState(false);
  const { isOnline, pendingCount, syncNow } = useOfflineQueue();
  const pageInfo = PAGE_TITLES[pathname] ?? { title: "JKCIP MIS", subtitle: "" };

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-20">
      <div>
        <h1 className="text-lg font-semibold text-slate-900 font-display leading-tight">
          {pageInfo.title}
        </h1>
        {pageInfo.subtitle && (
          <p className="text-xs text-slate-500 leading-tight hidden sm:block">{pageInfo.subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400 hidden md:block">{today}</span>

        {!isOnline && (
          <span
            className="flex items-center gap-1 text-[11px] font-medium text-red-700 bg-red-50 border border-red-100 rounded-full px-2.5 py-1"
            title="No network connection — new beneficiary records are saved on this device and will sync automatically"
          >
            <WifiOff className="w-3 h-3" /> Offline
          </span>
        )}
        {pendingCount > 0 && (
          <button
            onClick={() => syncNow()}
            className="flex items-center gap-1 text-[11px] font-medium text-saffron-800 bg-saffron-50 border border-saffron-200 rounded-full px-2.5 py-1 hover:bg-saffron-100 transition-colors"
            title="Beneficiary records saved on this device, waiting to sync. Click to retry now."
          >
            <CloudUpload className="w-3 h-3" /> {pendingCount} pending sync
          </button>
        )}

        <span
          className="hidden lg:flex items-center gap-1 text-[11px] font-medium text-brand-800 bg-brand-50 border border-brand-100 rounded-full px-2.5 py-1"
          title="Data on every page is limited to this area"
        >
          <MapPin className="w-3 h-3" /> {scopeLabel(user)}
        </span>

        <button
          onClick={() => setPwOpen(true)}
          title="Change password"
          aria-label="Change password"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <KeyRound className="w-4 h-4" />
        </button>

        <button
          onClick={() => queryClient.invalidateQueries()}
          title="Refresh data"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-slate-200 mx-1" />

        <div className="flex items-center gap-2.5 pl-1">
          <div className="w-8 h-8 rounded-full bg-brand-700 flex items-center justify-center">
            <span className="text-white text-xs font-semibold">
              {user?.fullName?.charAt(0)?.toUpperCase() ?? "U"}
            </span>
          </div>
          <div className="hidden sm:block">
            <p className="text-xs font-semibold text-slate-800 leading-tight">{user?.fullName}</p>
            <p className="text-[10px] text-slate-500 leading-tight">
              {user?.role?.replace(/_/g, " ")}
            </p>
          </div>
        </div>
      </div>

      {pwOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label="Change password">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">Change password</h2>
              <button onClick={() => setPwOpen(false)} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5">
              <ChangePasswordForm onDone={() => setPwOpen(false)} onCancel={() => setPwOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
