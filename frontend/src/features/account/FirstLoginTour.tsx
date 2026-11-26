/**
 * A short tour after someone's first sign-in (roadmap: "Accounts + access rules +
 * first-login tour"): a few pop-ups with Next and a small × to close.
 * Whether it was seen is remembered on this device only (no personal data).
 */
import { ArrowRight, Bookmark, Map, Megaphone, Route, Siren, X } from "lucide-react";
import { useState } from "react";

import { useSession } from "../../api/auth";

const STEPS = [
  { Icon: Map, title: "Your map", text: "The home screen shows where you are and the taxi ranks around you. Tap a rank for walking directions." },
  { Icon: Megaphone, title: "Report what you see", text: "Tap Report to warn others about a strike, police, a closed road or an unsafe spot, like on Waze." },
  { Icon: Route, title: "Find your taxi", text: "Taxi Routes shows which rank has taxis to where you're going. Always confirm with the driver." },
  { Icon: Bookmark, title: "Save your places", text: "Open a rank and tap Save. Your saved places are in My Account." },
  { Icon: Siren, title: "Help in an emergency", text: "The red Emergency button is on every screen, with numbers you can tap to call." },
];

const key = (userId: string) => `rankup.tourDone.${userId}`;

function seen(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) === "1";
  } catch {
    return true; // storage blocked: don't show a tour we can't remember closing
  }
}

export function FirstLoginTour() {
  const session = useSession();
  const user = session.data;
  const [step, setStep] = useState(0);
  const [closedFor, setClosedFor] = useState<string | null>(null);

  if (!user || closedFor === user.id || seen(user.id)) return null;
  const close = () => {
    try {
      localStorage.setItem(key(user.id), "1");
    } catch {
      // Not remembered; it simply closes for now.
    }
    setClosedFor(user.id);
  };
  const { Icon, title, text } = STEPS[step]!;
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-x-3 bottom-[8.5rem] z-[1200] mx-auto max-w-sm md:bottom-8" role="dialog" aria-label="Quick tour" aria-live="polite">
      <section className="glass-solid space-y-3 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-fg">{title}</p>
            <p className="text-sm text-fg-2">{text}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close tour" className="rounded-full p-1 text-fg-3 hover:bg-white/10 hover:text-fg">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className="num text-xs text-fg-3">
            {step + 1} of {STEPS.length}
          </span>
          <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={last ? close : () => setStep(step + 1)}>
            {last ? "Done" : "Next"} {!last && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </section>
    </div>
  );
}
