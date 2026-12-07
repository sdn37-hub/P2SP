import { ClipboardPlus, Menu, Printer } from 'lucide-react';
import type { NavView } from './Sidebar.tsx';

interface TopBarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  onOpenMobileMenu: () => void;
}

const VIEW_TITLES: Record<NavView, string> = {
  dashboard: 'Ringkasan Progres',
  input: 'Input Laporan Harian',
  rab: 'Rincian RAB & Bobot',
  p2sp: 'Output Laporan P2SP-2',
  sheets: 'Sinkron Spreadsheet',
};

export function TopBar({ activeView, onSelectView, onOpenMobileMenu }: TopBarProps) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
          aria-label="Buka navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0 truncate">
          <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
            Revitalisasi SD 2026
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="hidden md:inline text-slate-500 truncate">
            SDN 104237 Dalu Sepuluh B
          </span>
          <span className="hidden md:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-900 truncate">{VIEW_TITLES[activeView]}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {activeView !== 'p2sp' && (
          <button
            type="button"
            onClick={() => onSelectView('p2sp')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Format P2SP-2</span>
          </button>
        )}

        {activeView !== 'input' && (
          <button
            type="button"
            onClick={() => onSelectView('input')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardPlus className="w-3.5 h-3.5" />
            <span>Catat Progres Hari Ini</span>
          </button>
        )}
      </div>
    </header>
  );
}
