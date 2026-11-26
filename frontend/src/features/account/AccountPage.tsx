/**
 * My account (docs/features/09-accounts.md). Browsing never needs an account; it
 * adds saved places, report history and safety reports.
 */
import {
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  downloadMyData,
  useChangePassword,
  useDeleteAccount,
  useLogin,
  useLogout,
  useMySessions,
  useMyReports,
  useRegister,
  useRemoveSavedPlace,
  useResendVerification,
  useSavedPlaces,
  useSession,
  useSignOutOtherDevices,
  useUpdateProfile,
} from "../../api/auth";
import { ApiError } from "../../api/client";
import type { SessionUser } from "../../api/types";
import { ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDate, formatTimeAgo } from "../../lib/format";
import { StaffMfa } from "./StaffMfa";

/** The first error message for a field (or the general one) from a 400 response. */
export function fieldError(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  return error.fieldErrors[field]?.[0];
}

export function errorText(error: unknown): string | undefined {
  if (!error) return undefined;
  if (error instanceof ApiError) {
    const first = Object.values(error.fieldErrors)[0]?.[0];
    return first ?? error.message;
  }
  return "Something went wrong. Please try again.";
}

export function AccountPage() {
  const session = useSession();
  if (session.isPending) return <LoadingState label="Checking your account…" />;
  if (session.error) return <ErrorState message={session.error.message} onRetry={() => void session.refetch()} />;
  const user = session.data;
  if (!user) return <SignedOut />;
  if (user.role !== "user" && !user.mfa_verified) return <StaffMfa user={user} />;
  return <SignedIn user={user} />;
}

// --- Signed out -------------------------------------------------------------------------

function SignedOut() {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  return (
    <>
      <PageHeader
        title={mode === "signin" ? "Sign in" : "Create an account"}
        intro="You don't need an account to find transport. An account lets you save places, follow up on your reports and report safety problems."
      />
      <div className="mx-auto max-w-md space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-white/[0.03] p-1" role="tablist" aria-label="Account">
          {(["signin", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === m ? "bg-brand-500 text-ink-950" : "text-fg-2 hover:text-fg"}`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
        {mode === "signin" ? <SignInForm /> : <RegisterForm onDone={() => setMode("signin")} />}
      </div>
    </>
  );
}

function Field({
  id,
  label,
  children,
  error,
  hint,
}: {
  id: string;
  label: string;
  children: ReactNode;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-fg">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-fg-3">{hint}</p>}
      {error && (
        <p className="text-sm text-danger-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function SignInForm() {
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email: email.trim(), password });
  };
  const generalError = login.error instanceof ApiError && login.error.status !== 400 ? login.error.message : undefined;
  return (
    <form className="card space-y-4" onSubmit={onSubmit}>
      <Field id="signin-email" label="Email" error={fieldError(login.error, "email")}>
        <input id="signin-email" className="input px-3 py-2.5" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field id="signin-password" label="Password" error={fieldError(login.error, "password")}>
        <input id="signin-password" className="input px-3 py-2.5" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {generalError && (
        <p role="alert" className="text-sm text-danger-300">
          {generalError}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={login.isPending}>
        {login.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Sign in
      </button>
      <Link to="/account/forgot-password" className="link block text-center text-sm">
        Forgot your password?
      </Link>
    </form>
  );
}

function RegisterForm({ onDone }: { onDone: () => void }) {
  const register = useRegister();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  if (register.isSuccess) {
    return (
      <section className="card space-y-3" role="status">
        <Mail className="h-8 w-8 text-accent-300" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-fg">Check your email</h2>
        <p className="text-fg-2">{register.data.detail} Open the link in the email, then sign in.</p>
        <button type="button" className="btn-secondary" onClick={onDone}>
          Go to sign in
        </button>
      </section>
    );
  }
  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        register.mutate({ email: email.trim(), password, display_name: name.trim() || undefined });
      }}
    >
      <Field id="reg-email" label="Email" error={fieldError(register.error, "email")}>
        <input id="reg-email" className="input px-3 py-2.5" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field id="reg-password" label="Password" error={fieldError(register.error, "password")} hint="At least 12 characters. A short sentence is easy to remember.">
        <input id="reg-password" className="input px-3 py-2.5" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field id="reg-name" label="Name (optional)" hint="Only shown to you.">
        <input id="reg-name" className="input px-3 py-2.5" maxLength={50} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {register.error instanceof ApiError && register.error.status === 429 && (
        <p role="alert" className="text-sm text-danger-300">
          {register.error.message}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={register.isPending}>
        {register.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Create account
      </button>
      <p className="text-xs text-fg-3">We only keep your email and the name you choose. You can download or delete your data at any time.</p>
    </form>
  );
}

// --- Signed in --------------------------------------------------------------------------

function Section({ title, Icon, children }: { title: string; Icon: typeof UserRound; children: ReactNode }) {
  const id = `acc-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section className="card space-y-3" aria-labelledby={id}>
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold text-fg">
        <Icon className="h-5 w-5 text-brand-300" aria-hidden="true" /> {title}
      </h2>
      {children}
    </section>
  );
}

function SignedIn({ user }: { user: SessionUser }) {
  const logout = useLogout();
  return (
    <>
      <PageHeader title={user.display_name ? `Hello, ${user.display_name}` : "My account"} intro={user.email} />
      <div className="grid gap-4 lg:grid-cols-2">
        {!user.email_verified && <VerifyBanner />}
        {user.role !== "user" && (
          <Link to="/admin" className="surface flex items-center gap-3 rounded-card p-4 transition hover:border-brand-300/50 lg:col-span-2">
            <ShieldCheck className="h-6 w-6 text-brand-300" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold text-fg">Moderation dashboard</span>
              <span className="block text-sm text-fg-2">Reports, live alerts, safety notices{user.role === "admin" ? " and users" : ""}.</span>
            </span>
          </Link>
        )}
        <SavedPlacesSection />
        <MyReportsSection />
        <ProfileSection user={user} />
        <PasswordSection />
        <DevicesSection />
        <DataSection />
      </div>
      <button type="button" className="btn-secondary mt-6" onClick={() => logout.mutate()} disabled={logout.isPending}>
        <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
      </button>
    </>
  );
}

function VerifyBanner() {
  const resend = useResendVerification();
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-card border border-caution-300/30 bg-caution-400/10 p-4 lg:col-span-2" role="status">
      <Mail className="h-5 w-5 text-caution-300" aria-hidden="true" />
      <p className="flex-1 text-sm text-fg">
        Confirm your email address to report safety problems. We sent you a link when you signed up.
      </p>
      <button type="button" className="btn-secondary" onClick={() => resend.mutate()} disabled={resend.isPending || resend.isSuccess}>
        {resend.isSuccess ? "Link sent" : "Send a new link"}
      </button>
    </section>
  );
}

function SavedPlacesSection() {
  const saved = useSavedPlaces(true);
  const remove = useRemoveSavedPlace();
  return (
    <Section title="Saved places" Icon={MapPin}>
      {saved.isPending ? (
        <LoadingState />
      ) : !saved.data?.length ? (
        <p className="text-sm text-fg-2">
          Nothing saved yet. Open a rank or station and tap <strong className="text-fg">Save</strong>.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {saved.data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{p.label}</span>
                {p.place && (
                  <Link to={`/places/${p.place.id}`} className="link text-sm">
                    {p.place.name}
                  </Link>
                )}
                {p.area && <span className="text-sm text-fg-2">{p.area.name}</span>}
              </span>
              <button type="button" className="rounded-full p-2 text-fg-3 hover:bg-white/10 hover:text-fg" aria-label={`Remove ${p.label}`} onClick={() => remove.mutate(p.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function MyReportsSection() {
  const reports = useMyReports(true);
  return (
    <Section title="My reports" Icon={CheckCircle2}>
      {reports.isPending ? (
        <LoadingState />
      ) : !reports.data?.length ? (
        <p className="text-sm text-fg-2">
          You haven't sent any reports. <Link to="/report" className="link">Report a problem</Link>
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {reports.data.map((r) => (
            <li key={r.id} className="space-y-0.5 py-2">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-fg">{r.report_type_label}</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-fg-2">{r.status_label}</span>
              </p>
              <p className="line-clamp-2 text-sm text-fg-2">{r.description}</p>
              <p className="text-xs text-fg-3">Sent {formatDate(r.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ProfileSection({ user }: { user: SessionUser }) {
  const update = useUpdateProfile();
  const [name, setName] = useState(user.display_name ?? "");
  return (
    <Section title="Profile" Icon={UserRound}>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(name.trim());
        }}
      >
        <div className="flex-1">
          <Field id="profile-name" label="Name" error={fieldError(update.error, "display_name")}>
            <input id="profile-name" className="input px-3 py-2.5" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </div>
        <button type="submit" className="btn-secondary" disabled={update.isPending}>
          {update.isSuccess ? "Saved" : "Save"}
        </button>
      </form>
    </Section>
  );
}

function PasswordSection() {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  return (
    <Section title="Password" Icon={KeyRound}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate({ current_password: current, new_password: next }, { onSuccess: () => { setCurrent(""); setNext(""); } });
        }}
      >
        <Field id="pw-current" label="Current password" error={fieldError(change.error, "current_password")}>
          <input id="pw-current" className="input px-3 py-2.5" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field id="pw-new" label="New password" error={fieldError(change.error, "new_password")} hint="At least 12 characters.">
          <input id="pw-new" className="input px-3 py-2.5" type="password" autoComplete="new-password" minLength={12} required value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        {change.isSuccess && <p className="text-sm text-verified-300" role="status">{change.data.detail}</p>}
        <button type="submit" className="btn-secondary" disabled={change.isPending}>
          Change password
        </button>
      </form>
    </Section>
  );
}

function DevicesSection() {
  const sessions = useMySessions(true);
  const others = useSignOutOtherDevices();
  return (
    <Section title="Signed-in devices" Icon={Laptop}>
      {sessions.isPending ? (
        <LoadingState />
      ) : (
        <ul className="divide-y divide-line">
          {sessions.data?.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span>
                <span className="block font-medium text-fg">
                  {s.user_agent_summary || "Unknown device"} {s.current && <span className="text-brand-300">(this device)</span>}
                </span>
                <span className="text-fg-3">
                  Last active {formatTimeAgo(s.last_seen_at)}
                  {s.ip_prefix && ` · ${s.ip_prefix}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {(sessions.data?.length ?? 0) > 1 && (
        <button type="button" className="btn-secondary" onClick={() => others.mutate()} disabled={others.isPending}>
          Sign out other devices
        </button>
      )}
      {others.isSuccess && <p className="text-sm text-verified-300" role="status">{others.data.detail}</p>}
    </Section>
  );
}

function DataSection() {
  const remove = useDeleteAccount();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [downloading, setDownloading] = useState(false);
  return (
    <Section title="Your data" Icon={Download}>
      <p className="text-sm text-fg-2">Download everything RankUp holds about you, or delete your account. Reports you sent stay with our team but are no longer linked to you.</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secondary"
          disabled={downloading}
          onClick={() => {
            setDownloading(true);
            void downloadMyData().finally(() => setDownloading(false));
          }}
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Download my data
        </button>
        {!confirming && (
          <button type="button" className="btn-ghost text-danger-300" onClick={() => setConfirming(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete my account
          </button>
        )}
      </div>
      {confirming && (
        <form
          className="space-y-2 rounded-xl border border-danger-400/30 bg-danger-400/10 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            remove.mutate(password);
          }}
        >
          <Field id="delete-password" label="Type your password to delete your account" error={fieldError(remove.error, "password")}>
            <input id="delete-password" className="input px-3 py-2.5" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-danger-600 px-4 py-2.5 font-semibold text-white hover:bg-danger-700" disabled={remove.isPending}>
              Delete forever
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}
