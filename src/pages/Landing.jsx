import { Link } from 'react-router-dom';

const FEATURES = [
  {
    title: 'Retest-first workflow',
    body: 'Fixed → Ready for Retest → Verified or Reopened, with role-aware transitions so QA sign-off actually means something.',
  },
  {
    title: 'Corporate RBAC',
    body: 'Owner, admin, QA, developer and viewer roles per project — enforced on the server, with a full audit trail.',
  },
  {
    title: 'Evidence-first reports',
    body: 'Severity separate from priority, environment, build version, screenshots, steps to reproduce and watchers on every bug.',
  },
  {
    title: 'Power-user speed',
    body: '⌘K search, saved views, bulk actions, status Kanban and CSV export. Dense, keyboard-friendly, no clutter.',
  },
  {
    title: 'Release readiness',
    body: 'Dashboard with retest queue, overdue and severity charts so go / no-go decisions take seconds, not meetings.',
  },
  {
    title: 'Team collaboration',
    body: 'Mentions, notifications, My Work and Inbox keep reporters, developers and QA in sync in real time.',
  },
];

const WORKFLOW = ['Open', 'In Progress', 'Fixed', 'Ready for Retest', 'Verified'];

function MockBoard() {
  const columns = [
    { name: 'Open', color: '#2563eb', cards: ['Checkout total mismatch', 'Login OTP delay'] },
    { name: 'In Progress', color: '#d97706', cards: ['CSV import duplicates'] },
    { name: 'Ready for Retest', color: '#db2777', cards: ['Avatar upload crop'] },
    { name: 'Verified', color: '#059669', cards: ['Dark mode contrast'] },
  ];
  return (
    <div
      aria-hidden="true"
      className="card shadow-xl p-3 sm:p-4 animate-float-soft text-left"
    >
      <div className="flex items-center justify-between pb-3 border-b border-notion-border">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center text-[11px] font-bold">B</span>
          <span className="text-[13px] font-semibold text-notion-text">Release 2.4 — QA board</span>
        </div>
        <span className="badge border bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 border-emerald-600/25">
          92% verified
        </span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3">
        {columns.map((col) => (
          <div key={col.name} className="rounded-lg bg-notion-hover/60 border border-notion-border p-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-notion-text mb-2">
              <span className="w-2 h-2 rounded-full" style={{ background: col.color }} />
              {col.name}
              <span className="text-notion-muted font-normal">{col.cards.length}</span>
            </p>
            <div className="space-y-2">
              {col.cards.map((card) => (
                <div key={card} className="rounded-md bg-notion-surface border border-notion-border px-2 py-1.5 text-[11px] leading-snug text-notion-text shadow-sm">
                  {card}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 pt-3">
        <span className="badge border bg-red-600/10 text-red-700 dark:text-red-300 border-red-600/25">1 overdue</span>
        <span className="badge border bg-pink-600/10 text-pink-700 dark:text-pink-300 border-pink-600/25">3 in retest</span>
        <span className="badge border bg-notion-hover text-notion-muted border-notion-border">⌘K to search</span>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-notion-bg text-notion-text flex flex-col">
      <header className="sticky top-0 z-40 backdrop-blur bg-notion-bg/85 border-b border-notion-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight" aria-label="BugTrackr home">
            <span aria-hidden="true" className="w-7 h-7 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center text-sm font-bold">B</span>
            BugTrackr
          </Link>
          <nav aria-label="Public" className="flex items-center gap-2">
            <a href="#features" className="btn-ghost btn-sm hidden sm:inline-flex">Features</a>
            <a href="#workflow" className="btn-ghost btn-sm hidden sm:inline-flex">Workflow</a>
            <Link to="/login" className="btn-secondary btn-sm">Log in</Link>
            <Link to="/register" className="btn-primary btn-sm">Get started</Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 bg-dot-grid opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 grid lg:grid-cols-2 gap-10 items-center">
            <div className="animate-rise">
              <p className="badge border bg-blue-600/10 text-blue-700 dark:text-blue-300 border-blue-600/25 mb-4">
                QA defect &amp; release-readiness tracking
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.08]">
                Ship releases your QA team can actually sign off.
              </h1>
              <p className="text-base text-notion-muted leading-relaxed mt-4 max-w-xl">
                BugTrackr keeps every defect, retest and verification in one fast workspace —
                beside GitHub, Jira or Linear, not instead of your whole stack.
              </p>
              <div className="flex flex-wrap gap-3 mt-7">
                <Link to="/register" className="btn-primary btn-lg">Create free workspace</Link>
                <Link to="/login" className="btn-secondary btn-lg">Log in</Link>
              </div>
              <p className="text-xs text-notion-muted mt-4">
                Role-based access · Audit trail · Real-time notifications · CSV export
              </p>
            </div>
            <div className="animate-rise" style={{ animationDelay: '90ms' }}>
              <MockBoard />
            </div>
          </div>
        </section>

        <section id="workflow" className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <h2 className="text-xl font-semibold tracking-tight text-center">A workflow built for verification</h2>
          <p className="text-sm text-notion-muted text-center mt-2 max-w-2xl mx-auto">
            “Fixed” is not “done”. Bugs move through retest and verification before they can close.
          </p>
          <ol className="flex flex-wrap items-center justify-center gap-2 mt-7" aria-label="Bug workflow">
            {WORKFLOW.map((step, i) => (
              <li key={step} className="flex items-center gap-2">
                <span className="card !py-2 !px-3 text-[13px] font-medium">{step}</span>
                {i < WORKFLOW.length - 1 && (
                  <span aria-hidden="true" className="text-notion-muted">→</span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 pb-20">
          <h2 className="text-xl font-semibold tracking-tight text-center">Everything a corporate QA team expects</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-8">
            {FEATURES.map((feature, i) => (
              <article
                key={feature.title}
                className="card card-hover animate-rise"
                style={{ animationDelay: `${Math.min(i, 5) * 50}ms` }}
              >
                <h3 className="text-sm font-semibold text-notion-text">{feature.title}</h3>
                <p className="text-[13px] text-notion-muted leading-relaxed mt-1.5">{feature.body}</p>
              </article>
            ))}
          </div>
          <div className="card mt-10 text-center py-10 px-4">
            <h2 className="text-lg font-semibold tracking-tight">Ready to clear your retest queue?</h2>
            <p className="text-sm text-notion-muted mt-2">Create a project, invite your team, and track your first release today.</p>
            <Link to="/register" className="btn-primary btn-lg mt-5">Get started free</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-notion-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-notion-muted">
          <span>BugTrackr — QA defect &amp; release-readiness tracking</span>
          <span className="flex gap-4">
            <Link to="/login" className="hover:text-notion-text hover:underline">Log in</Link>
            <Link to="/register" className="hover:text-notion-text hover:underline">Register</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
