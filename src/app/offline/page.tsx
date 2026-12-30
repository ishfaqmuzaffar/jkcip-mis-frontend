"use client";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="card w-full max-w-md p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
          <WifiOff className="w-6 h-6 text-slate-400" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-slate-900">You're offline</h1>
          <p className="text-sm text-slate-500 mt-1">
            This page hasn't been opened on this device before, so it isn't available offline.
            Beneficiary registration already open in another tab keeps working, and anything you
            save there will sync automatically once you're back online.
          </p>
        </div>
        <Link href="/beneficiaries" className="btn-primary w-full justify-center">
          Go to Beneficiaries
        </Link>
      </div>
    </div>
  );
}
