/**
 * Pages whose backend is not built yet, plus the safety and emergency pages.
 * Each says plainly what isn't ready and offers what is useful today.
 * NO transport data is invented here (AGENTS.md hard rules).
 */
import {
  ArrowLeft,
  ArrowRight,
  Footprints,
  Hand,
  MapPin,
  MessageCircleQuestion,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Siren,
  TriangleAlert,
} from "lucide-react";
import type { ComponentType } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ComingSoon, PageHeader } from "../../components/ui/States";
import { SafetyTips } from "../safety/SafetyTips";

/** The reminder shown wherever we talk about choosing a taxi. */
function ConfirmReminder() {
  return (
    <p className="flex items-start gap-2 rounded-card border border-brand-300/30 bg-brand-400/15 px-4 py-3 text-fg">
      <Hand className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" aria-hidden="true" />
      Always confirm your destination with the driver or rank representative before boarding.
    </p>
  );
}

export function RoutesPage() {
  return (
    <>
      <PageHeader title="Taxi routes" intro="Soon: enter where you are and where you're going to see verified taxi routes." />
      <div className="space-y-4">
        <ComingSoon
          title="Routes are being verified"
          message="Taxi route information is still being verified. We're working to make your journey guidance reliable."
        >
          <p className="text-fg-2">
            Until then, <Link to="/ranks" className="link">find the nearest taxi rank</Link> and ask a rank marshal which
            queue goes to your destination.
          </p>
        </ComingSoon>
        <ConfirmReminder />
      </div>
    </>
  );
}

const SIGNAL_STEPS: { title: string; text: string; Icon: ComponentType<{ className?: string }> }[] = [
  { title: "Select your starting area", text: "Where you're waiting for a taxi.", Icon: MapPin },
  { title: "Select your destination", text: "Where you want to go.", Icon: Navigation },
  { title: "See verified route guidance", text: "Which taxi goes there, from where.", Icon: ShieldCheck },
  { title: "Learn the local hand signal", text: "Shown with an illustration and its local meaning.", Icon: Hand },
];

export function SignalGuidePage() {
  return (
    <>
      <PageHeader title="Stop the right taxi." intro="Learn local taxi signals and find the correct route." />
      <div className="space-y-6">
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SIGNAL_STEPS.map(({ title, text, Icon }, index) => (
            <li key={title} className="surface flex gap-3 rounded-card p-4">
              <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-fg">
                {index + 1}
              </span>
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-fg">
                  <Icon className="h-4 w-4 text-brand-300" aria-hidden="true" /> {title}
                </p>
                <p className="text-sm text-fg-2">{text}</p>
              </div>
            </li>
          ))}
        </ol>

        <ComingSoon
          title="Verified signal guides are coming soon"
          message="The same hand signal can mean different destinations in different areas, so we only show a signal together with the place it's used, its source and when it was last checked."
        />

        <section className="card space-y-3" aria-labelledby="not-sure-title">
          <h2 id="not-sure-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
            <MessageCircleQuestion className="h-5 w-5 text-brand-300" aria-hidden="true" />
            Not sure which taxi to take?
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-fg marker:text-fg-3">
            <li>At a taxi rank, ask a rank marshal or queue marshal which line goes to your destination.</li>
            <li>On the road, when a taxi slows down, ask the driver: “Are you going to …?” before you get in.</li>
            <li>If you're unsure, wait for the next taxi. It's always fine to ask.</li>
          </ol>
        </section>

        <ConfirmReminder />
      </div>
    </>
  );
}

export function FaresPage() {
  return (
    <>
      <PageHeader title="Fares" intro="What a trip costs, so you can have the right change ready." />
      <ComingSoon
        title="Fares are coming soon"
        message="We'll start with fares published by operators such as Gautrain and Rea Vaya. Taxi fares will only be shown with a recorded source and date, because they differ by route and change over time."
      >
        <p className="text-fg-2">Most minibus taxis only take cash, so keep small change ready.</p>
      </ComingSoon>
    </>
  );
}

export function WalkTrailPage() {
  return (
    <>
      <PageHeader title="Walk trail" intro="See how far you've walked and find your way back to where you started." />
      <ComingSoon
        title="Walk trail is coming soon"
        message="You'll be able to record a walk, see the distance, and get guided back to your starting point if you get lost. It will only track while you have it switched on."
      >
        <p className="flex items-center gap-2 text-fg-2">
          <Footprints className="h-4 w-4 text-brand-300" aria-hidden="true" /> Needs an account and your permission to
          use location.
        </p>
      </ComingSoon>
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
        <p className="text-fg-2">
          Each notice will clearly say whether it is an <strong className="text-fg">official restriction</strong>, a{" "}
          <strong className="text-fg">verified access rule</strong> or an{" "}
          <strong className="text-fg">unconfirmed report</strong>, with its source and date.
        </p>
      </ComingSoon>
    </>
  );
}

export function SafetyPage() {
  return (
    <>
      <PageHeader
        title="Your safety matters."
        intro="Practical tips for travelling by taxi, bus and train, and what to do if something goes wrong."
      />
      <div className="space-y-6">
        <Link
          to="/emergency"
          className="surface flex items-center gap-4 rounded-card border-danger-400/40 p-4 transition hover:border-danger-400"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-danger-400/15 text-danger-300">
            <Siren className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-fg">Emergency information</span>
            <span className="block text-sm text-fg-2">What to do if you're in danger right now.</span>
          </span>
          <ArrowRight className="h-5 w-5 text-fg-3" aria-hidden="true" />
        </Link>

        <SafetyTips />

        <ComingSoon title="Safety notices and reporting are coming soon" />
        <section className="card flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-verified-300" aria-hidden="true" />
          <p className="text-fg-2">
            Reports will be private and reviewed by our team before anything is published. We never publish
            unconfirmed reports as facts.
          </p>
        </section>
      </div>
    </>
  );
}

export function EmergencyPage() {
  const navigate = useNavigate();
  return (
    <article className="mx-auto max-w-2xl space-y-5">
      <button type="button" onClick={() => navigate(-1)} className="link inline-flex items-center gap-1">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </button>

      <header className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-danger-400/15 text-danger-300">
          <TriangleAlert className="h-7 w-7" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg sm:text-[32px]">
            Emergency information
          </h1>
          <p className="mt-1 text-fg-2">If you are in danger, act now. Don't wait for the app.</p>
        </div>
      </header>

      <section className="card space-y-3 border-danger-400/40">
        <p className="text-lg font-semibold text-fg">RankUp is not an emergency service.</p>
        <p className="text-fg-2">
          We don't monitor emergencies and can't send help. If you are in danger, contact the police or emergency
          services straight away, and move to a busy, well-lit place if you can.
        </p>
      </section>

      <section className="card space-y-2" aria-labelledby="contacts-title">
        <h2 id="contacts-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
          <ShieldAlert className="h-5 w-5 text-danger-300" aria-hidden="true" /> Emergency contacts
        </h2>
        <p className="text-fg-2">
          Verified emergency numbers will appear here, each with a button you tap yourself to call. We only publish
          numbers after checking them, and the app never calls anyone without you tapping.
        </p>
      </section>

      <Link to="/safety" className="btn-secondary">
        Safety tips <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

export function AccountPage() {
  return (
    <>
      <PageHeader title="My account" intro="You don't need an account to find transport." />
      <ComingSoon title="Accounts are coming soon">
        <p className="text-fg-2">An account will let you save places and follow up on reports you've made.</p>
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
