import { Download, FileEdit, Printer } from 'lucide-react';
import { PROJECT_METADATA } from '../data/rabData.ts';
import type { DailyReport } from '../types/p2sp.ts';
import { formatDateIndo, formatNumber, type ProjectSummary } from '../utils/format.ts';
import { SitePlanDiagram } from './SitePlanDiagram.tsx';

interface P2spReportPreviewProps {
  reports: DailyReport[];
  selectedReportId: string | null;
  onSelectReport: (id: string) => void;
  onEditReport: (id: string) => void;
  summary: ProjectSummary;
}

export function P2spReportPreview({
  reports,
  selectedReportId,
  onSelectReport,
  onEditReport,
  summary,
}: P2spReportPreviewProps) {
  const sortedDesc = [...reports].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const activeReport =
    sortedDesc.find((r) => r.id === selectedReportId) || sortedDesc[0] || null;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    if (!activeReport) return;
    const header = [
      'No',
      'Hari',
      'Tanggal',
      'Kegiatan Pelaksanaan Hari Ini',
      'Volume',
      'Satuan',
      'Kendala / Solusi saat Pelaksanaan',
    ];
    const rows = activeReport.kegiatan.map((k, idx) => [
      String(idx + 1),
      activeReport.hari,
      activeReport.tanggal,
      `"${k.uraian.replace(/"/g, '""')}"`,
      String(k.vol),
      k.sat,
      `"${(k.kendalaSolusi || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `P2SP-2_Laporan_Harian_${activeReport.tanggal}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!activeReport) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <p className="text-sm text-slate-600">
          Belum ada laporan harian yang dapat dicetak dalam format P2SP-2.
        </p>
      </div>
    );
  }

  // Ensure exact 10 rows in top matrix (Tenaga Kerja 1-10, Alat 1-10, Material 1-10, Material 11-14 + Cuaca)
  const tenagaRows = Array.from({ length: 10 }, (_, idx) => {
    return activeReport.tenagaKerja[idx] || { no: idx + 1, role: '', count: 0 };
  });
  const alatRows = Array.from({ length: 10 }, (_, idx) => {
    return activeReport.alatDigunakan[idx] || { no: idx + 1, name: '', checked: false };
  });
  const materialLeftRows = Array.from({ length: 10 }, (_, idx) => {
    return activeReport.materialOnsite[idx] || { no: idx + 1, name: '', checked: false };
  });
  const materialRightRows = Array.from({ length: 4 }, (_, idx) => {
    return activeReport.materialOnsite[10 + idx] || { no: 11 + idx, name: '', checked: false };
  });
  const cuacaRows = Array.from({ length: 5 }, (_, idx) => {
    return (
      activeReport.cuaca[idx] || {
        slot: ['07.00-10.00', '10.00-12.00', '12.00-13.00', '13.00-15.00', '15.00-17.00'][idx],
        state: '',
      }
    );
  });

  // Minimum 8 activity rows matching official P2SP-2 form
  const activityRowCount = Math.max(8, activeReport.kegiatan.length);
  const activityRows = Array.from({ length: activityRowCount }, (_, idx) => {
    return activeReport.kegiatan[idx] || null;
  });

  // 7 photo documentation slots (slot 0 is SITE PLAN, slots 1-7 are photos)
  const photoSlots = Array.from({ length: 7 }, (_, idx) => activeReport.dokumentasi[idx] || null);

  return (
    <div className="space-y-5">
      {/* Control Toolbar (Hidden on Print) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Pilih Tanggal Laporan Harian
            </label>
            <select
              value={activeReport.id}
              onChange={(e) => onSelectReport(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {sortedDesc.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.hari}, {formatDateIndo(r.tanggal)} (Minggu ke-{r.mingguKe} · {r.kegiatan.length}{' '}
                  item)
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs text-slate-500 pt-4 hidden sm:block">
            Format resmi: <span className="font-semibold text-slate-800">P2SP-2 Laporan Harian</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEditReport(activeReport.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <FileEdit className="w-3.5 h-3.5" />
            <span>Ubah Data</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / Simpan PDF (P2SP-2)</span>
          </button>
        </div>
      </div>

      {/* Exact Official P2SP-2 Sheet Container */}
      <div className="print-only-container overflow-x-auto pb-6">
        <div className="p2sp-sheet mx-auto bg-white border border-slate-300 shadow-sm p-5 sm:p-7 w-full max-w-[230mm] min-w-[820px] text-black font-sans">
          {/* Header Banner */}
          <div
            className="border border-black text-center py-2 px-3 mb-2"
            style={{ backgroundColor: '#D9D9D9' }}
          >
            <div className="text-[13px] font-bold tracking-wide leading-tight">LAPORAN HARIAN</div>
            <div className="text-[12px] font-bold tracking-wide leading-tight mt-0.5">
              PROGRAM REVITALISASI SATUAN PENDIDIKAN SEKOLAH DASAR TAHUN {PROJECT_METADATA.tahun}
            </div>
          </div>

          {/* Metadata Identity Table */}
          <table className="w-full border-collapse text-[11px] mb-2">
            <tbody>
              <tr>
                <td className="w-[15%] py-0.5">Nama Sekolah</td>
                <td className="w-[2%] py-0.5">:</td>
                <td className="w-[45%] py-0.5 border-b border-black font-semibold">
                  {PROJECT_METADATA.namaSekolah}
                </td>
                <td className="w-[4%]"></td>
                <td className="w-[12%] py-0.5">Hari</td>
                <td className="w-[2%] py-0.5">:</td>
                <td className="w-[20%] py-0.5 border-b border-black font-semibold">
                  {activeReport.hari}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">NPSN</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black font-mono">
                  {PROJECT_METADATA.npsn}
                </td>
                <td></td>
                <td className="py-0.5">Tanggal</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black font-mono">
                  {formatDateIndo(activeReport.tanggal)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">Kabupaten / Kota</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black">{PROJECT_METADATA.kabupaten}</td>
                <td></td>
                <td className="py-0.5">Minggu ke</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black font-mono">
                  {activeReport.mingguKe}
                </td>
              </tr>
              <tr>
                <td className="py-0.5">Provinsi</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black">{PROJECT_METADATA.provinsi}</td>
                <td></td>
                <td className="py-0.5">Bulan ke</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5 border-b border-black font-mono">
                  {activeReport.bulanKe}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Section 1: Tenaga Kerja, Alat, Material Onsite, Cuaca */}
          <table className="w-full border-collapse text-[9.5px] mb-2 table-fixed">
            <colgroup>
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '12.5%' }} />
              <col style={{ width: '5.5%' }} />
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '14.5%' }} />
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '17.5%' }} />
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '3.5%' }} />
              <col style={{ width: '9.5%' }} />
              <col style={{ width: '6.5%' }} />
              <col style={{ width: '6.5%' }} />
              <col style={{ width: '6.5%' }} />
            </colgroup>
            <thead>
              <tr style={{ backgroundColor: '#D9EAD3' }} className="font-bold text-center">
                <th className="border border-black py-1 px-0.5">No</th>
                <th className="border border-black py-1 px-1">Tenaga Kerja</th>
                <th className="border border-black py-1 px-0.5">Jumlah</th>

                <th className="border border-black py-1 px-0.5">No</th>
                <th className="border border-black py-1 px-1">Alat Digunakan</th>
                <th className="border border-black py-1 px-0.5">√</th>

                <th className="border border-black py-1 px-0.5">No</th>
                <th className="border border-black py-1 px-1">Material onsite</th>
                <th className="border border-black py-1 px-0.5">√</th>

                <th className="border border-black py-1 px-0.5">No</th>
                <th colSpan={3} className="border border-black py-1 px-1">
                  Material onsite
                </th>
                <th className="border border-black py-1 px-0.5">√</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 10 }, (_, idx) => {
                const tk = tenagaRows[idx];
                const al = alatRows[idx];
                const m1 = materialLeftRows[idx];

                return (
                  <tr key={idx} className="h-[22px]">
                    {/* Tenaga Kerja */}
                    <td className="border border-black text-center tabular-nums">{tk.no}</td>
                    <td className="border border-black px-1.5 truncate">{tk.role}</td>
                    <td className="border border-black px-1.5 text-right tabular-nums">
                      {tk.role && tk.count > 0 ? formatNumber(tk.count, 1) : ''}
                    </td>

                    {/* Alat */}
                    <td className="border border-black text-center tabular-nums">{al.no}</td>
                    <td className="border border-black px-1.5 truncate">{al.name}</td>
                    <td className="border border-black text-center font-bold">
                      {al.checked && al.name ? '√' : ''}
                    </td>

                    {/* Material 1-10 */}
                    <td className="border border-black text-center tabular-nums">{m1.no}</td>
                    <td className="border border-black px-1.5 truncate">{m1.name}</td>
                    <td className="border border-black text-center font-bold">
                      {m1.checked && m1.name ? '√' : ''}
                    </td>

                    {/* Material 11-14 OR Cuaca */}
                    {idx < 4 ? (
                      <>
                        <td className="border border-black text-center tabular-nums">
                          {materialRightRows[idx].no}
                        </td>
                        <td colSpan={3} className="border border-black px-1.5 truncate">
                          {materialRightRows[idx].name}
                        </td>
                        <td className="border border-black text-center font-bold">
                          {materialRightRows[idx].checked && materialRightRows[idx].name ? '√' : ''}
                        </td>
                      </>
                    ) : idx === 4 ? (
                      <>
                        <td
                          colSpan={2}
                          style={{ backgroundColor: '#D9EAD3' }}
                          className="border border-black text-center font-bold whitespace-nowrap px-1"
                        >
                          Cuaca
                        </td>
                        <td
                          style={{ backgroundColor: '#D9EAD3' }}
                          className="border border-black text-center font-bold whitespace-nowrap px-0.5"
                        >
                          Cerah
                        </td>
                        <td
                          style={{ backgroundColor: '#D9EAD3' }}
                          className="border border-black text-center font-bold whitespace-nowrap px-0.5"
                        >
                          Gerimis
                        </td>
                        <td
                          style={{ backgroundColor: '#D9EAD3' }}
                          className="border border-black text-center font-bold whitespace-nowrap px-0.5"
                        >
                          Hujan
                        </td>
                      </>
                    ) : (
                      (() => {
                        const cSlot = cuacaRows[idx - 5];
                        return (
                          <>
                            <td
                              colSpan={2}
                              className="border border-black text-center tabular-nums whitespace-nowrap px-1"
                            >
                              {cSlot.slot}
                            </td>
                            <td className="border border-black text-center font-bold">
                              {cSlot.state === 'Cerah' ? '√' : ''}
                            </td>
                            <td className="border border-black text-center font-bold">
                              {cSlot.state === 'Gerimis' ? '√' : ''}
                            </td>
                            <td className="border border-black text-center font-bold">
                              {cSlot.state === 'Hujan' ? '√' : ''}
                            </td>
                          </>
                        );
                      })()
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Section 2: Kegiatan Pelaksanaan Hari ini */}
          <table className="w-full border-collapse text-[10.5px] mb-2 table-fixed">
            <thead>
              <tr style={{ backgroundColor: '#D9EAD3' }} className="font-bold text-center">
                <th className="border border-black py-1 px-1 w-[5%]">No.</th>
                <th className="border border-black py-1 px-2 w-[44%]">
                  Kegiatan Pelaksanaan Hari ini
                </th>
                <th className="border border-black py-1 px-1 w-[8%]">Vol</th>
                <th className="border border-black py-1 px-1 w-[7%]">Sat</th>
                <th className="border border-black py-1 px-2 w-[36%]">
                  Kendala / Solusi saat Pelaksanaan
                </th>
              </tr>
            </thead>
            <tbody>
              {activityRows.map((act, idx) => (
                <tr key={idx} className="h-[22px]">
                  <td className="border border-black text-center font-mono">{idx + 1}</td>
                  <td className="border border-black px-2 py-0.5 truncate">
                    {act ? act.uraian : ''}
                  </td>
                  <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                    {act ? formatNumber(act.vol, 2) : ''}
                  </td>
                  <td className="border border-black px-1 text-center font-mono">
                    {act ? act.sat : ''}
                  </td>
                  <td className="border border-black px-2 py-0.5 truncate">
                    {act ? act.kendalaSolusi : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Section 3: DOKUMENTASI */}
          <div className="page-break-inside-avoid">
            <div
              className="border border-black text-center font-bold text-[11px] py-1"
              style={{ backgroundColor: '#CFE2F3' }}
            >
              DOKUMENTASI
            </div>

            <div className="grid grid-cols-4 border-x border-b border-black">
              {/* Slot 1: SITE PLAN */}
              <div className="border-r border-b border-black flex flex-col">
                <div className="border-b border-black text-center text-[10px] font-semibold py-0.5">
                  SITE PLAN
                </div>
                <div className="h-[115px] flex items-center justify-center p-1 overflow-hidden bg-white">
                  {activeReport.sitePlanUrl ? (
                    <img
                      src={activeReport.sitePlanUrl}
                      alt="Site Plan"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <SitePlanDiagram scopeProgress={summary.scopeProgress} compact />
                  )}
                </div>
              </div>

              {/* Slots 2-4 (Top Row) */}
              {[0, 1, 2].map((photoIdx) => {
                const photo = photoSlots[photoIdx];
                return (
                  <div
                    key={photoIdx}
                    className={`${photoIdx < 2 ? 'border-r' : ''} border-b border-black flex flex-col`}
                  >
                    <div className="border-b border-black text-center text-[9.5px] py-0.5 px-1 truncate min-h-[21px]">
                      {photo ? photo.caption : ''}
                    </div>
                    <div className="h-[115px] flex items-center justify-center p-1 overflow-hidden bg-white">
                      {photo ? (
                        <img
                          src={photo.url}
                          alt={photo.caption}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-slate-300">Foto #{photoIdx + 1}</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Slots 5-8 (Bottom Row) */}
              {[3, 4, 5, 6].map((photoIdx) => {
                const photo = photoSlots[photoIdx];
                return (
                  <div
                    key={photoIdx}
                    className={`${photoIdx < 6 ? 'border-r' : ''} border-black flex flex-col`}
                  >
                    <div className="h-[115px] flex items-center justify-center p-1 overflow-hidden bg-white">
                      {photo ? (
                        <img
                          src={photo.url}
                          alt={photo.caption}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-slate-300">Foto #{photoIdx + 1}</span>
                      )}
                    </div>
                    {photo && (
                      <div className="border-t border-black text-center text-[9px] py-0.5 px-1 truncate">
                        {photo.caption}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Signatures */}
          <div className="grid grid-cols-2 gap-8 mt-5 px-6 text-[11px] page-break-inside-avoid">
            <div className="text-center">
              <div className="font-bold">Tim Teknis (Pengawas)</div>
              <div className="h-14" />
              <div className="font-semibold">
                ( {activeReport.timTeknisNama || '............................................'} )
              </div>
            </div>
            <div className="text-center">
              <div className="font-bold">Kepala Pelaksana</div>
              <div className="h-14" />
              <div className="font-semibold">
                ( {activeReport.kepalaPelaksanaNama || '............................................'} )
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
