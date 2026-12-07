/**
 * Services: everything RankUp offers, as one grid of tiles (owner's request, 2026-12-07).
 * The phone's bottom bar keeps only Home, Services, Alerts and Account; every other page
 * is one tap away from here.
 */
import { Link } from "react-router-dom";

import { useSession } from "../../api/auth";
import { ADMIN_ITEM, SERVICE_ITEMS } from "../../app/navigation";
import { PageHeader } from "../../components/ui/States";

export function ServicesPage() {
  const session = useSession();
  const role = session.data?.role;
  const items = role === "moderator" || role === "admin" ? [...SERVICE_ITEMS, ADMIN_ITEM] : SERVICE_ITEMS;

  return (
    <>
      <PageHeader title="Services" />
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {items.map(({ to, short, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-ink-950 px-2 py-4 text-center transition hover:border-brand-100 hover:bg-ink-800"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-800 text-fg">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium leading-tight text-fg">{short}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
