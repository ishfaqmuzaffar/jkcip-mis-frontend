"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { KeyRound } from "lucide-react";
import { authApi, getApiErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/** Same rule as the server: 8+ characters with letters and numbers. */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return "At least 8 characters";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Use both letters and numbers";
  return null;
}

export function ChangePasswordForm({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void }) {
  const { replaceToken } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const problem = next ? passwordProblem(next) : null;
  const mismatch = confirm && next !== confirm;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem || mismatch || !current) return;
    setSaving(true);
    try {
      const { accessToken } = await authApi.changePassword(current, next);
      await replaceToken(accessToken);
      toast.success("Password changed");
      onDone?.();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="form-label" htmlFor="cp-current">Current password</label>
        <input id="cp-current" type="password" autoComplete="current-password" className="form-input"
          value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div>
        <label className="form-label" htmlFor="cp-new">New password</label>
        <input id="cp-new" type="password" autoComplete="new-password" className="form-input"
          value={next} onChange={(e) => setNext(e.target.value)} aria-describedby="cp-rule" />
        <p id="cp-rule" className={`text-xs mt-1 ${problem ? "text-red-600" : "text-slate-500"}`}>
          {problem ?? "At least 8 characters, with letters and numbers."}
        </p>
      </div>
      <div>
        <label className="form-label" htmlFor="cp-confirm">Confirm new password</label>
        <input id="cp-confirm" type="password" autoComplete="new-password" className="form-input"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {mismatch && <p className="text-xs mt-1 text-red-600">Passwords don't match</p>}
      </div>
      <div className="flex justify-end gap-3 pt-1">
        {onCancel && <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>}
        <button type="submit" className="btn-primary" disabled={saving || !current || !next || !!problem || next !== confirm}>
          <KeyRound className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}
