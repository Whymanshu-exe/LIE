import { Activity } from 'lucide-react';
import useHealth from '../../hooks/useHealth';

export default function DashboardPage() {
  const { loading, status, error } = useHealth();

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-12">
      <header className="mb-12">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
          Learning intelligence
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-emerald-950">
          Beyond Marks
        </h1>
        <p className="mt-3 max-w-xl text-slate-600">
          Understand learning progress, confidence, and concepts that need another look.
        </p>
      </header>

      <section className="max-w-xl rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Activity aria-hidden="true" className="text-emerald-700" />
          <h2 className="text-lg font-semibold text-emerald-950">API connection</h2>
        </div>
        <p className="mt-4 text-sm text-slate-600" role="status">
          {loading && 'Checking the backend…'}
          {!loading && status && `Backend status: ${status}`}
          {!loading && error && `Could not connect to the backend: ${error}`}
        </p>
      </section>
    </main>
  );
}
