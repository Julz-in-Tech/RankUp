/**
 * Help & FAQ for people new to getting around Johannesburg without a car.
 * General guidance only: no routes, fares, lanes or timetables are claimed here
 * (AGENTS.md hard rules). Those come from the API once they're verified.
 */
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "../../components/ui/States";

const FAQS: { question: string; answer: string }[] = [
  {
    question: "How do minibus taxi ranks operate?",
    answer:
      "Minibus taxis usually leave the rank once they are full. Some larger ranks have marshals who can show you the right lane for where you're going.",
  },
  {
    question: "Is there a fixed timetable for taxis?",
    answer:
      "No. Taxis generally work on a 'fill and go' basis. In peak hours (about 6–9 AM and 4–7 PM) they fill up quickly and leave often. Outside those times you may wait longer.",
  },
  {
    question: "How do I know which taxi to take?",
    answer:
      'Look for signs at the rank or listen for marshals calling out destinations. You can also ask any marshal or driver which lane goes to your destination, for example: "Which lane for Soweto?" Always confirm the destination with the driver before you get in.',
  },
  {
    question: "Do I need a travel card for taxis?",
    answer: "Most minibus taxis in South Africa only take cash. Keep small change ready before you get in.",
  },
];

export function HelpPage() {
  return (
    <>
      <PageHeader title="Help & FAQ" intro="New to getting around without a car? Start here." />
      <div className="max-w-3xl space-y-3">
        {FAQS.map(({ question, answer }) => (
          <details key={question} className="card group p-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
              {question}
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-5 pb-5 text-slate-200">{answer}</p>
          </details>
        ))}
        <p className="pt-2 text-sm text-slate-300">
          Staying safe on the way? Read our{" "}
          <Link to="/safety#tips" className="link">
            safety tips
          </Link>
          .
        </p>
      </div>
    </>
  );
}
