import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-stone-200/90 bg-white py-6 text-center text-xs text-stone-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <span className="font-display font-semibold text-stone-800">StagePass Box Office</span>
          <span className="font-mono text-[11px] text-stone-400">
            PostgreSQL Transactional Seat Integrity • Verified Reservations
          </span>
        </div>
      </footer>
    </div>
  );
}
