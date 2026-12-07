import {
  ArrowRight,
  Calendar,
  CloudRain,
  ExternalLink,
  Eye,
  FileEdit,
  Sun,
  Table2,
  Users,
} from 'lucide-react';
import { PROJECT_METADATA } from '../data/rabData.ts';
import type { ActivityLogEntry, DailyReport, SpreadsheetConfig } from '../types/p2sp.ts';
import {
  formatDateIndo,
  formatNumber,
  formatRupiah,
  type ProjectSummary,
} from '../utils/format.ts';
import { SitePlanDiagram } from './SitePlanDiagram.tsx';

interface DashboardOverviewProps {
  summary: ProjectSummary;
  reports: DailyReport[];
  logs: ActivityLogEntry[];
  spreadsheetConfig: SpreadsheetConfig | null;
  loading: boolean;
  onCreateReport: () => void;
  onEditReport: (reportId: string) => void;
  onPreviewP2sp: (reportId: string) => void;
  onOpenRabScope: (scopeId: string) => void;
  onOpenSheets: () => void;
}

export function DashboardOverview({
  summary,
  reports,
  logs,
  spreadsheetConfig,
  loading,
  onCreateReport,
  onEditReport,
  onPreviewP2sp,
  onOpenRabScope,
  onOpenSheets,
}: DashboardOverviewProps) {
  const sortedDesc = [...reports].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const latestReport = sortedDesc[0] || null;
  const totalWorkersToday = latestReport
    ? latestReport.tenagaKerja.reduce((s, w) => s + (Number(w.count) || 0), 0)
    : 0;
  const totalKendalaCount = reports.reduce(
    (acc, r) => acc + r.kegiatan.filter((k) => k.kendalaSolusi.trim().length > 0).length,
    0
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Project Header Context */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {PROJECT_METADATA.program} · Kab. {PROJECT_METADATA.kabupaten}, {PROJECT_METADATA.provinsi}
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Monitoring Progres Real-Time P2SP
          </h1>
          <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-2">
            <span>Ketua P2SP: {PROJECT_METADATA.pejabat.ketuaP2sp}</span>
            <span aria-hidden="true">·</span>
            <span>Perencana: {PROJECT_METADATA.pejabat.perencana}</span>
            <span aria-hidden="true">·</span>
            <span>Kepala Sekolah: {PROJECT_METADATA.pejabat.kepalaSekolah}</span>
          </div>
        </div>
        <div className="text-left md:text-right shrink-0">
          <div className="text-xs text-slate-500">Total Nilai Bantuan (RAB 23 Juli 2026)</div>
          <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatRupiah(PROJECT_METADATA.totalBantuan)}
          </div>
        </div>
      </section>

      {/* Google Sheets Sync Strip */}
      <section className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Table2 className="w-4 h-4 text-emerald-700 shrink-0" />
          {spreadsheetConfig ? (
            <div className="text-xs text-slate-700 truncate">
              <span className="font-semibold text-slate-900">{spreadsheetConfig.title}</span>
              {spreadsheetConfig.lastSyncedAt && (
                <span className="text-slate-500">
                  {' '}
                  · Terakhir sinkron{' '}
                  {new Date(spreadsheetConfig.lastSyncedAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-600">
              Integrasi Google Sheets siap dihubungkan untuk pencadangan dan berbagi data real-time.
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {spreadsheetConfig && (
            <a
              href={spreadsheetConfig.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Sheets</span>
            </a>
          )}
          <button
            type="button"
            onClick={onOpenSheets}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 whitespace-nowrap"
          >
            <span>{spreadsheetConfig ? 'Kelola Sinkronisasi' : 'Hubungkan Google Sheets'}</span>
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Progres Fisik Kumulatif</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {formatNumber(summary.overallProgressPct, 2)}%
            </span>
            <span className="text-xs font-medium text-emerald-700">
              {summary.overallProgressPct > 0 ? 'Aktif Berjalan' : 'Belum Mulai'}
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-700 transition-all duration-300"
              style={{ width: `${Math.min(100, summary.overallProgressPct)}%` }}
            />
          </div>
          <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
            Bobot RAB Fisik & Perabot ({formatRupiah(summary.totalConstructionBudget)})
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Estimasi Nilai Terlaksana</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(summary.totalRealizedValue)}
          </div>
          <div className="mt-3 text-xs text-slate-600 tabular-nums">
            Sisa target: {formatRupiah(Math.max(0, summary.totalConstructionBudget - summary.totalRealizedValue))}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Dihitung otomatis dari volume harian vs harga satuan RAB
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Laporan Harian P2SP-2</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {reports.length}
            </span>
            <span className="text-xs text-slate-500">Hari tercatat</span>
          </div>
          <div className="mt-3 text-xs text-slate-600 truncate">
            {latestReport
              ? `Terakhir: ${latestReport.hari}, ${formatDateIndo(latestReport.tanggal)}`
              : 'Belum ada laporan harian'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {totalKendalaCount} catatan kendala & solusi lapangan
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Tenaga Kerja Laporan Terakhir</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {totalWorkersToday}
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Personel</span>
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-600 truncate">
            {latestReport
              ? latestReport.tenagaKerja
                  .filter((w) => w.count > 0 && w.role)
                  .map((w) => `${w.role}: ${w.count}`)
                  .join(' · ') || 'Tidak ada rincian tenaga'
              : 'Menunggu input laporan harian'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Minggu ke-{latestReport?.mingguKe ?? 1} · Bulan ke-{latestReport?.bulanKe ?? 1}
          </div>
        </div>
      </section>

      {/* Main Split: Daily Progress Chart + Interactive Site Plan */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Progress Curve Chart */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Kurva Akumulasi Progres Harian
              </h2>
              <p className="text-xs text-slate-500">
                Pertumbuhan bobot fisik kumulatif berdasarkan laporan P2SP-2 harian
              </p>
            </div>
            <div className="text-xs font-mono text-slate-600 tabular-nums">
              Total {summary.dailyCurve.length} hari kerja
            </div>
          </div>

          {summary.dailyCurve.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm text-slate-600">Belum ada data kurva progres harian.</p>
              <button
                type="button"
                onClick={onCreateReport}
                className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800"
              >
                Catat Laporan Hari Pertama
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <ProgressCurveSvg curve={summary.dailyCurve} onSelectReport={onPreviewP2sp} />
            </div>
          )}
        </div>

        {/* Interactive Site Plan */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Denah Tapak & Status Bangunan
              </h2>
              <p className="text-xs text-slate-500">
                Pemetaan progres langsung sesuai paket pekerjaan RAB
              </p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-2 bg-white">
            <SitePlanDiagram scopeProgress={summary.scopeProgress} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span>Biru: Dalam pengerjaan · Hijau: Selesai 100% · Abu: Belum mulai</span>
            <span className="font-mono tabular-nums">NPSN {PROJECT_METADATA.npsn}</span>
          </div>
        </div>
      </section>

      {/* Building Scope Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Progres Per Item Bangunan & Penataan Lingkungan
            </h2>
            <p className="text-xs text-slate-500">
              Klik baris pekerjaan untuk melihat rincian sub-item RAB dan volume tersisa
            </p>
          </div>
          <div className="text-xs font-mono text-slate-600 tabular-nums">
            9 Paket Pekerjaan · Total {formatRupiah(summary.totalConstructionBudget)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Uraian Paket Pekerjaan</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-right">Anggaran RAB</th>
                <th className="py-3 px-4 text-right">Bobot</th>
                <th className="py-3 px-4 w-48">Realisasi Fisik</th>
                <th className="py-3 px-4 text-right">Item Selesai</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {summary.scopeProgress.map((sp) => (
                <tr
                  key={sp.scope.id}
                  onClick={() => onOpenRabScope(sp.scope.id)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {sp.scope.code}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{sp.scope.name}</div>
                    <div className="text-xs text-slate-500">
                      {sp.scope.luas} · {sp.scope.dimensi}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {sp.scope.category}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                    {formatRupiah(sp.totalBudget)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {formatNumber(sp.weightInProjectPct, 1)}%
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            sp.progressPct >= 99.9 ? 'bg-emerald-600' : 'bg-sky-700'
                          }`}
                          style={{ width: `${Math.min(100, sp.progressPct)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums w-12 text-right">
                        {formatNumber(sp.progressPct, 1)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {sp.completedItems}/{sp.itemCount}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <ArrowRight className="w-4 h-4 text-slate-400 inline" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Recent P2SP-2 Reports & Live Team Activity Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Daily Reports */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Riwayat Laporan Harian (P2SP-2)
              </h2>
              <p className="text-xs text-slate-500">
                Klik Cetak P2SP-2 untuk melihat output resmi siap cetak
              </p>
            </div>
            <button
              type="button"
              onClick={onCreateReport}
              className="text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap"
            >
              + Tambah Laporan
            </button>
          </div>

          {sortedDesc.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada laporan harian yang tersimpan.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {sortedDesc.map((rep) => {
                const workerTotal = rep.tenagaKerja.reduce((s, w) => s + (Number(w.count) || 0), 0);
                const hasRain = rep.cuaca.some((c) => c.state === 'Hujan' || c.state === 'Gerimis');
                return (
                  <div
                    key={rep.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>
                          {rep.hari}, {formatDateIndo(rep.tanggal)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>Minggu ke-{rep.mingguKe}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{rep.kegiatan.length} kegiatan</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{workerTotal} tenaga kerja</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {hasRain ? (
                            <CloudRain className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <Sun className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          <span>{hasRain ? 'Ada Gerimis/Hujan' : 'Cerah'}</span>
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Dilaporkan oleh {rep.createdBy} ({rep.createdByRole})
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditReport(rep.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
                      >
                        <FileEdit className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewP2sp(rep.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Output P2SP-2</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Transparent Team Audit Log */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Log Transparansi Tim
            </h2>
            <p className="text-xs text-slate-500">
              Riwayat pembaruan real-time oleh seluruh anggota P2SP
            </p>
          </div>
          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Belum ada aktivitas tercatat.</div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[360px] overflow-y-auto">
              {logs.slice(0, 15).map((log) => {
                const timeStr = new Date(log.timestamp).toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div key={log.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{log.action}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {timeStr}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-0.5">{log.detail}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {log.actorName} · {log.actorRole}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

interface ProgressCurveSvgProps {
  curve: ProjectSummary['dailyCurve'];
  onSelectReport: (reportId: string) => void;
}

function ProgressCurveSvg({ curve, onSelectReport }: ProgressCurveSvgProps) {
  const width = Math.max(520, curve.length * 64 + 80);
  const height = 210;
  const padLeft = 46;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 36;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxY = Math.max(10, Math.ceil(Math.max(...curve.map((c) => c.cumulativePct)) / 5) * 5);

  const points = curve.map((c, idx) => {
    const x =
      curve.length === 1
        ? padLeft + chartW / 2
        : padLeft + (idx / (curve.length - 1)) * chartW;
    const y = padTop + chartH - (c.cumulativePct / maxY) * chartH;
    return { ...c, x, y };
  });

  const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${
          padTop + chartH
        } Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: t * maxY,
    y: padTop + chartH - t * chartH,
  }));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[480px]">
      {/* Horizontal gridlines */}
      {yTicks.map((tick) => (
        <g key={tick.val}>
          <line
            x1={padLeft}
            y1={tick.y}
            x2={width - padRight}
            y2={tick.y}
            stroke="#E2E8F0"
            strokeDasharray="3 3"
          />
          <text
            x={padLeft - 8}
            y={tick.y + 3}
            textAnchor="end"
            fontSize="10"
            fill="#64748B"
            fontFamily="JetBrains Mono, monospace"
          >
            {tick.val.toFixed(0)}%
          </text>
        </g>
      ))}

      {/* Area fill */}
      {areaPath && <path d={areaPath} fill="#E0F2FE" opacity="0.65" />}

      {/* Line */}
      {linePath && <path d={linePath} fill="none" stroke="#0369A1" strokeWidth="2.5" />}

      {/* Points */}
      {points.map((p) => (
        <g
          key={p.reportId}
          onClick={() => onSelectReport(p.reportId)}
          className="cursor-pointer group"
        >
          <circle cx={p.x} cy={p.y} r="5" fill="#FFFFFF" stroke="#0369A1" strokeWidth="2.5" />
          <text
            x={p.x}
            y={p.y - 10}
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="#0F172A"
            fontFamily="JetBrains Mono, monospace"
          >
            {p.cumulativePct.toFixed(2)}%
          </text>
          <text
            x={p.x}
            y={padTop + chartH + 18}
            textAnchor="middle"
            fontSize="10"
            fill="#475569"
            fontFamily="JetBrains Mono, monospace"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
