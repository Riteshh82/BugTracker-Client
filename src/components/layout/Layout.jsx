import { useState } from 'react';
import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import ErrorBoundary from '../ErrorBoundary';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from '../CommandPalette';

function ShellLoading() {
  return (
    <div role="status" aria-label="Loading page" aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading page…</span>
      <div aria-hidden="true" className="skeleton h-8 w-52 rounded-lg" />
      <div aria-hidden="true" className="skeleton h-64 rounded-lg" />
    </div>
  );
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="flex h-screen bg-notion-bg text-notion-text overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:bg-notion-surface focus:px-4 focus:py-2 focus:rounded-lg focus:border focus:border-notion-border"
      >
        Skip to content
      </a>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="flex flex-col flex-1 min-w-0">
        <Navbar onMenuToggle={() => setSidebarOpen((o) => !o)} sidebarOpen={sidebarOpen} />
        <main id="main-content" className="flex-1 overflow-y-auto p-3 sm:p-5">
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<ShellLoading />}>
              <div key={location.pathname} className="animate-rise">
                <Outlet />
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
