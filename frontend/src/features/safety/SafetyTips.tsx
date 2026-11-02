/**
 * General passenger safety tips. Plain advice that applies anywhere; specific
 * notices (an unsafe stop, a strike) come from moderated safety notices instead.
 */
import { Car, Footprints, Moon, ShieldAlert, Wallet } from "lucide-react";
import type { ComponentType } from "react";

const GROUPS: { title: string; Icon: ComponentType<{ className?: string }>; tips: string[] }[] = [
  {
    title: "Before you leave",
    Icon: Wallet,
    tips: [
      "Tell someone you trust where you're going and when you expect to arrive.",
      "Charge your phone and keep some airtime or data for calls.",
      "Keep your fare in small change, separate from your wallet and phone.",
    ],
  },
  {
    title: "At the rank or stop",
    Icon: Footprints,
    tips: [
      "Wait at a proper rank or stop, where other people are waiting too.",
      "Ask a marshal or the driver for directions rather than strangers who approach you.",
      "Confirm the destination with the driver before you get in.",
    ],
  },
  {
    title: "On the way",
    Icon: Car,
    tips: [
      "Keep your phone and bag on your lap and out of sight.",
      "Tell the driver where you want to get off a little before your stop.",
      "For e-hailing, check that the car, number plate and driver match the app before you get in.",
    ],
  },
  {
    title: "Early morning and at night",
    Icon: Moon,
    tips: [
      "Avoid waiting alone at dark or empty stops. Busier, well-lit places are safer.",
      "If you can, travel with someone else.",
    ],
  },
  {
    title: "If something feels wrong",
    Icon: ShieldAlert,
    tips: [
      "Trust your instincts. Get off at a busy, well-lit place if you feel unsafe.",
      "If you are in danger, contact the police or emergency services straight away.",
    ],
  },
];

export function SafetyTips() {
  return (
    <section id="tips" className="card space-y-4" aria-labelledby="tips-title">
      <h2 id="tips-title" className="text-lg font-semibold text-white">
        Safety tips
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        {GROUPS.map(({ title, Icon, tips }) => (
          <div key={title} className="space-y-2">
            <h3 className="flex items-center gap-2 font-semibold text-slate-100">
              <Icon className="h-4 w-4 text-brand-300" aria-hidden="true" /> {title}
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-slate-200 marker:text-slate-500">
              {tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
