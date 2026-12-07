/**
 * Pages whose backend is not built yet, plus the safety and emergency pages.
 * Each says plainly what isn't ready and offers what is useful today.
 * NO transport data is invented here (AGENTS.md hard rules).
 */
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Hand,
  MapPin,
  Megaphone,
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
import { EmergencyContacts } from "../safety/EmergencyContacts";
import { SafetyNoticeList } from "../safety/SafetyNoticeList";
import { SafetyTips } from "../safety/SafetyTips";
import { HandSignalArt } from "./HandSignalArt";
import { HAND_SIGNALS, SIGNALS_CHECKED_ON } from "./handSignals";

/** The reminder shown wherever we talk about choosing a taxi. */
function ConfirmReminder() {
  return (
    <p className="flex items-start gap-2 rounded-card border border-brand-300/30 bg-brand-400/15 px-4 py-3 text-fg">
      <Hand className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" aria-hidden="true" />
      Always confirm your destination with the driver or rank representative before boarding.
    </p>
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

        <section className="space-y-3" aria-labelledby="signals-title">
          <div>
            <h2 id="signals-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
              <Hand className="h-5 w-5 text-brand-300" aria-hidden="true" />
              Signs reported in Gauteng
            </h2>
            <p className="text-sm text-fg-2">
              The same sign can mean a different place in a different area, so each one says where it's used.
              These come from published reports and haven't been checked at the ranks by RankUp yet.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {HAND_SIGNALS.map((signal) => (
              <li key={signal.destination} className="surface space-y-2 rounded-card p-4">
                <div className="flex items-center gap-4">
                  <HandSignalArt kind={signal.illustration} label={signal.imageLabel} />
                  <div className="space-y-1">
                    <p className="font-semibold text-fg">{signal.destination}</p>
                    <p className="text-fg">{signal.how}</p>
                  </div>
                </div>
                <p className="flex items-center gap-1.5 text-sm text-fg-2">
                  <MapPin className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
                  Used in {signal.where}
                </p>
                {signal.note && <p className="text-sm text-fg-2">{signal.note}</p>}
                <p className="text-xs text-fg-3">
                  Reported – not checked by RankUp. Source:{" "}
                  {signal.sources.map((source, index) => (
                    <span key={source.url}>
                      {index > 0 && "; "}
                      <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-fg">
                        {source.publisher}, “{source.title}”
                      </a>{" "}
                      ({source.published})
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-3">Sources checked on {SIGNALS_CHECKED_ON}.</p>
        </section>

        <ComingSoon
          title="Verified guides are coming"
          message="We'll add more signs once we've checked them at the ranks and recorded their source and date."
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

        <Link
          to="/alerts"
          className="surface flex items-center gap-4 rounded-card p-4 transition hover:border-caution-300/60"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-caution-400/15 text-caution-300">
            <Megaphone className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold text-fg">Live alerts</span>
            <span className="block text-sm text-fg-2">Strikes, closed roads and closed ranks reported by passengers near you.</span>
          </span>
          <ArrowRight className="h-5 w-5 text-fg-3" aria-hidden="true" />
        </Link>

        <SafetyNoticeList />

        <SafetyTips />

        <section className="card flex flex-col items-start gap-3" aria-labelledby="report-concern-title">
          <h2 id="report-concern-title" className="flex items-center gap-2 text-lg font-semibold text-fg">
            <Flag className="h-5 w-5 text-brand-300" aria-hidden="true" /> Report a concern
          </h2>
          <p className="flex items-start gap-2 text-fg-2">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-verified-300" aria-hidden="true" />
            Reports are private and reviewed by our team before anything is published. We never publish unconfirmed
            reports as facts.
          </p>
          <Link to="/report" className="btn-secondary">
            Report a problem <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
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
        <EmergencyContacts />
      </section>

      <Link to="/safety" className="btn-secondary">
        Safety tips <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </article>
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
