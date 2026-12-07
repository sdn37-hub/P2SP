import {
  ClipboardPlus,
  FileSpreadsheet,
  HardDrive,
  LayoutDashboard,
  Printer,
  Table2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { PROJECT_METADATA } from '../data/rabData.ts';
import type { ConnectionState } from '../hooks/useRealtimeP2SP.ts';
import type { TeamUser } from '../types/p2sp.ts';

export type NavView = 'dashboard' | 'input' | 'rab' | 'p2sp' | 'sheets';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  currentUser: TeamUser;
  onOpenUserModal: () => void;
  onlineUsers: TeamUser[];
  connectionState: ConnectionState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Ringkasan Progres', icon: LayoutDashboard },
  { id: 'input', label: 'Input Laporan Harian', icon: ClipboardPlus },
  { id: 'rab', label: 'Rincian RAB & Bobot', icon: FileSpreadsheet },
  { id: 'p2sp', label: 'Output Laporan P2SP-2', icon: Printer },
  { id: 'sheets', label: 'Sinkron Spreadsheet', icon: Table2 },
];

export function Sidebar({
  activeView,
  onSelectView,
  currentUser,
  onOpenUserModal,
  onlineUsers,
  connectionState,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[264px]">
      {/* Brand / Project Identity */}
      <div className="px-5 py-5 border-b border-slate-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display font-bold text-[15px] text-slate-900 tracking-tight leading-snug">
            P2SP Monitor
          </div>
          <div className="text-xs text-slate-600 mt-1 leading-snug">
            {PROJECT_METADATA.namaSekolah}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
            NPSN {PROJECT_METADATA.npsn} · TA {PROJECT_METADATA.tahun}
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu Utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap text-left ${
                isActive
                  ? 'bg-sky-50 text-sky-800 border border-sky-200'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-700' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Real-time Team Presence & Active Member Identity */}
      <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700 flex items-center gap-1.5">
            {connectionState === 'connected' ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : connectionState === 'local' ? (
              <HardDrive className="w-3.5 h-3.5 text-sky-700" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span>
              {connectionState === 'connected'
                ? 'Sinkron Real-Time'
                : connectionState === 'local'
                ? 'Penyimpanan Browser'
                : 'Menyambung...'}
            </span>
          </span>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            {onlineUsers.length} aktif
          </span>
        </div>

        {onlineUsers.length > 0 && (
          <div className="space-y-1">
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>Tim sedang memantau:</span>
            </div>
            <div className="text-xs text-slate-600 space-y-0.5 max-h-20 overflow-y-auto">
              {onlineUsers.map((u, idx) => (
                <div key={`${u.name}-${idx}`} className="truncate">
                  <span className="font-medium text-slate-800">{u.name}</span>
                  <span className="text-slate-400"> · </span>
                  <span className="text-slate-500">{u.role}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200">
          <div className="text-[11px] text-slate-500">Identitas Pelapor Aktif</div>
          <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
            {currentUser.name}
          </div>
          <div className="text-[11px] text-slate-500 truncate">{currentUser.role}</div>
          <button
            type="button"
            onClick={onOpenUserModal}
            className="mt-2 w-full py-1.5 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            Ganti Identitas Tim
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block shrink-0 no-print">{sidebarBody}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
