import { TopProgressBar } from "@/components/TopProgressBar";

export default function DocumentLoading() {
  return (
    <div className="min-h-screen bg-slate-50">
      <TopProgressBar />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="h-5 w-28 animate-pulse rounded bg-slate-200" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-200" />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-3">
            <div className="h-8 w-16 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-9 flex-1 max-w-sm animate-pulse rounded-lg bg-slate-200" />
          </div>
          <span className="text-xs font-medium text-slate-500">
            Opening document…
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex h-12 items-center gap-2 border-b border-slate-200 bg-slate-50 px-3">
            <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="space-y-4 px-8 py-8 sm:px-12">
            <div className="h-7 w-2/3 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      </main>
    </div>
  );
}
