import { useMemo, useState } from 'react';
import { ClipboardPlus, Search } from 'lucide-react';
import { RAB_ITEMS, RAB_SCOPES } from '../data/rabData.ts';
import { formatNumber, formatRupiah, type ProjectSummary } from '../utils/format.ts';

interface RabExplorerProps {
  summary: ProjectSummary;
  initialScopeId?: string;
  onLogItemProgress: (scopeId: string, rabItemId: string) => void;
}

export function RabExplorer({
  summary,
  initialScopeId = 'all',
  onLogItemProgress,
}: RabExplorerProps) {
  const [selectedScope, setSelectedScope] = useState<string>(initialScopeId);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'done' | 'ongoing' | 'pending'>('all');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RAB_ITEMS.filter((item) => {
      if (selectedScope !== 'all' && item.scopeId !== selectedScope) return false;
      const prog = summary.itemProgressMap[item.id];
      const pct = prog?.progressPct ?? 0;

      if (statusFilter === 'done' && pct < 99.9) return false;
      if (statusFilter === 'ongoing' && (pct <= 0 || pct >= 99.9)) return false;
      if (statusFilter === 'pending' && pct > 0) return false;

      if (!q) return true;
      return (
        item.uraian.toLowerCase().includes(q) ||
        item.division.toLowerCase().includes(q) ||
        item.analisa.toLowerCase().includes(q)
      );
    });
  }, [selectedScope, searchQuery, statusFilter, summary.itemProgressMap]);

  const activeScopeSummary = summary.scopeProgress.find((s) => s.scope.id === selectedScope);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Rincian RAB & Bobot Pekerjaan
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Seluruh item pekerjaan dari Rencana Anggaran Biaya Revitalisasi 2026 beserta realisasi volume harian
          </p>
        </div>
        <div className="text-left md:text-right shrink-0">
          <div className="text-xs text-slate-500">
            {activeScopeSummary ? activeScopeSummary.scope.name : 'Total Fisik & Perabot'}
          </div>
          <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
            {activeScopeSummary
              ? formatRupiah(activeScopeSummary.totalBudget)
              : formatRupiah(summary.totalConstructionBudget)}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari uraian pekerjaan, analisa, atau divisi..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          {/* Status Filter Segmented Buttons */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'ongoing', label: 'Berjalan' },
                { id: 'done', label: 'Selesai' },
                { id: 'pending', label: 'Belum Mulai' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scope Selector Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedScope('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              selectedScope === 'all'
                ? 'bg-sky-700 text-white border-sky-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua Paket ({RAB_ITEMS.length})
          </button>
          {RAB_SCOPES.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedScope(sc.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                selectedScope === sc.id
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {sc.name}
            </button>
          ))}
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>Menampilkan {filteredItems.length} item pekerjaan RAB</span>
          <span className="font-mono tabular-nums">
            Total Progres Proyek: {formatNumber(summary.overallProgressPct, 2)}%
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada item pekerjaan RAB yang sesuai dengan filter pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Paket / Divisi</th>
                  <th className="py-3 px-4">Uraian Pekerjaan</th>
                  <th className="py-3 px-4 text-right">Target RAB</th>
                  <th className="py-3 px-4 text-right">Terlaksana</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4 w-36">Progres</th>
                  <th className="py-3 px-4 text-right">Jumlah Harga</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredItems.map((item) => {
                  const prog = summary.itemProgressMap[item.id];
                  const scope = RAB_SCOPES.find((s) => s.id === item.scopeId);
                  const pct = prog?.progressPct ?? 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-800 whitespace-nowrap">
                          {scope?.name}
                        </div>
                        <div className="text-[11px] text-slate-500">{item.division}</div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="font-medium text-slate-900">{item.uraian}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          Analisa {item.analisa} · Bobot {formatNumber(prog?.weightPct ?? 0, 2)}%
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap align-top">
                        {formatNumber(item.vol, 2)} {item.sat}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-sky-800 tabular-nums whitespace-nowrap align-top">
                        {formatNumber(prog?.accumulatedVol ?? 0, 2)} {item.sat}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap align-top">
                        {formatNumber(prog?.remainingVol ?? item.vol, 2)} {item.sat}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                pct >= 99.9
                                  ? 'bg-emerald-600'
                                  : pct > 0
                                  ? 'bg-sky-700'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className="font-mono font-semibold text-slate-800 tabular-nums w-11 text-right">
                            {formatNumber(pct, 0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap align-top">
                        {formatRupiah(item.jumlahHarga)}
                      </td>
                      <td className="py-3 px-4 text-right align-top">
                        <button
                          type="button"
                          onClick={() => onLogItemProgress(item.scopeId, item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-sky-800 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 whitespace-nowrap"
                        >
                          <ClipboardPlus className="w-3 h-3" />
                          <span>Catat</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
