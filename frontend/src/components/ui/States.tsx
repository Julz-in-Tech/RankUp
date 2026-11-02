import { AlertCircle, Construction, Loader2, SearchX } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-slate-600">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center">
      <SearchX className="h-8 w-8 text-slate-400" aria-hidden="true" />
      <p className="font-semibold text-slate-900">{title}</p>
      {children && <div className="max-w-md text-sm text-slate-600">{children}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-danger-50 px-6 py-8 text-center">
      <AlertCircle className="h-8 w-8 text-danger-700" aria-hidden="true" />
      <p className="text-danger-700">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary">
          Try again
        </button>
      )}
    </div>
  );
}

/** For features whose backend is not built yet. Says so honestly instead of showing fake data. */
export function ComingSoon({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="card flex flex-col items-start gap-3 border-l-4 border-l-accent-500">
      <div className="flex items-center gap-2">
        <Construction className="h-5 w-5 text-accent-700" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      </div>
      <p className="text-slate-700">
        We're still building this. We only show information that has been checked, so this
        section stays empty until real, verified data is ready.
      </p>
      {children}
    </section>
  );
}

export function PageHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
      {intro && <p className="mt-2 max-w-2xl text-slate-600">{intro}</p>}
    </header>
  );
}
