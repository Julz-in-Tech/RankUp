/**
 * Taxi hand signs taken from published reports (feature 05, "Stop a Taxi").
 *
 * Rules (AGENTS.md, docs/features/05-hand-signal-guide.md):
 * - Every sign names WHERE it is used and at least one SOURCE. A sign without a
 *   source does not go in this list.
 * - The wording follows the source. Nothing is added from memory or guesswork.
 * - These are reported by others and not yet checked at ranks by RankUp, and the
 *   page says so. Verified guides with illustrations replace them later.
 *
 * Checked against the sources on 7 December 2026. Left out because no source could
 * be found: train station, shopping mall, T-junction, Sebenza.
 */

export interface SignalSource {
  title: string;
  publisher: string;
  author: string;
  published: string;
  url: string;
}

export interface HandSignal {
  destination: string;
  /** How to make the sign, in the source's terms. */
  how: string;
  /** Where the source says it is used. */
  where: string;
  note?: string;
  sources: SignalSource[];
}

export const SIGNALS_CHECKED_ON = "7 December 2026";

const MAIL_AND_GUARDIAN: SignalSource = {
  title: "The art of taxi hand signals",
  publisher: "Mail & Guardian",
  author: "Laurice Taitz, on the research of Susan Woolf",
  published: "28 June 2013",
  url: "https://mg.co.za/article/2013-06-28-the-art-of-taxi-hand-signals/",
};

const RANDBURG_SUN: SignalSource = {
  title: "Here is how to catch taxis in Cosmo City",
  publisher: "Randburg Sun",
  author: "Simon Majadibodu",
  published: "3 April 2023",
  url: "https://www.citizen.co.za/randburg-sun/news-headlines/2023/04/03/here-is-how-to-catch-taxis-in-cosmo-city/",
};

export const HAND_SIGNALS: HandSignal[] = [
  {
    destination: "Town (the CBD)",
    how: "Point one index finger straight up.",
    where: "Johannesburg, including Cosmo City",
    sources: [MAIL_AND_GUARDIAN, RANDBURG_SUN],
  },
  {
    destination: "A local trip, around the township",
    how: "Point one index finger down.",
    where: "Cosmo City",
    note: "In Cosmo City the same sign is also used for Randburg.",
    sources: [RANDBURG_SUN],
  },
  {
    destination: "Orange Farm",
    how: "Turn your hand palm up, with your fingers curled as if holding an invisible fruit.",
    where: "Johannesburg",
    sources: [MAIL_AND_GUARDIAN],
  },
  {
    destination: "Diepsloot",
    how: "Wave your hand up and down.",
    where: "Cosmo City",
    sources: [RANDBURG_SUN],
  },
];
