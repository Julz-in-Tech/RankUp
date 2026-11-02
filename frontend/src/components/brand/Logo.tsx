/**
 * RankUp logo: a map pin (finding your place) holding two rank chevrons that
 * point up (rank + up). Same artwork as public/logo.svg and public/favicon.svg.
 */

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#1E3A8A" />
      <path
        d="M32 9c-9.9 0-18 7.8-18 17.5C14 39.6 32 55 32 55s18-15.4 18-28.5C50 16.8 41.9 9 32 9z"
        fill="#fff"
      />
      <path
        d="M23.5 29 32 20.5 40.5 29M23.5 37 32 28.5 40.5 37"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const mark = size === "lg" ? "h-14 w-14" : "h-9 w-9";
  const text = size === "lg" ? "text-4xl" : "text-2xl";
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={mark} />
      <span className={`${text} font-extrabold tracking-tight text-slate-900`}>
        Rank<span className="text-brand-700">Up</span>
      </span>
    </span>
  );
}
