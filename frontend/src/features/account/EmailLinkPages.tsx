/** Pages that the links in RankUp's emails open: confirm email, forgot and reset password. */
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { useConfirmPasswordReset, useRequestPasswordReset, useVerifyEmail } from "../../api/auth";
import { PageHeader } from "../../components/ui/States";
import { errorText, fieldError } from "./AccountPage";

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const verify = useVerifyEmail();
  const sent = useRef(false);
  useEffect(() => {
    // Once only, even when React runs effects twice in development.
    if (token && !sent.current) {
      sent.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  return (
    <>
      <PageHeader title="Confirm your email" />
      <section className="card mx-auto max-w-md space-y-3" role="status">
        {verify.isSuccess ? (
          <>
            <CheckCircle2 className="h-8 w-8 text-verified-300" aria-hidden="true" />
            <p className="text-fg">Your email address is confirmed. You can now report safety problems.</p>
            <Link to="/account" className="btn-primary">
              Go to my account
            </Link>
          </>
        ) : verify.isError || !token ? (
          <>
            <p className="text-danger-300">{token ? errorText(verify.error) : "This link is incomplete."}</p>
            <Link to="/account" className="btn-secondary">
              Go to my account to get a new link
            </Link>
          </>
        ) : (
          <p className="flex items-center gap-2 text-fg-2">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Confirming…
          </p>
        )}
      </section>
    </>
  );
}

export function ForgotPasswordPage() {
  const request = useRequestPasswordReset();
  const [email, setEmail] = useState("");
  return (
    <>
      <PageHeader title="Forgot your password?" intro="We'll email you a link to choose a new one." />
      {request.isSuccess ? (
        <section className="card mx-auto max-w-md space-y-3" role="status">
          <Mail className="h-8 w-8 text-accent-300" aria-hidden="true" />
          <p className="text-fg">{request.data.detail}</p>
          <p className="text-sm text-fg-2">The link works for 30 minutes. Check your spam folder if it doesn't arrive.</p>
        </section>
      ) : (
        <form
          className="card mx-auto max-w-md space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            request.mutate(email.trim());
          }}
        >
          <label htmlFor="forgot-email" className="text-sm font-semibold text-fg">
            Email
          </label>
          <input id="forgot-email" className="input px-3 py-2.5" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {request.error && <p role="alert" className="text-sm text-danger-300">{errorText(request.error)}</p>}
          <button type="submit" className="btn-primary w-full" disabled={request.isPending}>
            Send reset link
          </button>
        </form>
      )}
    </>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const confirm = useConfirmPasswordReset();
  const [password, setPassword] = useState("");
  return (
    <>
      <PageHeader title="Choose a new password" />
      {confirm.isSuccess ? (
        <section className="card mx-auto max-w-md space-y-3" role="status">
          <CheckCircle2 className="h-8 w-8 text-verified-300" aria-hidden="true" />
          <p className="text-fg">{confirm.data.detail}</p>
          <Link to="/account" className="btn-primary">
            Sign in
          </Link>
        </section>
      ) : (
        <form
          className="card mx-auto max-w-md space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            confirm.mutate({ uid: params.get("uid") ?? "", token: params.get("token") ?? "", new_password: password });
          }}
        >
          <label htmlFor="reset-password" className="text-sm font-semibold text-fg">
            New password
          </label>
          <input id="reset-password" className="input px-3 py-2.5" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="text-xs text-fg-3">At least 12 characters.</p>
          {confirm.error && (
            <p role="alert" className="text-sm text-danger-300">
              {fieldError(confirm.error, "new_password") ?? errorText(confirm.error)}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={confirm.isPending}>
            Save new password
          </button>
        </form>
      )}
    </>
  );
}
