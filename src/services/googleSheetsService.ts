import {
  DEFAULT_ALAT_DIGUNAKAN,
  DEFAULT_CUACA,
  DEFAULT_MATERIAL_ONSITE,
  DEFAULT_TENAGA_KERJA,
  PROJECT_METADATA,
  RAB_ITEMS,
  RAB_SCOPES,
} from '../data/rabData.ts';
import type { ActivityEntry, DailyReport, SpreadsheetConfig } from '../types/p2sp.ts';
import type { ProjectSummary } from '../utils/format.ts';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

const TAB_LAPORAN = 'Laporan_Harian';
const TAB_KEGIATAN = 'Kegiatan_Harian';
const TAB_REKAP = 'Rekap_Progres_RAB';
const TAB_RINCIAN = 'Rincian_Item_RAB';

const REQUIRED_TABS = [TAB_LAPORAN, TAB_KEGIATAN, TAB_REKAP, TAB_RINCIAN];

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  return trimmed;
}

async function sheetsFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }

  const data = await res.json();
  if (!res.ok) {
    const msg = data?.error?.message || `Google Sheets API error (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const fields = 'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`, accessToken);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet P2SP',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title || '')
      .filter((t) => t.length > 0),
  };
}

export async function createP2spSpreadsheet(
  accessToken: string,
  customTitle?: string
): Promise<SpreadsheetConfig> {
  const title =
    customTitle?.trim() ||
    `P2SP Monitoring — ${PROJECT_METADATA.namaSekolah} (${PROJECT_METADATA.tahun})`;

  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
  }>(SHEETS_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'id_ID',
      },
      sheets: REQUIRED_TABS.map((tabName) => ({
        properties: { title: tabName },
      })),
    }),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    lastSyncedAt: new Date().toISOString(),
  };
}

async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string,
  existingTitles: string[]
): Promise<void> {
  const missing = REQUIRED_TABS.filter((tab) => !existingTitles.includes(tab));
  if (missing.length === 0) return;

  await sheetsFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: missing.map((title) => ({
        addSheet: {
          properties: { title },
        },
      })),
    }),
  });
}

export async function syncAllDataToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  reports: DailyReport[],
  summary: ProjectSummary
): Promise<SpreadsheetMeta> {
  const meta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
  await ensureRequiredTabs(accessToken, spreadsheetId, meta.sheetTitles);

  const sortedReports = [...reports].sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  // 1. Tab Laporan_Harian
  const laporanHeader = [
    'ID Laporan',
    'Hari',
    'Tanggal',
    'Minggu Ke',
    'Bulan Ke',
    'Total Tenaga Kerja',
    'Rincian Tenaga Kerja',
    'Alat Digunakan',
    'Material Onsite',
    'Cuaca 07.00-10.00',
    'Cuaca 10.00-12.00',
    'Cuaca 12.00-13.00',
    'Cuaca 13.00-15.00',
    'Cuaca 15.00-17.00',
    'Jumlah Kegiatan',
    'Tim Teknis (Pengawas)',
    'Kepala Pelaksana',
    'Pelapor',
    'Peran Pelapor',
    'Terakhir Diperbarui',
    'JSON_Backup',
  ];

  const laporanRows = sortedReports.map((r) => {
    const totalWorkers = r.tenagaKerja.reduce(
      (sum, w) => sum + (w.role.trim() ? Number(w.count) || 0 : 0),
      0
    );
    const workerSummary = r.tenagaKerja
      .filter((w) => w.role.trim() && w.count > 0)
      .map((w) => `${w.role}: ${w.count}`)
      .join('; ');
    const toolsSummary = r.alatDigunakan
      .filter((t) => t.checked && t.name.trim())
      .map((t) => t.name)
      .join('; ');
    const matsSummary = r.materialOnsite
      .filter((m) => m.checked && m.name.trim())
      .map((m) => m.name)
      .join('; ');
    const getWeather = (slot: string) =>
      r.cuaca.find((c) => c.slot === slot)?.state || '-';

    return [
      r.id,
      r.hari,
      r.tanggal,
      r.mingguKe,
      r.bulanKe,
      totalWorkers,
      workerSummary,
      toolsSummary,
      matsSummary,
      getWeather('07.00-10.00'),
      getWeather('10.00-12.00'),
      getWeather('12.00-13.00'),
      getWeather('13.00-15.00'),
      getWeather('15.00-17.00'),
      r.kegiatan.length,
      r.timTeknisNama,
      r.kepalaPelaksanaNama,
      r.createdBy,
      r.createdByRole,
      r.updatedAt,
      JSON.stringify(r),
    ];
  });

  // 2. Tab Kegiatan_Harian
  const kegiatanHeader = [
    'ID Laporan',
    'Tanggal',
    'Hari',
    'No',
    'Paket Bangunan',
    'ID Item RAB',
    'Uraian Kegiatan Pelaksanaan',
    'Volume',
    'Satuan',
    'Kendala / Solusi saat Pelaksanaan',
    'Pelapor',
  ];

  const kegiatanRows: Array<Array<string | number>> = [];
  for (const r of sortedReports) {
    for (const k of r.kegiatan) {
      const scopeName = RAB_SCOPES.find((s) => s.id === k.scopeId)?.name || k.scopeId;
      kegiatanRows.push([
        r.id,
        r.tanggal,
        r.hari,
        k.no,
        scopeName,
        k.rabItemId || '-',
        k.uraian,
        k.vol,
        k.sat,
        k.kendalaSolusi || '-',
        r.createdBy,
      ]);
    }
  }

  // 3. Tab Rekap_Progres_RAB
  const rekapHeader = [
    'Kode',
    'Paket Pekerjaan',
    'Kategori',
    'Luas / Dimensi',
    'Anggaran RAB (Rp)',
    'Bobot Proyek (%)',
    'Realisasi Fisik (%)',
    'Nilai Terlaksana (Rp)',
    'Item Selesai',
    'Total Item',
  ];

  const rekapRows: Array<Array<string | number>> = summary.scopeProgress.map((sp) => [
    sp.scope.code,
    sp.scope.name,
    sp.scope.category,
    `${sp.scope.luas} (${sp.scope.dimensi})`,
    Math.round(sp.totalBudget),
    Number(sp.weightInProjectPct.toFixed(2)),
    Number(sp.progressPct.toFixed(2)),
    Math.round(sp.realizedValue),
    sp.completedItems,
    sp.itemCount,
  ]);
  rekapRows.push([
    'TOTAL',
    'TOTAL PROGRES FISIK & PERABOT',
    PROJECT_METADATA.namaSekolah,
    `NPSN ${PROJECT_METADATA.npsn}`,
    Math.round(summary.totalConstructionBudget),
    100,
    Number(summary.overallProgressPct.toFixed(2)),
    Math.round(summary.totalRealizedValue),
    '-',
    RAB_ITEMS.length,
  ]);

  // 4. Tab Rincian_Item_RAB
  const rincianHeader = [
    'ID Item',
    'Paket Pekerjaan',
    'Divisi',
    'Uraian Pekerjaan',
    'Analisa',
    'Target RAB',
    'Terlaksana',
    'Sisa Target',
    'Satuan',
    'Progres (%)',
    'Bobot (%)',
    'Harga Satuan (Rp)',
    'Jumlah Harga (Rp)',
  ];

  const rincianRows = RAB_ITEMS.map((item) => {
    const p = summary.itemProgressMap[item.id];
    const scopeName = RAB_SCOPES.find((s) => s.id === item.scopeId)?.name || item.scopeId;
    return [
      item.id,
      scopeName,
      item.division,
      item.uraian,
      item.analisa,
      item.vol,
      Number((p?.accumulatedVol ?? 0).toFixed(2)),
      Number((p?.remainingVol ?? item.vol).toFixed(2)),
      item.sat,
      Number((p?.progressPct ?? 0).toFixed(2)),
      Number((p?.weightPct ?? 0).toFixed(3)),
      item.hargaSatuan,
      item.jumlahHarga,
    ];
  });

  // Clear existing ranges first so deleted rows don't linger
  await sheetsFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: REQUIRED_TABS.map((t) => `${t}!A1:Z5000`),
      }),
    }
  );

  // Batch write all 4 tabs
  await sheetsFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${TAB_LAPORAN}!A1`,
            values: [laporanHeader, ...laporanRows],
          },
          {
            range: `${TAB_KEGIATAN}!A1`,
            values: [kegiatanHeader, ...kegiatanRows],
          },
          {
            range: `${TAB_REKAP}!A1`,
            values: [rekapHeader, ...rekapRows],
          },
          {
            range: `${TAB_RINCIAN}!A1`,
            values: [rincianHeader, ...rincianRows],
          },
        ],
      }),
    }
  );

  return meta;
}

export async function loadReportsFromSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{ meta: SpreadsheetMeta; reports: DailyReport[] }> {
  const meta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
  if (!meta.sheetTitles.includes(TAB_LAPORAN)) {
    throw new Error(
      `Tab "${TAB_LAPORAN}" tidak ditemukan pada spreadsheet "${meta.title}". Simpan data ke spreadsheet ini terlebih dahulu.`
    );
  }

  const laporanRes = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${TAB_LAPORAN}!A2:U2000`
    )}`,
    accessToken
  );

  const kegiatanByReportId = new Map<string, ActivityEntry[]>();
  if (meta.sheetTitles.includes(TAB_KEGIATAN)) {
    const kegRes = await sheetsFetch<{ values?: string[][] }>(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${TAB_KEGIATAN}!A2:K5000`
      )}`,
      accessToken
    );
    for (const row of kegRes.values || []) {
      const reportId = String(row[0] || '').trim();
      if (!reportId) continue;
      const scopeName = String(row[4] || '');
      const matchedScope = RAB_SCOPES.find((s) => s.name === scopeName);
      const list = kegiatanByReportId.get(reportId) || [];
      list.push({
        id: `act-${reportId}-${list.length + 1}`,
        no: Number(row[3]) || list.length + 1,
        scopeId: matchedScope?.id || 'uks',
        rabItemId: row[5] && row[5] !== '-' ? String(row[5]) : '',
        uraian: String(row[6] || ''),
        vol: Number(row[7]) || 0,
        sat: String(row[8] || 'Ls'),
        kendalaSolusi: row[9] && row[9] !== '-' ? String(row[9]) : '',
      });
      kegiatanByReportId.set(reportId, list);
    }
  }

  const reports: DailyReport[] = [];
  for (const row of laporanRes.values || []) {
    const jsonRaw = row[20];
    if (jsonRaw) {
      try {
        const parsed = JSON.parse(jsonRaw) as DailyReport;
        if (parsed && parsed.id && parsed.tanggal && Array.isArray(parsed.kegiatan)) {
          reports.push(parsed);
          continue;
        }
      } catch {
        // Fallback to column reconstruction below
      }
    }

    const id = String(row[0] || '').trim();
    const tanggal = String(row[2] || '').trim();
    if (!id || !tanggal) continue;

    reports.push({
      id,
      hari: String(row[1] || 'Senin'),
      tanggal,
      mingguKe: Number(row[3]) || 1,
      bulanKe: Number(row[4]) || 1,
      tenagaKerja: DEFAULT_TENAGA_KERJA.map((w) => ({ ...w })),
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t) => ({ ...t })),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) => ({ ...m })),
      cuaca: DEFAULT_CUACA.map((c, idx) => ({
        slot: c.slot,
        state: (['Cerah', 'Gerimis', 'Hujan'].includes(row[9 + idx] || '')
          ? row[9 + idx]
          : 'Cerah') as DailyReport['cuaca'][number]['state'],
      })),
      kegiatan: kegiatanByReportId.get(id) || [],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: String(row[15] || PROJECT_METADATA.pejabat.timTeknisDefault),
      kepalaPelaksanaNama: String(row[16] || PROJECT_METADATA.pejabat.kepalaPelaksanaDefault),
      createdBy: String(row[17] || 'Tim P2SP'),
      createdByRole: String(row[18] || 'Tim P2SP'),
      updatedAt: String(row[19] || new Date().toISOString()),
      createdAt: String(row[19] || new Date().toISOString()),
    });
  }

  return { meta, reports };
}
