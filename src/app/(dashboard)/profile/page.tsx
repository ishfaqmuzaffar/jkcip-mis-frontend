"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { ShieldCheck, ShieldOff, KeyRound, Copy, Check, AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { mfaApi, getApiErrorMessage } from "@/lib/api";
import { scopeLabel } from "@/components/layout/header";
import { ChangePasswordForm } from "@/components/change-password-form";
import { getRoleMeta } from "@/lib/utils";

type SetupStep = { stage: "confirm"; secret: string; qrDataUrl: string } | { stage: "backupCodes"; codes: string[] } | null;

export default function ProfilePage() {
  const { user } = useAuth();
  const [mfaEnabled, setMfaEnabled] = useState(!!user?.mfaEnabled);
  const [setupStep, setSetupStep] = useState<SetupStep>(null);
  const [starting, setStarting] = useState(false);
  const [confirmCode, setConfirmCode] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!user) return null;
  const roleMeta = getRoleMeta(user.role);

  async function startSetup() {
    setStarting(true);
    try {
      const { secret, qrDataUrl } = await mfaApi.setup();
      setSetupStep({ stage: "confirm", secret, qrDataUrl });
      setConfirmCode("");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setStarting(false);
    }
  }

  async function confirmSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmCode) return;
    setConfirming(true);
    try {
      const { backupCodes } = await mfaApi.confirmSetup(confirmCode);
      setSetupStep({ stage: "backupCodes", codes: backupCodes });
      setMfaEnabled(true);
      toast.success("Two-factor authentication enabled");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  }

  async function disable(e: React.FormEvent) {
    e.preventDefault();
    if (!disablePassword || !disableCode) return;
    setDisabling(true);
    try {
      await mfaApi.disable(disablePassword, disableCode);
      setMfaEnabled(false);
      setShowDisableForm(false);
      setDisablePassword("");
      setDisableCode("");
      toast.success("Two-factor authentication disabled");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setDisabling(false);
    }
  }

  function copyBackupCodes(codes: string[]) {
    navigator.clipboard?.writeText(codes.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Account details */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-4">Account details</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wide">Name</p>
            <p className="text-slate-800 font-medium mt-0.5">{user.fullName}</p>
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wide">Email</p>
            <p className="text-slate-800 font-medium mt-0.5">{user.email}</p>
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wide">Role</p>
            <p className="text-slate-800 font-medium mt-0.5">{roleMeta.label}</p>
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wide">Access scope</p>
            <p className="text-slate-800 font-medium mt-0.5">{scopeLabel(user)}</p>
          </div>
        </div>
      </div>

      {/* Change password */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-4">Change password</h3>
        <ChangePasswordForm />
      </div>

      {/* MFA */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-900">Two-factor authentication</h3>
          {mfaEnabled ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Enabled
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1">
              <ShieldOff className="w-3.5 h-3.5" /> Not enabled
            </span>
          )}
        </div>

        {!mfaEnabled && !setupStep && (
          <div>
            <p className="text-sm text-slate-500 mb-4">
              Add a second step at sign-in using an authenticator app (Google Authenticator, Authy, etc.).
            </p>
            <button className="btn-primary" onClick={startSetup} disabled={starting}>
              <KeyRound className="w-3.5 h-3.5" /> {starting ? "Starting…" : "Enable two-factor authentication"}
            </button>
          </div>
        )}

        {setupStep?.stage === "confirm" && (
          <form onSubmit={confirmSetup} className="space-y-4">
            <p className="text-sm text-slate-600">Scan this QR code with your authenticator app, then enter the 6-digit code it shows.</p>
            <div className="flex items-center gap-4">
              <img src={setupStep.qrDataUrl} alt="MFA QR code" className="w-36 h-36 border border-slate-200 rounded-lg" />
              <div className="text-xs text-slate-500">
                <p className="mb-1">Can't scan? Enter this key manually:</p>
                <code className="block bg-slate-50 border border-slate-200 rounded px-2 py-1 font-mono text-slate-700 break-all">{setupStep.secret}</code>
              </div>
            </div>
            <div>
              <label className="form-label" htmlFor="confirm-code">6-digit code</label>
              <input
                id="confirm-code"
                type="text"
                className="form-input max-w-[160px] tracking-widest"
                placeholder="123456"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                autoComplete="one-time-code"
              />
            </div>
            <div className="flex gap-3">
              <button type="button" className="btn-secondary" onClick={() => setSetupStep(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={confirming || !confirmCode}>
                {confirming ? "Verifying…" : "Confirm & enable"}
              </button>
            </div>
          </form>
        )}

        {setupStep?.stage === "backupCodes" && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-amber-800">
                Save these backup codes somewhere safe. Each can be used once to sign in if you lose access to your authenticator app. They won't be shown again.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg p-4">
              {setupStep.codes.map((c) => <div key={c}>{c}</div>)}
            </div>
            <div className="flex gap-3">
              <button type="button" className="btn-secondary" onClick={() => copyBackupCodes(setupStep.codes)}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copied" : "Copy codes"}
              </button>
              <button type="button" className="btn-primary" onClick={() => setSetupStep(null)}>I've saved these codes</button>
            </div>
          </div>
        )}

        {mfaEnabled && !showDisableForm && (
          <button className="btn-secondary" onClick={() => setShowDisableForm(true)}>
            <ShieldOff className="w-3.5 h-3.5" /> Disable two-factor authentication
          </button>
        )}

        {mfaEnabled && showDisableForm && (
          <form onSubmit={disable} className="space-y-4">
            <p className="text-sm text-slate-500">Confirm your password and a current code to disable two-factor authentication.</p>
            <div>
              <label className="form-label" htmlFor="disable-password">Password</label>
              <input id="disable-password" type="password" autoComplete="current-password" className="form-input"
                value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor="disable-code">Authentication or backup code</label>
              <input id="disable-code" type="text" className="form-input max-w-[200px]"
                value={disableCode} onChange={(e) => setDisableCode(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <button type="button" className="btn-secondary" onClick={() => setShowDisableForm(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={disabling || !disablePassword || !disableCode}>
                {disabling ? "Disabling…" : "Disable"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
