import { Menu, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { Logo } from "../components/brand/Logo";
import { BOTTOM_NAV, NAV_ITEMS } from "./navigation";

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-brand-400/15 text-brand-300" : "text-slate-300 hover:bg-white/10 hover:text-white"}`;

export function AppShell() {
  const location = useLocation();
  // The "More" sheet remembers which page it was opened on, so it closes by
  // itself as soon as the user navigates somewhere else.
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null);
  const moreOpen = moreOpenOn === location.pathname;
  const setMoreOpen = (open: boolean) => setMoreOpenOn(open ? location.pathname : null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const bottomItems = NAV_ITEMS.filter((item) => BOTTOM_NAV.includes(item.to));
  const moreItems = NAV_ITEMS.filter((item) => !BOTTOM_NAV.includes(item.to));

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-lg focus:bg-ink-800 focus:px-4 focus:text-white focus:py-2 focus:shadow">
        Skip to content
      </a>

      <header className="sticky top-0 z-[1100] border-b border-white/10 bg-ink-950/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Link to="/" aria-label="RankUp home" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden flex-1 items-center gap-1 overflow-x-auto xl:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === "/"} className={desktopLink}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <Link
              to="/safety#emergency"
              className="inline-flex items-center gap-1.5 rounded-full bg-danger-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-300"
            >
              <Phone className="h-4 w-4" aria-hidden="true" /> Emergency
            </Link>
            <button
              type="button"
              className="hidden rounded-lg p-2 text-slate-200 hover:bg-white/10 md:inline-flex xl:hidden"
              aria-label="Open menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(!moreOpen)}
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-white/10 py-6 text-center text-sm text-slate-400 md:block">
        RankUp · Information is labelled with its source and when it was last checked. · Map data ©
        OpenStreetMap contributors
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-[1100] border-t border-white/10 bg-ink-950/80 backdrop-blur-2xl pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {bottomItems.map(({ to, short, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? "text-brand-300" : "text-slate-400"}`
                }
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
                {short}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(!moreOpen)}
              className={`flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${moreOpen ? "text-brand-300" : "text-slate-400"}`}
            >
              {moreOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* "More" sheet (mobile) / menu (tablet) */}
      {moreOpen && (
        <div className="fixed inset-0 z-[1050] bg-black/60 backdrop-blur-sm xl:hidden" onClick={() => setMoreOpen(false)}>
          <nav
            aria-label="More"
            className="absolute inset-x-0 bottom-16 glass-solid rounded-t-3xl p-4 md:bottom-auto md:left-auto md:right-4 md:top-20 md:w-72 md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ul className="space-y-1">
              {(window.matchMedia?.("(min-width: 768px)").matches ? NAV_ITEMS : moreItems).map(({ to, label, Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === "/"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-3 font-medium ${isActive ? "bg-brand-400/15 text-brand-300" : "text-slate-200 hover:bg-white/5"}`
                    }
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
