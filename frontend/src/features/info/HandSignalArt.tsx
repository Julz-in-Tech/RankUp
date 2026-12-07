/**
 * Original, simple drawings of each hand shape (feature 05). They are built from the
 * app's own icon set (lucide, ISC licence) plus motion marks, so no published
 * illustration is copied. Each drawing has a text description for screen readers.
 */
import { Hand, HandHelping, Pointer } from "lucide-react";

export type SignalIllustration = "finger-up" | "finger-down" | "palm-up-fruit" | "hand-wave";

const HAND = "h-16 w-16 text-fg";
const MOTION = "stroke-brand-300";

/** A short curved arrow, drawn in the motion colour. */
function Arrow({ d, head }: { d: string; head: string }) {
  return (
    <>
      <path d={d} className={MOTION} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d={head} className={MOTION} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export function HandSignalArt({ kind, label }: { kind: SignalIllustration; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-card bg-white/5 ring-1 ring-white/10"
    >
      {kind === "finger-up" && (
        <>
          <Pointer className={HAND} strokeWidth={1.6} aria-hidden="true" />
          <svg viewBox="0 0 112 112" className="pointer-events-none absolute inset-0" aria-hidden="true">
            <Arrow d="M45 24 V10" head="M40 15 L45 9 L50 15" />
          </svg>
        </>
      )}
      {kind === "finger-down" && (
        <>
          <Pointer className={`${HAND} rotate-180`} strokeWidth={1.6} aria-hidden="true" />
          <svg viewBox="0 0 112 112" className="pointer-events-none absolute inset-0" aria-hidden="true">
            <Arrow d="M67 88 V102" head="M62 97 L67 103 L72 97" />
          </svg>
        </>
      )}
      {kind === "palm-up-fruit" && (
        <>
          <HandHelping className={`${HAND} translate-y-3`} strokeWidth={1.6} aria-hidden="true" />
          <svg viewBox="0 0 112 112" className="pointer-events-none absolute inset-0" aria-hidden="true">
            {/* the invisible fruit, held in the curled fingers */}
            <circle cx="64" cy="47" r="10" className={MOTION} strokeWidth="2" strokeDasharray="4 3" fill="none" />
            <path d="M64 37 q3 -5 7 -5" className={MOTION} strokeWidth="2" fill="none" strokeLinecap="round" />
          </svg>
        </>
      )}
      {kind === "hand-wave" && (
        <>
          <Hand className={`${HAND} -translate-x-3`} strokeWidth={1.6} aria-hidden="true" />
          <svg viewBox="0 0 112 112" className="pointer-events-none absolute inset-0" aria-hidden="true">
            <Arrow d="M90 50 V30" head="M85 35 L90 29 L95 35" />
            <Arrow d="M90 62 V82" head="M85 77 L90 83 L95 77" />
          </svg>
        </>
      )}
    </div>
  );
}
