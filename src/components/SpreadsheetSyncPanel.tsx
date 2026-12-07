import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  Link2,
  LogOut,
  RefreshCw,
  Table2,
  Unlink,
  UploadCloud,
} from 'lucide-react';
import { PROJECT_METADATA, RAB_ITEMS } from '../data/rabData.ts';
import {
  createP2spSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetMeta,
  loadReportsFromSpreadsheet,
  syncAllDataToSpreadsheet,
} from '../services/googleSheetsService.ts';
import type { DailyReport, SpreadsheetConfig } from '../types/p2sp.ts';
import type { ProjectSummary } from '../utils/format.ts';
import { getAccessToken } from '../services/googleSheetsAuth.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';

interface SpreadsheetSyncPanelProps {
  googleUser: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  onGoogleLogin: () => Promise<string | null>;
  onGoogleLogout: () => Promise<void>;
  onAuthExpired: () => void;
  spreadsheetConfig: SpreadsheetConfig | null;
  onSaveConfig: (config: SpreadsheetConfig | null) => Promise<SpreadsheetConfig | null>;
  reports: DailyReport[];
  summary: ProjectSummary;
  onImportReports: (reports: DailyReport[]) => Promise<number>;
}

interface PendingConfirmAction {
  type: 'create' | 'sync' | 'load' | 'unlink';
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  isDestructive?: boolean;
  targetSpreadsheetId?: string;
  newTitle?: string;
}

export function SpreadsheetSyncPanel({
  googleUser,
  accessToken,
  isLoggingIn,
  onGoogleLogin,
  onGoogleLogout,
  onAuthExpired,
  spreadsheetConfig,
  onSaveConfig,
  reports,
  summary,
  onImportReports,
}: SpreadsheetSyncPanelProps) {
  const [newSheetTitle, setNewSheetTitle] = useState(
    `P2SP Monitoring — ${PROJECT_METADATA.namaSekolah} (${PROJECT_METADATA.tahun})`
  );
  const [existingUrlInput, setExistingUrlInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const totalActivityRows = reports.reduce((sum, r) => sum + r.kegiatan.length, 0);

  const ensureToken = async (): Promise<string | null> => {
    const existing = accessToken || getAccessToken();
    if (existing) return existing;
    return await onGoogleLogin();
  };

  const requestCreateSpreadsheet = async () => {
    setStatusMessage(null);
    const token = await ensureToken();
    if (!token) return;
    setPendingConfirm({
      type: 'create',
      title: 'Buat & Isi Google Spreadsheet Baru?',
      description: `Aplikasi akan membuat file Google Sheets baru berjudul "${newSheetTitle.trim()}" di akun Google Anda dan langsung menuliskan seluruh data monitoring P2SP saat ini.`,
      details: [
        `Tab Laporan_Harian: ${reports.length} baris laporan harian`,
        `Tab Kegiatan_Harian: ${totalActivityRows} baris kegiatan pelaksanaan`,
        `Tab Rekap_Progres_RAB: 9 paket pekerjaan + ringkasan proyek`,
        `Tab Rincian_Item_RAB: ${RAB_ITEMS.length} item RAB & realisasi volume`,
      ],
      confirmLabel: 'Buat & Simpan Data',
      newTitle: newSheetTitle.trim(),
    });
  };

  const requestSyncToExisting = async (rawInput?: string) => {
    setStatusMessage(null);
    const token = await ensureToken();
    if (!token) return;

    if (rawInput !== undefined) {
      const id = extractSpreadsheetId(rawInput);
      if (!id) {
        setStatusMessage({
          type: 'error',
          text: 'Masukkan URL atau ID Google Spreadsheet yang valid.',
        });
        return;
      }
      setBusyAction('checking');
      try {
        const meta = await fetchSpreadsheetMeta(token, id);
        setPendingConfirm({
          type: 'sync',
          title: `Simpan & Perbarui Spreadsheet "${meta.title}"?`,
          description:
            'Operasi ini akan memperbarui (menimpa) isi pada 4 tab P2SP di Google Sheets tersebut dengan data terbaru dari aplikasi.',
          details: [
            `Target Spreadsheet: ${meta.title}`,
            `Tab Laporan_Harian: ${reports.length} laporan harian`,
            `Tab Kegiatan_Harian: ${totalActivityRows} baris kegiatan`,
            `Tab Rekap_Progres_RAB & Rincian_Item_RAB (${RAB_ITEMS.length} item)`,
          ],
          confirmLabel: 'Ya, Perbarui Spreadsheet',
          targetSpreadsheetId: meta.spreadsheetId,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
          onAuthExpired();
          setStatusMessage({
            type: 'error',
            text: 'Sesi Google berakhir. Silakan masuk kembali dengan Google.',
          });
        } else {
          setStatusMessage({
            type: 'error',
            text: err instanceof Error ? err.message : 'Gagal mengakses spreadsheet tersebut.',
          });
        }
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (!spreadsheetConfig) return;
    setPendingConfirm({
      type: 'sync',
      title: `Perbarui Spreadsheet "${spreadsheetConfig.title}"?`,
      description:
        'Data pada tab P2SP di Google Sheets tertaut akan diperbarui sesuai seluruh laporan harian dan progres RAB terbaru.',
      details: [
        `Target Spreadsheet: ${spreadsheetConfig.title}`,
        `Tab Laporan_Harian: ${reports.length} laporan harian`,
        `Tab Kegiatan_Harian: ${totalActivityRows} baris kegiatan`,
        `Tab Rekap_Progres_RAB & Rincian_Item_RAB (${RAB_ITEMS.length} item)`,
      ],
      confirmLabel: 'Simpan ke Google Sheets',
      targetSpreadsheetId: spreadsheetConfig.spreadsheetId,
    });
  };

  const requestLoadFromSheet = async () => {
    if (!spreadsheetConfig) return;
    setStatusMessage(null);
    const token = await ensureToken();
    if (!token) return;
    setPendingConfirm({
      type: 'load',
      title: `Muat Data dari "${spreadsheetConfig.title}"?`,
      description:
        'Laporan harian dari tab Laporan_Harian di Google Sheets akan dimuat ke server aplikasi dan menggantikan/menggabungkan laporan dengan ID yang sama.',
      details: [
        `Sumber Spreadsheet: ${spreadsheetConfig.title}`,
        'Perubahan akan langsung tersinkron secara real-time ke seluruh tim.',
      ],
      confirmLabel: 'Muat Data Sekarang',
      targetSpreadsheetId: spreadsheetConfig.spreadsheetId,
    });
  };

  const requestUnlink = () => {
    if (!spreadsheetConfig) return;
    setPendingConfirm({
      type: 'unlink',
      title: 'Putuskan Tautan Google Spreadsheet?',
      description: `Tautan ke "${spreadsheetConfig.title}" akan dihapus dari aplikasi. File asli di Google Drive Anda tidak akan dihapus.`,
      details: ['Seluruh anggota tim tidak lagi melihat tautan spreadsheet ini sampai dihubungkan ulang.'],
      confirmLabel: 'Putuskan Tautan',
      isDestructive: true,
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setStatusMessage(null);

    if (action.type === 'unlink') {
      setBusyAction('unlink');
      try {
        await onSaveConfig(null);
        setStatusMessage({
          type: 'success',
          text: 'Tautan Google Spreadsheet berhasil diputuskan.',
        });
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal memutuskan tautan.',
        });
      } finally {
        setBusyAction(null);
      }
      return;
    }

    const token = accessToken || getAccessToken();
    if (!token) {
      setStatusMessage({ type: 'error', text: 'Silakan masuk dengan Google terlebih dahulu.' });
      return;
    }

    setBusyAction(action.type);
    try {
      if (action.type === 'create') {
        const created = await createP2spSpreadsheet(token, action.newTitle);
        await syncAllDataToSpreadsheet(token, created.spreadsheetId, reports, summary);
        await onSaveConfig({
          ...created,
          lastSyncedAt: new Date().toISOString(),
        });
        setStatusMessage({
          type: 'success',
          text: `Spreadsheet "${created.title}" berhasil dibuat dan seluruh data P2SP telah tersimpan.`,
        });
      } else if (action.type === 'sync' && action.targetSpreadsheetId) {
        const meta = await syncAllDataToSpreadsheet(
          token,
          action.targetSpreadsheetId,
          reports,
          summary
        );
        await onSaveConfig({
          spreadsheetId: meta.spreadsheetId,
          title: meta.title,
          spreadsheetUrl: meta.spreadsheetUrl,
          lastSyncedAt: new Date().toISOString(),
        });
        setExistingUrlInput('');
        setStatusMessage({
          type: 'success',
          text: `Data berhasil disinkronkan ke Google Sheets "${meta.title}".`,
        });
      } else if (action.type === 'load' && action.targetSpreadsheetId) {
        const loaded = await loadReportsFromSpreadsheet(token, action.targetSpreadsheetId);
        if (loaded.reports.length === 0) {
          setStatusMessage({
            type: 'error',
            text: 'Tidak ada baris laporan harian yang ditemukan di spreadsheet tersebut.',
          });
        } else {
          const count = await onImportReports(loaded.reports);
          setStatusMessage({
            type: 'success',
            text: `${count} laporan harian berhasil dimuat dari Google Sheets "${loaded.meta.title}".`,
          });
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        onAuthExpired();
        setStatusMessage({
          type: 'error',
          text: 'Sesi Google Anda telah kedaluwarsa. Silakan klik "Sign in with Google" kembali.',
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyinkronkan ke Google Sheets.',
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Integrasi Google Sheets
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Simpan dan sinkronkan seluruh data laporan harian P2SP-2, kegiatan pelaksanaan, dan rekap progres RAB ke Google Spreadsheet tim
          </p>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 text-xs font-medium rounded-xl border flex items-start gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Step 1: Google Account Connection */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            01. Koneksi Akun Google
          </h2>
          {accessToken && googleUser ? (
            <p className="text-xs text-slate-600 mt-1">
              Terhubung sebagai <span className="font-semibold text-slate-900">{googleUser.displayName || googleUser.email}</span>
              {googleUser.email ? ` · ${googleUser.email}` : ''}
            </p>
          ) : (
            <p className="text-xs text-slate-600 mt-1">
              Masuk dengan akun Google untuk membuat atau menyimpan data proyek ke Google Sheets
            </p>
          )}
        </div>

        <div className="shrink-0">
          {accessToken && googleUser ? (
            <button
              type="button"
              onClick={onGoogleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun Google</span>
            </button>
          ) : (
            <GoogleSignInButton onClick={onGoogleLogin} loading={isLoggingIn} />
          )}
        </div>
      </section>

      {/* Step 2: Active Linked Spreadsheet Status */}
      {spreadsheetConfig && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                <Table2 className="w-4 h-4" />
                <span>Spreadsheet Tertaut Aktif</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 mt-1 truncate">
                {spreadsheetConfig.title}
              </h2>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono">ID: {spreadsheetConfig.spreadsheetId}</span>
                {spreadsheetConfig.lastSyncedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Terakhir sinkron:{' '}
                      {new Date(spreadsheetConfig.lastSyncedAt).toLocaleString('id-ID')}
                    </span>
                  </>
                )}
                {spreadsheetConfig.lastSyncedBy && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Oleh {spreadsheetConfig.lastSyncedBy}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={spreadsheetConfig.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka di Google Sheets</span>
              </a>

              <button
                type="button"
                disabled={busyAction !== null || isLoggingIn}
                onClick={requestLoadFromSheet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'load' ? 'animate-spin' : ''}`} />
                <span>Muat dari Sheets</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null || isLoggingIn}
                onClick={() => requestSyncToExisting()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50 whitespace-nowrap"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'sync' ? 'Menyimpan...' : 'Simpan Semua ke Sheets'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={requestUnlink}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Putuskan</span>
              </button>
            </div>
          </div>

          {!accessToken && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              Masuk dengan akun Google di atas untuk memperbarui atau memuat ulang data dari spreadsheet ini.
            </div>
          )}
        </section>
      )}

      {/* Step 3: Create New or Link Existing Spreadsheet */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Option A: Create New Spreadsheet */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <FilePlus2 className="w-4 h-4 text-sky-700" />
              <span>02. Buat Spreadsheet Baru Otomatis</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Membuat file Google Sheets baru berisi 4 tab terstruktur (Laporan Harian, Kegiatan Harian, Rekap Progres RAB, dan Rincian Item RAB)
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Judul Spreadsheet Baru
            </label>
            <input
              type="text"
              value={newSheetTitle}
              onChange={(e) => setNewSheetTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <button
            type="button"
            disabled={busyAction !== null || isLoggingIn || !newSheetTitle.trim()}
            onClick={requestCreateSpreadsheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'create'
                ? 'Membuat Spreadsheet...'
                : isLoggingIn
                ? 'Menghubungkan Akun Google...'
                : 'Buat & Simpan ke Spreadsheet Baru'}
            </span>
          </button>
          {!accessToken && (
            <p className="text-[11px] text-slate-500">
              Jika belum masuk Google, klik tombol di atas akan membuka jendela login Google terlebih dahulu.
            </p>
          )}
        </div>

        {/* Option B: Connect Existing Spreadsheet */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-sky-700" />
              <span>03. Hubungkan Spreadsheet yang Sudah Ada</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Tempelkan URL atau ID Google Spreadsheet milik sekolah/tim P2SP yang ingin dijadikan tujuan penyimpanan
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              URL atau ID Google Spreadsheet
            </label>
            <input
              type="text"
              value={existingUrlInput}
              onChange={(e) => setExistingUrlInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <button
            type="button"
            disabled={busyAction !== null || isLoggingIn || !existingUrlInput.trim()}
            onClick={() => requestSyncToExisting(existingUrlInput)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>
              {busyAction === 'checking'
                ? 'Memeriksa Spreadsheet...'
                : 'Hubungkan & Simpan Data'}
            </span>
          </button>
        </div>
      </section>

      {/* Structure Overview */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="font-display text-sm font-semibold text-slate-900">
          Struktur Tab Google Sheets yang Dihasilkan
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3 border border-slate-200 rounded-lg">
            <div className="font-mono font-semibold text-slate-900">Laporan_Harian</div>
            <div className="text-slate-600 mt-1">
              Data harian lengkap: tanggal, tenaga kerja, alat, material onsite, kondisi cuaca 5 jam, dan pejabat P2SP.
            </div>
          </div>
          <div className="p-3 border border-slate-200 rounded-lg">
            <div className="font-mono font-semibold text-slate-900">Kegiatan_Harian</div>
            <div className="text-slate-600 mt-1">
              Rincian setiap item pekerjaan harian, volume terlaksana, satuan, serta catatan kendala & solusi lapangan.
            </div>
          </div>
          <div className="p-3 border border-slate-200 rounded-lg">
            <div className="font-mono font-semibold text-slate-900">Rekap_Progres_RAB</div>
            <div className="text-slate-600 mt-1">
              Ringkasan bobot, persentase progres fisik, dan nilai realisasi anggaran untuk seluruh 9 paket bangunan.
            </div>
          </div>
          <div className="p-3 border border-slate-200 rounded-lg">
            <div className="font-mono font-semibold text-slate-900">Rincian_Item_RAB</div>
            <div className="text-slate-600 mt-1">
              Seluruh {RAB_ITEMS.length} sub-item RAB beserta perbandingan target volume, akumulasi terlaksana, dan sisa.
            </div>
          </div>
        </div>
      </section>

      {/* Explicit User Confirmation Modal (Mandatory before mutating Google Sheets) */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {pendingConfirm.title}
              </h3>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700">
              <p className="leading-relaxed">{pendingConfirm.description}</p>
              <ul className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3 font-mono text-[11px] text-slate-700">
                {pendingConfirm.details.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg ${
                  pendingConfirm.isDestructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-sky-700 hover:bg-sky-800'
                }`}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
