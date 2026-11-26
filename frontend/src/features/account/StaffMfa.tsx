/**
 * Two-step verification for moderators and admins (docs/features/09-accounts.md).
 * Staff can't use the moderation dashboard until they pass it in this session.
 */
import { Copy, KeyRound, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";

import { useLogout, useMfaConfirm, useMfaSetup, useMfaVerify } from "../../api/auth";
import type { SessionUser } from "../../api/types";
import { PageHeader } from "../../components/ui/States";
import { errorText } from "./AccountPage";

export function StaffMfa({ user }: { user: SessionUser }) {
  const logout = useLogout();
  return (
    <>
      <PageHeader title="Two-step verification" intro="Staff accounts need a code from an authenticator app (such as Google Authenticator or Microsoft Authenticator) every time they sign in." />
      <div className="mx-auto max-w-md space-y-4">
        {user.mfa_enabled ? <VerifyCode /> : <SetUp />}
        <button type="button" className="btn-ghost" onClick={() => logout.mutate()}>
          Sign out instead
        </button>
      </div>
    </>
  );
}

function VerifyCode() {
  const verify = useMfaVerify();
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        verify.mutate(useRecovery ? { recovery_code: code.trim() } : { code: code.trim() });
      }}
    >
      <label htmlFor="mfa-code" className="flex items-center gap-2 font-semibold text-fg">
        <Smartphone className="h-5 w-5 text-brand-300" aria-hidden="true" />
        {useRecovery ? "Recovery code" : "6-digit code from your app"}
      </label>
      <input
        id="mfa-code"
        className="input num px-3 py-3 text-center text-2xl tracking-[0.3em]"
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        maxLength={useRecovery ? 20 : 6}
        required
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {verify.error && <p role="alert" className="text-sm text-danger-300">{errorText(verify.error)}</p>}
      <button type="submit" className="btn-primary w-full" disabled={verify.isPending}>
        {verify.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Verify
      </button>
      <button type="button" className="link text-sm" onClick={() => { setUseRecovery(!useRecovery); setCode(""); }}>
        {useRecovery ? "Use a code from my app" : "Lost your phone? Use a recovery code"}
      </button>
    </form>
  );
}

function SetUp() {
  const setup = useMfaSetup();
  const confirm = useMfaConfirm();
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  if (confirm.isSuccess) {
    return (
      <section className="card space-y-3" role="status">
        <ShieldCheck className="h-8 w-8 text-verified-300" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-fg">Two-step verification is on</h2>
        <p className="text-fg-2">
          Save these recovery codes somewhere safe (not on this phone). Each one works once if you lose your phone. They won't be shown again.
        </p>
        <ul className="num grid grid-cols-2 gap-2 rounded-xl bg-white/[0.05] p-3 text-sm text-fg">
          {confirm.data.recovery_codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            navigator.clipboard?.writeText(confirm.data.recovery_codes.join("\n")).then(() => setCopied(true), () => undefined);
          }}
        >
          <Copy className="h-4 w-4" aria-hidden="true" /> {copied ? "Copied" : "Copy codes"}
        </button>
      </section>
    );
  }

  if (!setup.data) {
    return (
      <section className="card space-y-3">
        <KeyRound className="h-8 w-8 text-brand-300" aria-hidden="true" />
        <p className="text-fg-2">Set it up once: you'll add RankUp to your authenticator app, then type the code it shows.</p>
        <button type="button" className="btn-primary" onClick={() => setup.mutate()} disabled={setup.isPending}>
          {setup.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Start setup
        </button>
        {setup.error && <p role="alert" className="text-sm text-danger-300">{errorText(setup.error)}</p>}
      </section>
    );
  }

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        confirm.mutate(code.trim());
      }}
    >
      <ol className="list-decimal space-y-2 pl-5 text-fg-2">
        <li>
          On this phone, <a href={setup.data.otpauth_url} className="link">open the authenticator app</a>, or add an account manually with this key:
          <code className="num mt-1 block break-all rounded-lg bg-white/[0.06] px-2 py-1.5 text-fg">{setup.data.secret}</code>
        </li>
        <li>Type the 6-digit code the app shows for RankUp.</li>
      </ol>
      <label htmlFor="mfa-confirm" className="sr-only">
        6-digit code
      </label>
      <input
        id="mfa-confirm"
        className="input num px-3 py-3 text-center text-2xl tracking-[0.3em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        required
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {confirm.error && <p role="alert" className="text-sm text-danger-300">{errorText(confirm.error)}</p>}
      <button type="submit" className="btn-primary w-full" disabled={confirm.isPending}>
        Turn on two-step verification
      </button>
    </form>
  );
}
