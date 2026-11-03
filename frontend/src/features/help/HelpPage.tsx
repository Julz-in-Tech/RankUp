/**
 * Help & FAQ for people new to getting around Johannesburg without a car.
 * General guidance only: no routes, fares, lanes or timetables are claimed here
 * (AGENTS.md hard rules). Those come from the API once they're verified.
 */
import { Minus, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { EmptyState, PageHeader } from "../../components/ui/States";

type Category = "travel" | "ranks" | "payment" | "safety";

const CATEGORIES: { value: Category | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "travel", label: "Travel" },
  { value: "ranks", label: "Ranks" },
  { value: "payment", label: "Payment" },
  { value: "safety", label: "Safety" },
];

const FAQS: { question: string; answer: string; category: Category }[] = [
  {
    category: "ranks",
    question: "How do taxi ranks work?",
    answer:
      "Minibus taxis usually leave the rank once they are full. Some larger ranks have marshals who can show you the right lane for where you're going.",
  },
  {
    category: "travel",
    question: "Are there timetables?",
    answer:
      "No. Taxis generally work on a 'fill and go' basis. In peak hours (about 6–9 AM and 4–7 PM) they fill up quickly and leave often. Outside those times you may wait longer.",
  },
  {
    category: "travel",
    question: "Which taxi should I take?",
    answer:
      'Look for signs at the rank or listen for marshals calling out destinations. You can also ask any marshal or driver which lane goes to your destination, for example: "Which lane for Soweto?" Always confirm the destination with the driver before you get in.',
  },
  {
    category: "payment",
    question: "Can I pay with cash?",
    answer: "Yes. Most minibus taxis in South Africa only take cash, so keep small change ready before you get in.",
  },
  {
    category: "safety",
    question: "What should I do if I feel unsafe?",
    answer:
      "Trust your instincts. Get off at a busy, well-lit place, and if you are in danger contact the police or emergency services straight away. Our safety tips have more advice.",
  },
];

export function HelpPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const words = query.trim().toLowerCase();
  const shown = FAQS.filter(
    (faq) =>
      (category === "all" || faq.category === category) &&
      (!words || `${faq.question} ${faq.answer}`.toLowerCase().includes(words)),
  );

  return (
    <>
      <PageHeader title="How can we help?" intro="New to getting around without a car? Start here." />
      <div className="max-w-3xl space-y-4">
        <div className="relative">
          <label htmlFor="faq-search" className="sr-only">
            Search questions
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-fg-3" aria-hidden="true" />
          <input
            id="faq-search"
            type="search"
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions, e.g. cash"
            className="input py-2.5 pl-10 pr-3"
          />
        </div>

        <div role="group" aria-label="Question topics" className="flex flex-wrap gap-2">
          {CATEGORIES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <EmptyState title="No questions match">Try another word, or choose "All".</EmptyState>
        ) : (
          <ul className="space-y-3">
            {shown.map(({ question, answer }) => (
              <li key={question}>
                <details className="surface group rounded-card">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-card px-5 py-4 font-semibold text-fg [&::-webkit-details-marker]:hidden">
                    {question}
                    <Plus className="h-5 w-5 shrink-0 text-brand-300 group-open:hidden" aria-hidden="true" />
                    <Minus className="hidden h-5 w-5 shrink-0 text-brand-300 group-open:block" aria-hidden="true" />
                  </summary>
                  <p className="px-5 pb-5 text-fg-2">{answer}</p>
                </details>
              </li>
            ))}
          </ul>
        )}

        <p className="pt-2 text-sm text-fg-2">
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
