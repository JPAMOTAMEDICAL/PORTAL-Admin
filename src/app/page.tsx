import Link from "next/link";

const stats = [
  { label: "Portal status", value: "Ready", detail: "Admin workspace online in Trae and browsers." },
  { label: "Default port", value: "3000", detail: "Auto-falls forward when the preferred port is in use." },
  { label: "Host binding", value: "0.0.0.0", detail: "Accessible from Trae preview and external browsers." },
];

const modules = [
  "Operations command center",
  "Facility management",
  "Collections and visits",
  "Billing, invoices, and payments",
  "AI intelligence and reporting",
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-10">
      <header className="rounded-3xl border border-white/10 bg-white/10 p-8 shadow-2xl shadow-emerald-950/20 backdrop-blur-xl">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-sm text-emerald-200">
              JP Amota Medical Waste Operations Management System
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Admin dashboard shell is live and ready for verification.
            </h1>
            <p className="max-w-2xl text-base text-slate-200 sm:text-lg">
              This build provides a working Next.js admin portal entry point with network-safe startup,
              basic navigation, and runtime health validation.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="rounded-full bg-emerald-500 px-5 py-3 font-medium text-slate-950 transition hover:bg-emerald-400" href="/admin/dashboard">
              Open dashboard
            </Link>
            <Link className="rounded-full border border-white/15 px-5 py-3 font-medium text-white transition hover:bg-white/10" href="/login">
              Open login
            </Link>
          </div>
        </div>
      </header>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <article key={stat.label} className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur">
            <p className="text-sm text-slate-400">{stat.label}</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{stat.value}</h2>
            <p className="mt-2 text-sm text-slate-300">{stat.detail}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <article className="rounded-3xl border border-white/10 bg-white/8 p-6 backdrop-blur-xl">
          <h2 className="text-xl font-semibold text-white">Core admin modules staged</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {modules.map((module) => (
              <div key={module} className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 text-sm text-slate-200">
                {module}
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 backdrop-blur-xl">
          <h2 className="text-xl font-semibold text-white">Verification targets</h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-200">
            <li>Loads in the Trae IDE preview channel.</li>
            <li>Loads in an external browser using localhost URLs.</li>
            <li>Runs without runtime exceptions during startup and navigation.</li>
            <li>Exposes a simple health endpoint for smoke validation.</li>
          </ul>
        </article>
      </section>
    </main>
  );
}
