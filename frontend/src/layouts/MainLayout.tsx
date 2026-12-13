import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col text-slate-900">
      <Navbar />
      <main className="flex-1 animate-fade-up">
        <Outlet />
      </main>
      <footer className="border-t border-white/70 bg-white/70 backdrop-blur-md py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
          <span className="font-display font-bold bg-gradient-to-r from-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
            StagePass
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Interactive Seat Selection • Transactional PostgreSQL Inventory
          </span>
        </div>
      </footer>
    </div>
  );
}
