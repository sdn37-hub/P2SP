import { useEffect, useState } from 'react';
import { Check, ImagePlus, Plus, Save, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_ALAT_DIGUNAKAN,
  DEFAULT_CUACA,
  DEFAULT_MATERIAL_ONSITE,
  DEFAULT_TENAGA_KERJA,
  PROJECT_METADATA,
  RAB_ITEMS,
  RAB_SCOPES,
} from '../data/rabData.ts';
import type {
  ActivityEntry,
  DailyReport,
  DocumentationPhoto,
  MaterialEntry,
  TeamUser,
  ToolEntry,
  WeatherSlot,
  WeatherState,
  WorkforceEntry,
} from '../types/p2sp.ts';
import { formatNumber, getDayNameIndo, type ProjectSummary } from '../utils/format.ts';

interface DailyReportFormProps {
  existingReport: DailyReport | null;
  prefillItem?: { scopeId: string; rabItemId: string } | null;
  currentUser: TeamUser;
  summary: ProjectSummary;
  onSave: (report: Partial<DailyReport>) => Promise<DailyReport>;
  onDelete: (id: string) => Promise<void>;
  onUploadImage: (dataUrl: string, filename: string) => Promise<string>;
  onSavedSuccess: (reportId: string) => void;
  onCancel: () => void;
}

async function compressImageToDataUrl(file: File, maxDim = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

export function DailyReportForm({
  existingReport,
  prefillItem,
  currentUser,
  summary,
  onSave,
  onDelete,
  onUploadImage,
  onSavedSuccess,
  onCancel,
}: DailyReportFormProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [tanggal, setTanggal] = useState(existingReport?.tanggal || todayStr);
  const [hari, setHari] = useState(
    existingReport?.hari || getDayNameIndo(existingReport?.tanggal || todayStr)
  );
  const [mingguKe, setMingguKe] = useState(existingReport?.mingguKe || 1);
  const [bulanKe, setBulanKe] = useState(existingReport?.bulanKe || 1);
  const [timTeknisNama, setTimTeknisNama] = useState(
    existingReport?.timTeknisNama || PROJECT_METADATA.pejabat.timTeknisDefault
  );
  const [kepalaPelaksanaNama, setKepalaPelaksanaNama] = useState(
    existingReport?.kepalaPelaksanaNama || PROJECT_METADATA.pejabat.kepalaPelaksanaDefault
  );

  const [tenagaKerja, setTenagaKerja] = useState<WorkforceEntry[]>(
    existingReport?.tenagaKerja || DEFAULT_TENAGA_KERJA.map((w) => ({ ...w }))
  );
  const [alatDigunakan, setAlatDigunakan] = useState<ToolEntry[]>(
    existingReport?.alatDigunakan || DEFAULT_ALAT_DIGUNAKAN.map((t) => ({ ...t }))
  );
  const [materialOnsite, setMaterialOnsite] = useState<MaterialEntry[]>(
    existingReport?.materialOnsite || DEFAULT_MATERIAL_ONSITE.map((m) => ({ ...m }))
  );
  const [cuaca, setCuaca] = useState<WeatherSlot[]>(
    existingReport?.cuaca || DEFAULT_CUACA.map((c) => ({ ...c }))
  );

  const [kegiatan, setKegiatan] = useState<ActivityEntry[]>(() => {
    if (existingReport?.kegiatan?.length) {
      return existingReport.kegiatan.map((k) => ({ ...k }));
    }
    if (prefillItem) {
      const rab = RAB_ITEMS.find((i) => i.id === prefillItem.rabItemId);
      if (rab) {
        return [
          {
            id: `act-${Date.now()}`,
            no: 1,
            scopeId: rab.scopeId,
            rabItemId: rab.id,
            uraian: rab.uraian,
            vol: 0,
            sat: rab.sat,
            kendalaSolusi: '',
          },
        ];
      }
    }
    const defaultItem = RAB_ITEMS[0];
    return [
      {
        id: `act-${Date.now()}`,
        no: 1,
        scopeId: defaultItem.scopeId,
        rabItemId: defaultItem.id,
        uraian: defaultItem.uraian,
        vol: 0,
        sat: defaultItem.sat,
        kendalaSolusi: '',
      },
    ];
  });

  const [sitePlanUrl, setSitePlanUrl] = useState(existingReport?.sitePlanUrl || '');
  const [dokumentasi, setDokumentasi] = useState<DocumentationPhoto[]>(
    existingReport?.dokumentasi || []
  );

  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!existingReport && prefillItem) {
      const rab = RAB_ITEMS.find((i) => i.id === prefillItem.rabItemId);
      if (rab) {
        setKegiatan([
          {
            id: `act-${Date.now()}`,
            no: 1,
            scopeId: rab.scopeId,
            rabItemId: rab.id,
            uraian: rab.uraian,
            vol: 0,
            sat: rab.sat,
            kendalaSolusi: '',
          },
        ]);
      }
    }
  }, [existingReport, prefillItem]);

  const handleDateChange = (newDate: string) => {
    setTanggal(newDate);
    setHari(getDayNameIndo(newDate));
  };

  const addActivityRow = () => {
    const firstItem = RAB_ITEMS[0];
    setKegiatan((prev) => [
      ...prev,
      {
        id: `act-${Date.now()}-${prev.length + 1}`,
        no: prev.length + 1,
        scopeId: firstItem.scopeId,
        rabItemId: firstItem.id,
        uraian: firstItem.uraian,
        vol: 0,
        sat: firstItem.sat,
        kendalaSolusi: '',
      },
    ]);
  };

  const removeActivityRow = (id: string) => {
    setKegiatan((prev) =>
      prev.filter((row) => row.id !== id).map((row, idx) => ({ ...row, no: idx + 1 }))
    );
  };

  const updateActivityScope = (rowId: string, scopeId: string) => {
    const scopeItems = RAB_ITEMS.filter((it) => it.scopeId === scopeId);
    const first = scopeItems[0];
    setKegiatan((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              scopeId,
              rabItemId: first ? first.id : '',
              uraian: first ? first.uraian : row.uraian,
              sat: first ? first.sat : row.sat,
            }
          : row
      )
    );
  };

  const updateActivityRabItem = (rowId: string, rabItemId: string) => {
    if (!rabItemId) {
      setKegiatan((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, rabItemId: '', uraian: '' } : row))
      );
      return;
    }
    const found = RAB_ITEMS.find((it) => it.id === rabItemId);
    if (!found) return;
    setKegiatan((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              rabItemId: found.id,
              uraian: found.uraian,
              sat: found.sat,
            }
          : row
      )
    );
  };

  const handleUploadSitePlan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFormError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1200);
      const url = await onUploadImage(dataUrl, 'site_plan');
      setSitePlanUrl(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah Site Plan.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleUploadDocPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (dokumentasi.length >= 7) {
      setFormError('Maksimal 7 foto dokumentasi per lembar P2SP-2.');
      return;
    }
    setUploadingPhoto(true);
    setFormError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1000);
      const url = await onUploadImage(dataUrl, `dok_${dokumentasi.length + 1}`);
      setDokumentasi((prev) => [
        ...prev,
        {
          id: `photo-${Date.now()}`,
          url,
          caption: `Dokumentasi Lapangan #${prev.length + 1}`,
        },
      ]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validActivities = kegiatan.filter((k) => k.uraian.trim().length > 0);
    if (validActivities.length === 0) {
      setFormError('Minimal satu kegiatan pelaksanaan harus diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await onSave({
        id: existingReport?.id,
        hari,
        tanggal,
        mingguKe,
        bulanKe,
        tenagaKerja,
        alatDigunakan,
        materialOnsite,
        cuaca,
        kegiatan: validActivities.map((k, idx) => ({ ...k, no: idx + 1 })),
        sitePlanUrl,
        dokumentasi,
        timTeknisNama,
        kepalaPelaksanaNama,
        createdBy: currentUser.name,
        createdByRole: currentUser.role,
      });
      onSavedSuccess(saved.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan laporan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!existingReport) return;
    setSubmitting(true);
    try {
      await onDelete(existingReport.id);
      onCancel();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menghapus laporan.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            {existingReport ? 'Ubah Laporan Harian P2SP-2' : 'Input Laporan Harian P2SP-2'}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Data tersimpan langsung ke server dan tersinkron otomatis ke seluruh anggota tim serta output PDF P2SP-2
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan & Sinkronkan'}</span>
          </button>
        </div>
      </div>

      {formError && (
        <div className="p-3.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {formError}
        </div>
      )}

      {/* 1. Header Waktu & Penandatangan */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          01. Identitas Tanggal & Penandatangan Laporan
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => handleDateChange(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Hari</label>
            <input
              type="text"
              value={hari}
              onChange={(e) => setHari(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Minggu ke</label>
            <input
              type="number"
              min={1}
              max={52}
              value={mingguKe}
              onChange={(e) => setMingguKe(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bulan ke</label>
            <input
              type="number"
              min={1}
              max={12}
              value={bulanKe}
              onChange={(e) => setBulanKe(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-medium text-slate-700 mb-1">Pelapor Aktif</label>
            <div className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg truncate">
              {currentUser.name}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tim Teknis (Pengawas) — Tanda Tangan P2SP-2
            </label>
            <input
              type="text"
              value={timTeknisNama}
              onChange={(e) => setTimTeknisNama(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kepala Pelaksana — Tanda Tangan P2SP-2
            </label>
            <input
              type="text"
              value={kepalaPelaksanaNama}
              onChange={(e) => setKepalaPelaksanaNama(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>
      </section>

      {/* 2. Kegiatan Pelaksanaan Hari Ini (Linked to RAB) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              02. Kegiatan Pelaksanaan Hari Ini (Terhubung ke RAB)
            </h2>
            <p className="text-xs text-slate-500">
              Pilih paket bangunan & item RAB agar bobot progres fisik proyek terhitung otomatis
            </p>
          </div>
          <button
            type="button"
            onClick={addActivityRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris Kegiatan</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200">
          {kegiatan.map((row, idx) => {
            const scopeItems = RAB_ITEMS.filter((it) => it.scopeId === row.scopeId);
            const rabProgress = row.rabItemId ? summary.itemProgressMap[row.rabItemId] : null;

            return (
              <div key={row.id} className="p-4 space-y-3 hover:bg-slate-50/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-700">
                    Kegiatan #{idx + 1}
                  </span>
                  {kegiatan.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeActivityRow(row.id)}
                      className="text-xs text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus baris</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Paket Bangunan
                    </label>
                    <select
                      value={row.scopeId}
                      onChange={(e) => updateActivityScope(row.id, e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      {RAB_SCOPES.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Item Pekerjaan RAB
                    </label>
                    <select
                      value={row.rabItemId}
                      onChange={(e) => updateActivityRabItem(row.id, e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      {scopeItems.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.division} — {it.uraian} (Target: {formatNumber(it.vol, 2)} {it.sat})
                        </option>
                      ))}
                      <option value="">-- Kegiatan Kustom / Non-RAB --</option>
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Volume Hari Ini
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={row.vol}
                      onChange={(e) =>
                        setKegiatan((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, vol: Math.max(0, Number(e.target.value)) } : r
                          )
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Satuan
                    </label>
                    <input
                      type="text"
                      value={row.sat}
                      onChange={(e) =>
                        setKegiatan((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, sat: e.target.value } : r))
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-6">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Uraian Tercetak di Laporan P2SP-2
                    </label>
                    <input
                      type="text"
                      value={row.uraian}
                      onChange={(e) =>
                        setKegiatan((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, uraian: e.target.value } : r))
                        )
                      }
                      placeholder="Deskripsi kegiatan pelaksanaan hari ini"
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                  <div className="lg:col-span-6">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Kendala / Solusi saat Pelaksanaan
                    </label>
                    <input
                      type="text"
                      value={row.kendalaSolusi}
                      onChange={(e) =>
                        setKegiatan((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, kendalaSolusi: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Contoh: Cuaca mendung siang hari, adukan ditutup terpal"
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>

                {rabProgress && (
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Info RAB: Target {formatNumber(rabProgress.item.vol, 2)} {rabProgress.item.sat} ·
                    Sudah terlaksana {formatNumber(rabProgress.accumulatedVol, 2)}{' '}
                    {rabProgress.item.sat} · Sisa {formatNumber(rabProgress.remainingVol, 2)}{' '}
                    {rabProgress.item.sat} ({formatNumber(rabProgress.progressPct, 0)}%)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Tenaga Kerja, Alat, Material, Cuaca */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Tenaga Kerja & Cuaca */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  03. Tenaga Kerja Harian (Slot 1–10)
                </h2>
                <p className="text-xs text-slate-500">
                  Isi jenis tenaga kerja dan jumlah personel yang bekerja hari ini
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-500">Total Personel</div>
                <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {formatNumber(
                    tenagaKerja.reduce((acc, item) => acc + (item.role.trim() ? Number(item.count) || 0 : 0), 0),
                    1
                  )}{' '}
                  orang
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2 px-2.5 text-center w-11">No</th>
                    <th className="py-2 px-2.5 text-left">Tenaga Kerja</th>
                    <th className="py-2 px-2.5 text-right w-32">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tenagaKerja.map((w, idx) => (
                    <tr key={w.no} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-1.5 px-2.5 text-center font-mono text-slate-500 tabular-nums">
                        {w.no}
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={w.role}
                          onChange={(e) =>
                            setTenagaKerja((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, role: e.target.value } : item
                              )
                            )
                          }
                          placeholder={`Jenis tenaga kerja #${w.no}`}
                          className="w-full min-w-0 px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600"
                        />
                      </td>
                      <td className="py-1.5 px-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={w.count}
                            onChange={(e) =>
                              setTenagaKerja((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, count: Math.max(0, Number(e.target.value)) }
                                    : item
                                )
                              )
                            }
                            aria-label={`Jumlah tenaga kerja ${w.no}`}
                            className="w-20 px-2.5 py-1.5 text-xs font-mono text-right text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-600"
                          />
                          <span className="text-[11px] text-slate-400 shrink-0">org</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Kondisi Cuaca Lapangan (5 Rentang Jam)
            </h3>
            <div className="space-y-2">
              {cuaca.map((slot, idx) => (
                <div
                  key={slot.slot}
                  className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
                >
                  <span className="font-mono text-xs text-slate-700 tabular-nums">{slot.slot}</span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                    {(['Cerah', 'Gerimis', 'Hujan'] as WeatherState[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setCuaca((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, state: st } : c))
                          )
                        }
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                          slot.state === st
                            ? st === 'Cerah'
                              ? 'bg-emerald-600 text-white'
                              : st === 'Gerimis'
                              ? 'bg-amber-600 text-white'
                              : 'bg-red-600 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Alat Digunakan & Material Onsite */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              04. Alat Digunakan (Centang √)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {alatDigunakan.map((tool, idx) => (
                <div key={tool.no} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAlatDigunakan((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, checked: !t.checked } : t))
                      )
                    }
                    className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      tool.checked
                        ? 'bg-sky-700 border-sky-700 text-white'
                        : 'bg-white border-slate-300 text-transparent'
                    }`}
                    aria-label={`Centang alat ${tool.no}`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    value={tool.name}
                    onChange={(e) =>
                      setAlatDigunakan((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t))
                      )
                    }
                    placeholder={`Alat #${tool.no}`}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Material Onsite (Slot 1–14, Centang √)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {materialOnsite.map((mat, idx) => (
                <div key={mat.no} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMaterialOnsite((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, checked: !m.checked } : m))
                      )
                    }
                    className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      mat.checked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-slate-300 text-transparent'
                    }`}
                    aria-label={`Centang material ${mat.no}`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    value={mat.name}
                    onChange={(e) =>
                      setMaterialOnsite((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                      )
                    }
                    placeholder={`Material #${mat.no}`}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Dokumentasi & Site Plan */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            05. Dokumentasi Lapangan & Site Plan
          </h2>
          <p className="text-xs text-slate-500">
            Unggah foto progres lapangan untuk langsung masuk ke grid DOKUMENTASI pada output P2SP-2
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Site Plan Upload */}
          <div className="border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Site Plan Khusus (Opsional)</span>
              {sitePlanUrl && (
                <button
                  type="button"
                  onClick={() => setSitePlanUrl('')}
                  className="text-[11px] text-red-600 hover:underline"
                >
                  Pakai Denah Default
                </button>
              )}
            </div>
            {sitePlanUrl ? (
              <img
                src={sitePlanUrl}
                alt="Site Plan"
                className="w-full h-32 object-cover rounded border border-slate-200"
              />
            ) : (
              <div className="h-32 flex items-center justify-center bg-slate-50 border border-dashed border-slate-300 rounded text-[11px] text-slate-500 text-center px-3">
                Otomatis menggunakan Denah Tapak SVG proyek jika tidak diunggah
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingPhoto ? 'Mengunggah...' : 'Unggah Gambar Site Plan'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadSitePlan}
                className="hidden"
              />
            </label>
          </div>

          {/* Field Photos */}
          <div className="md:col-span-2 border border-slate-200 rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Foto Progres Pekerjaan ({dokumentasi.length}/7)
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{uploadingPhoto ? 'Mengunggah...' : 'Tambah Foto Lapangan'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadDocPhoto}
                  className="hidden"
                />
              </label>
            </div>

            {dokumentasi.length === 0 ? (
              <div className="h-32 flex items-center justify-center bg-slate-50 border border-dashed border-slate-300 rounded text-xs text-slate-500">
                Belum ada foto dokumentasi untuk hari ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dokumentasi.map((photo, idx) => (
                  <div key={photo.id} className="border border-slate-200 rounded-md p-2 space-y-1.5">
                    <img
                      src={photo.url}
                      alt={photo.caption}
                      className="w-full h-24 object-cover rounded"
                    />
                    <input
                      type="text"
                      value={photo.caption}
                      onChange={(e) =>
                        setDokumentasi((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, caption: e.target.value } : p))
                        )
                      }
                      placeholder="Keterangan foto..."
                      className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDokumentasi((prev) => prev.filter((p) => p.id !== photo.id))
                      }
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      Hapus foto
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div>
          {existingReport && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
            >
              Hapus Laporan Ini
            </button>
          )}
          {existingReport && confirmDelete && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-red-700">Yakin hapus laporan ini?</span>
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-700"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
              >
                Batal
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Kembali
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan & Lihat Output P2SP-2'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
