/**
 * Emergency numbers, loaded from the backend with their source (features/07).
 * Each is a tel: link the user taps themselves: the app never calls anyone on its own.
 */
import { Phone } from "lucide-react";

import { useEmergencyContacts } from "../../api/queries";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { formatDate } from "../../lib/format";

/** Shown if the numbers can't load (e.g. offline). Numbers are not hard-coded here (features/07). */
const OFFLINE_FALLBACK = "If you are in danger, call the police or emergency services straight away.";

export function EmergencyContacts() {
  const contacts = useEmergencyContacts();
  if (contacts.isPending) return <LoadingState label="Loading emergency numbers…" />;
  if (contacts.error) return <ErrorState message={`${contacts.error.message} ${OFFLINE_FALLBACK}`} onRetry={() => void contacts.refetch()} />;

  const sources = [...new Map(contacts.data.map((c) => [c.source.name, c])).values()];
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {contacts.data.map((contact) => (
          <li key={contact.id}>
            <a
              href={`tel:${contact.phone}`}
              className="surface flex items-center gap-3 rounded-card p-3 transition hover:border-danger-400/60"
              aria-label={`Call ${contact.name} on ${contact.phone}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-danger-400/15 text-danger-300">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="flex-1">
                <span className="block font-semibold text-fg">{contact.name}</span>
                {contact.description && <span className="block text-sm text-fg-2">{contact.description}</span>}
              </span>
              <span className="num text-xl font-bold text-fg">{contact.phone}</span>
            </a>
          </li>
        ))}
      </ul>
      {sources.map((c) => (
        <p key={c.source.name} className="text-xs text-fg-3">
          Source:{" "}
          {c.source.url ? (
            <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="link">
              {c.source.name}
            </a>
          ) : (
            c.source.name
          )}{" "}
          · checked {formatDate(c.last_verified_at)}
        </p>
      ))}
    </div>
  );
}
