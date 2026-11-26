/**
 * Moderation dashboard (docs/features/10-admin-dashboard.md) for moderators and admins
 * who passed two-step verification. The backend checks every permission again (D6);
 * this page only shows what the signed-in person may use.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Coins, EyeOff, Flag, Loader2, Megaphone, ScrollText, ShieldAlert, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { useSession } from "../../api/auth";
import { apiGet, apiPatch, apiPost } from "../../api/client";
import type {
  PaginatedAuditList,
  PaginatedStaffReportList,
  PaginatedStaffUserList,
  StaffAlert,
  StaffReport,
  StaffSafetyNotice,
  StaffTaxiFare,
  Stats,
} from "../../api/types";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui/States";
import { formatDate, formatTimeAgo } from "../../lib/format";
import { errorText } from "../account/AccountPage";

type Tab = "reports" | "fares" | "alerts" | "notices" | "users" | "audit";

export function AdminPage() {
  const session = useSession();
  const [tab, setTab] = useState<Tab>("reports");
  const user = session.data;

  if (session.isPending) return <LoadingState />;
  if (!user || user.role === "user" || !user.mfa_verified) {
    return (
      <>
        <PageHeader title="Moderation dashboard" />
        <EmptyState title="For RankUp moderators and admins">
          <Link to="/account" className="link">
            Sign in with a staff account
          </Link>{" "}
          and complete two-step verification.
        </EmptyState>
      </>
    );
  }

  const tabs: { id: Tab; label: string; Icon: typeof Flag; adminOnly?: boolean }[] = [
    { id: "reports", label: "Reports", Icon: Flag },
    { id: "fares", label: "Taxi fares", Icon: Coins },
    { id: "alerts", label: "Live alerts", Icon: Megaphone },
    { id: "notices", label: "Safety notices", Icon: ShieldAlert },
    { id: "users", label: "Users", Icon: Users, adminOnly: true },
    { id: "audit", label: "Audit log", Icon: ScrollText },
  ];

  return (
    <>
      <PageHeader title="Moderation dashboard" intro={`Signed in as ${user.email} (${user.role}). Every action is recorded in the audit log.`} />
      <StatsRow />
      <div className="mb-4 mt-6 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Dashboard sections">
        {tabs
          .filter((t) => !t.adminOnly || user.role === "admin")
          .map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition ${tab === id ? "border-brand-300 text-fg" : "border-transparent text-fg-3 hover:text-fg"}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </button>
          ))}
      </div>
      {tab === "reports" && <ReportsQueue />}
      {tab === "fares" && <FareReview />}
      {tab === "alerts" && <AlertsModeration />}
      {tab === "notices" && <SafetyNotices />}
      {tab === "users" && <UsersAdmin />}
      {tab === "audit" && <AuditLog />}
    </>
  );
}

function StatsRow() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: ({ signal }) => apiGet<Stats>("/admin/stats", undefined, signal) });
  const items: [string, number | undefined][] = [
    ["Reports waiting", stats.data?.reports_waiting],
    ["In review", stats.data?.reports_in_review],
    ["Fares to check", stats.data?.fares_waiting],
    ["Live alerts", stats.data?.live_alerts],
    ["Reports this week", stats.data?.reports_last_7_days],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Overview">
      {items.map(([label, value]) => (
        <div key={label} className="card p-3">
          <dt className="flex items-center gap-1 text-xs text-fg-3">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> {label}
          </dt>
          <dd className="num mt-1 text-2xl font-semibold text-fg">{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

// --- Reports ----------------------------------------------------------------------------

const NEXT: Record<string, { to: string; label: string; needsNote?: boolean }[]> = {
  submitted: [{ to: "in_review", label: "Start review" }],
  in_review: [
    { to: "accepted", label: "Accept" },
    { to: "rejected", label: "Reject", needsNote: true },
  ],
};

function ReportsQueue() {
  const [status, setStatus] = useState("submitted");
  const reports = useQuery({
    queryKey: ["admin", "reports", status],
    queryFn: ({ signal }) => apiGet<PaginatedStaffReportList>("/admin/reports", { status, page_size: 50 }, signal),
  });
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {[
          ["submitted", "New"],
          ["in_review", "In review"],
          ["accepted", "Accepted"],
          ["rejected", "Rejected"],
        ].map(([value, label]) => (
          <button key={value} type="button" className="chip" aria-pressed={status === value} onClick={() => setStatus(value!)}>
            {label}
          </button>
        ))}
      </div>
      <QueryList query={reports} empty="No reports here." render={(r: StaffReport) => <ReportRow key={r.id} report={r} />} />
    </section>
  );
}

function ReportRow({ report }: { report: StaffReport }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const move = useMutation({
    mutationFn: (to_status: string) => apiPost<StaffReport>(`/admin/reports/${report.id}/transition`, { to_status, note }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
  return (
    <article className="card space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-fg">{report.report_type_label}</h3>
        <span className="text-xs text-fg-3">{formatTimeAgo(report.created_at)}</span>
      </div>
      {/* Plain text, never HTML: reports can contain anything. */}
      <p className="whitespace-pre-wrap text-fg-2">{report.description}</p>
      <p className="text-xs text-fg-3">
        {report.reporter_email ? `From ${report.reporter_email}` : "Anonymous"}
        {report.target_type && ` · about a ${report.target_type.replace("_", " ")}`}
        {report.location && ` · at ${report.location.lat}, ${report.location.lng}`}
      </p>
      {NEXT[report.status ?? ""] && (
        <div className="space-y-2">
          {report.status === "in_review" && (
            <>
              <label htmlFor={`note-${report.id}`} className="sr-only">
                Note (needed to reject)
              </label>
              <input id={`note-${report.id}`} className="input px-3 py-2 text-sm" placeholder="Note (needed to reject)" value={note} onChange={(e) => setNote(e.target.value)} />
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {NEXT[report.status ?? ""]!.map((a) => (
              <button
                key={a.to}
                type="button"
                className={a.to === "rejected" ? "btn-secondary" : "btn-primary"}
                disabled={move.isPending || (a.needsNote && !note.trim())}
                onClick={() => move.mutate(a.to)}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {report.resolution_note && <p className="text-sm text-fg-2">Note: {report.resolution_note}</p>}
      {move.error && <p role="alert" className="text-sm text-danger-300">{errorText(move.error)}</p>}
    </article>
  );
}

// --- Taxi fares (D25) -------------------------------------------------------------------

function FareReview() {
  const client = useQueryClient();
  const fares = useQuery({
    queryKey: ["admin", "taxi-fares"],
    queryFn: ({ signal }) => apiGet<StaffTaxiFare[]>("/admin/taxi-fares", { status: "pending" }, signal),
  });
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "approve" | "reject" }) =>
      apiPost<StaffTaxiFare>(`/admin/taxi-fares/${id}/review`, { decision }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
  return (
    <section className="space-y-3">
      <p className="text-sm text-fg-2">
        Fares passengers say they paid. Approve fares that look right for the trip; they appear on the route and the Fares page,
        labelled "not confirmed".
      </p>
      {review.error && <p role="alert" className="text-sm text-danger-300">{errorText(review.error)}</p>}
      {fares.isPending ? (
        <LoadingState />
      ) : fares.error ? (
        <ErrorState message={fares.error.message} />
      ) : !fares.data.length ? (
        <EmptyState title="No fares waiting." />
      ) : (
        <ul className="space-y-2">
          {fares.data.map((f) => (
            <li key={f.id} className="card flex flex-wrap items-center gap-3 p-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">
                  {f.origin} → {f.destination_label} <span className="num ml-1">R{f.amount}</span>
                </span>
                <span className="text-xs text-fg-3">
                  {formatTimeAgo(f.created_at)} · {f.reporter_email ?? "anonymous"} · {f.has_route ? "matches a known route" : "no known route yet"}
                </span>
              </span>
              <button type="button" className="btn-primary" disabled={review.isPending} onClick={() => review.mutate({ id: f.id, decision: "approve" })}>
                Approve
              </button>
              <button type="button" className="btn-secondary" disabled={review.isPending} onClick={() => review.mutate({ id: f.id, decision: "reject" })}>
                Reject
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// --- Live alerts ------------------------------------------------------------------------

function AlertsModeration() {
  const client = useQueryClient();
  const alerts = useQuery({ queryKey: ["admin", "alerts"], queryFn: ({ signal }) => apiGet<StaffAlert[]>("/admin/alerts", undefined, signal) });
  const hide = useMutation({
    mutationFn: (id: string) => apiPost<StaffAlert>(`/admin/alerts/${id}/hide`, { reason: "False or abusive report" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
  return (
    <section className="space-y-3">
      <p className="text-sm text-fg-2">Alerts from the last 24 hours. Hide anything false or abusive; it disappears from every map at once.</p>
      {alerts.isPending ? (
        <LoadingState />
      ) : alerts.error ? (
        <ErrorState message={alerts.error.message} />
      ) : !alerts.data.length ? (
        <EmptyState title="No alerts in the last 24 hours." />
      ) : (
        <ul className="space-y-2">
          {alerts.data.map((a) => (
            <li key={a.id} className="card flex flex-wrap items-center gap-3 p-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{a.alert_type_label}</span>
                <span className="text-xs text-fg-3">
                  {formatTimeAgo(a.created_at)} · {a.still_there_count} still there · {a.gone_count} gone · {a.location.lat}, {a.location.lng}
                </span>
              </span>
              {a.hidden_at ? (
                <span className="text-xs text-fg-3">Hidden {formatTimeAgo(a.hidden_at)}</span>
              ) : (
                <button type="button" className="btn-secondary" onClick={() => hide.mutate(a.id)} disabled={hide.isPending}>
                  <EyeOff className="h-4 w-4" aria-hidden="true" /> Hide
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// --- Safety notices ---------------------------------------------------------------------

function SafetyNotices() {
  const client = useQueryClient();
  const notices = useQuery({
    queryKey: ["admin", "safety-notices"],
    queryFn: ({ signal }) => apiGet<StaffSafetyNotice[]>("/admin/safety-notices", undefined, signal),
  });
  const [form, setForm] = useState({ title: "", body: "", severity: "caution", notice_type: "disruption", source_name: "", source_url: "" });
  const publish = useMutation({
    mutationFn: () => apiPost<StaffSafetyNotice>("/admin/safety-notices", { ...form, source_url: form.source_url || undefined }),
    onSuccess: () => {
      setForm((f) => ({ ...f, title: "", body: "", source_name: "", source_url: "" }));
      return client.invalidateQueries({ queryKey: ["admin"] });
    },
  });
  const unpublish = useMutation({
    mutationFn: (id: string) => apiPost<StaffSafetyNotice>(`/admin/safety-notices/${id}/unpublish`, {}),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin"] }),
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <form
        className="card space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          publish.mutate();
        }}
      >
        <h3 className="font-semibold text-fg">Publish a checked notice</h3>
        <p className="text-sm text-fg-2">Neutral and factual. Never name or blame a person or group. Always give the source.</p>
        <AdminField id="n-title" label="Title">
          <input id="n-title" className="input px-3 py-2" maxLength={140} required value={form.title} onChange={set("title")} />
        </AdminField>
        <AdminField id="n-body" label="What passengers should know">
          <textarea id="n-body" className="input min-h-24 px-3 py-2" maxLength={4000} required value={form.body} onChange={set("body")} />
        </AdminField>
        <div className="grid grid-cols-2 gap-2">
          <AdminField id="n-sev" label="Severity">
            <select id="n-sev" className="input px-3 py-2" value={form.severity} onChange={set("severity")}>
              <option value="info">Info</option>
              <option value="caution">Caution</option>
              <option value="warning">Warning</option>
            </select>
          </AdminField>
          <AdminField id="n-type" label="Type">
            <select id="n-type" className="input px-3 py-2" value={form.notice_type} onChange={set("notice_type")}>
              <option value="disruption">Disruption</option>
              <option value="unsafe_pickup">Unsafe pickup point</option>
              <option value="safety_notice">Safety notice</option>
              <option value="guidance">Guidance</option>
            </select>
          </AdminField>
        </div>
        <AdminField id="n-src" label="Source (who said it, and when)">
          <input id="n-src" className="input px-3 py-2" maxLength={200} required placeholder="e.g. Association statement, 26 Nov 2026" value={form.source_name} onChange={set("source_name")} />
        </AdminField>
        <AdminField id="n-url" label="Source link (optional)">
          <input id="n-url" className="input px-3 py-2" type="url" value={form.source_url} onChange={set("source_url")} />
        </AdminField>
        {publish.error && <p role="alert" className="text-sm text-danger-300">{errorText(publish.error)}</p>}
        <button type="submit" className="btn-primary" disabled={publish.isPending}>
          {publish.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Publish
        </button>
      </form>
      <div className="space-y-2">
        {notices.data?.map((n) => (
          <article key={n.id} className="card space-y-1 p-3">
            <p className="flex items-center justify-between gap-2">
              <span className="font-semibold text-fg">{n.title}</span>
              <span className="text-xs text-fg-3">{n.is_published ? n.severity : "unpublished"}</span>
            </p>
            <p className="text-xs text-fg-3">
              {n.source} · from {formatDate(n.valid_from)}
            </p>
            {n.is_published && (
              <button type="button" className="btn-ghost px-0 text-sm" onClick={() => unpublish.mutate(n.id)}>
                Unpublish
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function AdminField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      {children}
    </div>
  );
}

// --- Users (admins) ---------------------------------------------------------------------

function UsersAdmin() {
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const users = useQuery({
    queryKey: ["admin", "users", q],
    queryFn: ({ signal }) => apiGet<PaginatedStaffUserList>("/admin/users", { q, page_size: 50 }, signal),
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; is_active?: boolean }) => apiPatch(`/admin/users/${id}`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "users"] }),
  });
  return (
    <section className="space-y-3">
      <label htmlFor="user-q" className="sr-only">
        Search by email
      </label>
      <input id="user-q" className="input px-3 py-2" placeholder="Search by email" value={q} onChange={(e) => setQ(e.target.value)} />
      {update.error && <p role="alert" className="text-sm text-danger-300">{errorText(update.error)}</p>}
      <QueryList
        query={users}
        empty="No users found."
        render={(u: PaginatedStaffUserList["results"][number]) => (
          <div key={u.id} className="card flex flex-wrap items-center gap-3 p-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-fg">{u.email}</span>
              <span className="text-xs text-fg-3">
                Joined {formatDate(u.created_at)} · {u.mfa_enabled ? "2-step on" : "2-step off"}
                {!u.is_active && " · blocked"}
              </span>
            </span>
            <label htmlFor={`role-${u.id}`} className="sr-only">
              Role for {u.email}
            </label>
            <select id={`role-${u.id}`} className="input w-auto px-2 py-1.5 text-sm" value={u.role} onChange={(e) => update.mutate({ id: u.id, role: e.target.value })}>
              <option value="user">Passenger</option>
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
            </select>
            <button type="button" className="btn-ghost text-sm" onClick={() => update.mutate({ id: u.id, is_active: !u.is_active })}>
              {u.is_active ? "Block" : "Unblock"}
            </button>
          </div>
        )}
      />
    </section>
  );
}

// --- Audit log --------------------------------------------------------------------------

function AuditLog() {
  const log = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: ({ signal }) => apiGet<PaginatedAuditList>("/admin/audit-log", { page_size: 50 }, signal),
  });
  return (
    <QueryList
      query={log}
      empty="Nothing recorded yet."
      render={(row: PaginatedAuditList["results"][number]) => (
        <div key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line py-2 text-sm">
          <span className="font-mono text-fg">{row.action}</span>
          <span className="text-fg-3">
            {row.actor ?? "system"} · {formatTimeAgo(row.created_at)}
          </span>
        </div>
      )}
    />
  );
}

// --- Shared ---------------------------------------------------------------------------

function QueryList<T>({
  query,
  empty,
  render,
}: {
  query: { isPending: boolean; error: Error | null; data?: { results: T[] } };
  empty: string;
  render: (item: T) => ReactNode;
}) {
  if (query.isPending) return <LoadingState />;
  if (query.error) return <ErrorState message={query.error.message} />;
  if (!query.data?.results.length) return <EmptyState title={empty} />;
  return <div className="space-y-2">{query.data.results.map(render)}</div>;
}
