/**
 * Pages whose backend is not built yet. Each says so plainly and offers what
 * is useful today. NO transport data is invented here (AGENTS.md hard rules).
 */
import { Hand, MessageCircleQuestion, Phone, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { ComingSoon, PageHeader } from "../../components/ui/States";
import { SafetyTips } from "../safety/SafetyTips";

export function RoutesPage() {
  return (
    <>
      <PageHeader title="Taxi routes" intro="Enter where you are and where you're going to see verified taxi routes." />
      <ComingSoon title="Route finder is coming soon">
        <p className="text-slate-200">
          Until then, <Link to="/ranks" className="link">find the nearest taxi rank</Link> and ask a rank marshal
          which queue goes to your destination.
        </p>
      </ComingSoon>
    </>
  );
}

export function SignalGuidePage() {
  return (
    <>
      <PageHeader
        title="How to stop a taxi"
        intro="Taxi hand signals depend on where you are and where you're going. We'll show the right signal for your trip once it has been checked locally."
      />
      <div className="space-y-4">
        <ComingSoon title="Verified hand-signal guides are coming soon" />
        <section className="card space-y-3" aria-labelledby="not-sure-title">
          <h2 id="not-sure-title" className="flex items-center gap-2 text-lg font-semibold text-white">
            <MessageCircleQuestion className="h-5 w-5 text-brand-300" aria-hidden="true" />
            Not sure which taxi to take?
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-slate-200">
            <li>At a taxi rank, ask a rank marshal or queue marshal which line goes to your destination.</li>
            <li>On the road, when a taxi slows down, ask the driver: “Are you going to …?” before you get in.</li>
            <li>If you're unsure, wait for the next taxi. It's always fine to ask.</li>
          </ol>
          <p className="flex items-center gap-2 rounded-xl bg-brand-400/15 px-3 py-2 text-brand-200">
            <Hand className="h-5 w-5 shrink-0" aria-hidden="true" />
            Always confirm the destination with the driver before you get in.
          </p>
        </section>
      </div>
    </>
  );
}

export function EhailingPage() {
  return (
    <>
      <PageHeader
        title="E-hailing pickup information"
        intro="Places where Uber, Bolt and other e-hailing drivers may have pickup restrictions or access rules."
      />
      <ComingSoon title="Pickup information is coming soon">
        <p className="text-slate-200">
          Each notice will clearly say whether it is an <strong>official restriction</strong>, a{" "}
          <strong>verified access rule</strong> or an <strong>unconfirmed report</strong>, with its source and date.
        </p>
      </ComingSoon>
    </>
  );
}

export function SafetyPage() {
  return (
    <>
      <PageHeader title="Safety centre" intro="Safety tips, notices, emergency numbers and how to report a problem." />
      <div className="space-y-4">
        <section id="emergency" className="card space-y-2 border-l-4 border-l-danger-400" aria-labelledby="emergency-title">
          <h2 id="emergency-title" className="flex items-center gap-2 text-lg font-semibold text-white">
            <Phone className="h-5 w-5 text-danger-300" aria-hidden="true" /> In an emergency
          </h2>
          <p className="text-slate-200">
            <strong>RankUp is not an emergency service.</strong> If you are in danger, contact your local emergency
            services or the police straight away.
          </p>
          <p className="text-sm text-slate-300">
            A list of verified emergency numbers will appear here soon. We only publish numbers after checking them.
          </p>
        </section>
        <SafetyTips />
        <ComingSoon title="Safety notices and reporting are coming soon" />
        <section className="card flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-verified-300" aria-hidden="true" />
          <p className="text-slate-200">
            Reports will be private and reviewed by our team before anything is published. We never publish
            unconfirmed reports as facts.
          </p>
        </section>
      </div>
    </>
  );
}

export function AccountPage() {
  return (
    <>
      <PageHeader title="My account" intro="You don't need an account to find transport." />
      <ComingSoon title="Accounts are coming soon">
        <p className="text-slate-200">An account will let you save places and follow up on reports you've made.</p>
      </ComingSoon>
    </>
  );
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" intro="We couldn't find that page." />
      <Link to="/" className="btn-primary">
        Go home
      </Link>
    </>
  );
}
