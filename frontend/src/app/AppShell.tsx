import { Menu, PanelLeftClose, PanelLeftOpen, Phone, WifiOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { Logo } from "../components/brand/Logo";
import { AssistantChat } from "../features/assistant/AssistantChat";
import { useIsOffline } from "../pwa";
import { useSession } from "../api/auth";
import { FirstLoginTour } from "../features/account/FirstLoginTour";
import { ACCOUNT_PATH, ADMIN_ITEM, BOTTOM_NAV, HOME_BOTTOM_NAV, NAV_GROUPS, NAV_ITEMS, type NavItem } from "./navigation";

const byPath = new Map(NAV_ITEMS.map((item) => [item.to, item]));

// Remembered on this device only (a display preference, nothing personal).
const SIDEBAR_KEY = "rankup.sidebarOpen";

/** Whether the desktop sidebar is shown. Storage can be blocked, so every access is guarded. */
function useSidebarOpen(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) !== "false";
    } catch {
      return true;
    }
  });
  const update = (value: boolean) => {
    setOpen(value);
    try {
      localStorage.setItem(SIDEBAR_KEY, String(value));
    } catch {
      // Not saved; the choice still applies until the page is reloaded.
    }
  };
  return [open, update];
}

/** One link in the desktop sidebar: icon + label, with a glass highlight when active. */
function SidebarLink({ to, label, Icon }: NavItem) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-btn px-3 py-2.5 text-sm font-medium transition ${
          isActive
            ? "bg-gradient-to-r from-brand-500/25 to-brand-500/5 text-white shadow-glass ring-1 ring-inset ring-brand-300/20"
            : "text-fg-2 hover:bg-white/10 hover:text-fg"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`h-5 w-5 shrink-0 transition ${isActive ? "text-brand-300" : "text-fg-3 group-hover:text-fg"}`}
            aria-hidden="true"
          />
          {label}
        </>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const location = useLocation();
  // The "More" sheet remembers which page it was opened on, so it closes by
  // itself as soon as the user navigates somewhere else.
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null);
  const moreOpen = moreOpenOn === location.pathname;
  const setMoreOpen = (open: boolean) => setMoreOpenOn(open ? location.pathname : null);
  const [sidebarOpen, setSidebarOpen] = useSidebarOpen();
  const offline = useIsOffline();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Home is a full-screen map: no page padding, width limit or footer, and the phone
  // bottom bar shows destinations instead of a "Home" tab for the page you're on.
  const isMapHome = location.pathname === "/";
  const bottomPaths = isMapHome ? HOME_BOTTOM_NAV : BOTTOM_NAV;
  const bottomItems = bottomPaths.map((path) => byPath.get(path)!);
  const moreItems = NAV_ITEMS.filter((item) => !bottomPaths.includes(item.to));
  const account = byPath.get(ACCOUNT_PATH)!;
  // Staff see the moderation dashboard in the menu (the server checks their rights again).
  const session = useSession();
  const isStaff = Boolean(session.data && session.data.role !== "user");

  return (
    <div className={`flex min-h-screen flex-col transition-[padding] duration-300 ${sidebarOpen ? "lg:pl-64" : ""}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-btn focus:bg-white/5 focus:px-4 focus:text-fg focus:py-2 focus:shadow">
        Skip to content
      </a>

      {/* Desktop sidebar (large screens). Phones use the bottom bar, tablets the menu.
          When hidden it isn't rendered at all, so keyboard users can't tab into it. */}
      {sidebarOpen && (
        <aside className="fixed inset-y-0 left-0 z-[1100] hidden w-64 flex-col border-r border-line bg-ink-950/60 backdrop-blur-2xl lg:flex">
          <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-3">
            <Link to="/" aria-label="RankUp home">
              <Logo />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Hide sidebar"
              title="Hide sidebar"
              className="rounded-btn p-2 text-fg-3 transition hover:bg-white/10 hover:text-fg"
            >
              <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Main" className="flex flex-1 flex-col overflow-y-auto px-3 pb-4 pt-2 [scrollbar-color:#263a55_transparent] [scrollbar-width:thin]">
            <div className="space-y-6">
              {NAV_GROUPS.map(({ title, paths }) => (
                <div key={title}>
                  <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-3">{title}</p>
                  <ul className="space-y-1">
                    {paths.map((path) => (
                      <li key={path}>
                        <SidebarLink {...byPath.get(path)!} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-auto space-y-1 border-t border-line pt-4">
              {isStaff && <SidebarLink {...ADMIN_ITEM} />}
              <SidebarLink {...account} />
            </div>
          </nav>
        </aside>
      )}

      <header className="sticky top-0 z-[1100] border-b border-line bg-ink-950/70 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          {!sidebarOpen && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Show sidebar"
              title="Show sidebar"
              className="hidden rounded-btn p-2 text-fg-2 transition hover:bg-white/10 hover:text-fg lg:inline-flex"
            >
              <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <Link to="/" aria-label="RankUp home" className={`shrink-0 ${sidebarOpen ? "lg:hidden" : ""}`}>
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/emergency"
              className="inline-flex items-center gap-1.5 rounded-full bg-danger-600 px-3 py-2 text-sm font-semibold text-white hover:bg-danger-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-danger-300"
            >
              <Phone className="h-4 w-4" aria-hidden="true" /> Emergency
            </Link>
            <button
              type="button"
              className={`hidden rounded-btn p-2 text-fg hover:bg-white/10 md:inline-flex ${sidebarOpen ? "lg:hidden" : ""}`}
              aria-label="Open menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen(!moreOpen)}
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {offline && (
        <p role="status" className="mx-auto mt-3 flex w-full max-w-7xl items-center gap-2 px-4 text-sm text-caution-300 lg:px-8">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          You're offline. Pages you've opened still work, but search and maps need a connection.
        </p>
      )}

      <main
        id="main"
        className={isMapHome ? "relative w-full flex-1" : "mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 md:pb-12 lg:px-8"}
      >
        <Outlet />
      </main>

      <AssistantChat />
      <FirstLoginTour />

      <footer className={`hidden border-t border-line py-6 text-center text-sm text-fg-3 ${isMapHome ? "" : "md:block"}`}>
        RankUp · Information is labelled with its source and when it was last checked. · Map data ©
        OpenStreetMap contributors
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-ink-950/80 backdrop-blur-2xl pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {bottomItems.map(({ to, short, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? "text-brand-300" : "text-fg-3"}`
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
              className={`flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${moreOpen ? "text-brand-300" : "text-fg-3"}`}
            >
              {moreOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
              More
            </button>
          </li>
        </ul>
      </nav>

      {/* "More" sheet (mobile) / menu (tablet) */}
      {moreOpen && (
        <div className={`fixed inset-0 z-[1050] bg-black/60 backdrop-blur-sm ${sidebarOpen ? "lg:hidden" : ""}`} onClick={() => setMoreOpen(false)}>
          <nav
            aria-label="More"
            className="absolute inset-x-0 bottom-16 glass-solid rounded-t-card-lg p-4 md:bottom-auto md:left-auto md:right-4 md:top-20 md:w-72 md:rounded-card"
            onClick={(e) => e.stopPropagation()}
          >
            <ul className="space-y-1">
              {[...(window.matchMedia?.("(min-width: 768px)").matches ? NAV_ITEMS : moreItems), ...(isStaff ? [ADMIN_ITEM] : [])].map(({ to, label, Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === "/"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-btn px-3 py-3 font-medium ${isActive ? "bg-brand-400/15 text-brand-300" : "text-fg hover:bg-white/10"}`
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
