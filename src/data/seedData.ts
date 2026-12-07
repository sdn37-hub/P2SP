import {
  DEFAULT_ALAT_DIGUNAKAN,
  DEFAULT_CUACA,
  DEFAULT_MATERIAL_ONSITE,
  DEFAULT_TENAGA_KERJA,
  PROJECT_METADATA,
} from './rabData.ts';
import type { ActivityLogEntry, DailyReport, SpreadsheetConfig } from '../types/p2sp.ts';

export interface StoreData {
  reports: DailyReport[];
  logs: ActivityLogEntry[];
  spreadsheetConfig: SpreadsheetConfig | null;
}

export function createInitialSeedData(): StoreData {
  const reports: DailyReport[] = [
    {
      id: 'rep-2026-07-27',
      hari: 'Senin',
      tanggal: '2026-07-27',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 3 },
        { no: 3, role: 'Pekerja', count: 4 },
        ...DEFAULT_TENAGA_KERJA.slice(3).map((t) => ({ ...t })),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t, idx) =>
        idx < 3 ? { ...t, checked: true } : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Pasir', 'Batu Belah'].includes(m.name)
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: DEFAULT_CUACA.map((c) => ({ ...c, state: 'Cerah' as const })),
      kegiatan: [
        {
          id: 'act-1-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-1',
          uraian: 'Pek. Persiapan (Pembersihan & Mobilisasi Awal Ruang UKS)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Area kerja bersih dan siap pengukuran as bangunan.',
        },
        {
          id: 'act-1-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-2',
          uraian: 'Pek. Pas Bowplank Ruang UKS (6,0 x 5,0 m + Selasar)',
          vol: 34.0,
          sat: 'Ls',
          kendalaSolusi: 'Elevasi peil lantai sudah diverifikasi Tim Teknis.',
        },
        {
          id: 'act-1-3',
          no: 3,
          scopeId: 'kelas2',
          rabItemId: 'k2-1',
          uraian: 'Pek. Bongkaran Atap & Plafon Lama (Kelas 2)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Material bongkaran diamankan di sisi utara halaman.',
        },
        {
          id: 'act-1-4',
          no: 4,
          scopeId: 'pagar',
          rabItemId: 'pg-1',
          uraian: 'Pembersihan Lokasi Jalur Pagar Sekolah',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Tidak ada kendala.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Dodi Wijaya',
      createdByRole: 'Ketua P2SP',
      createdAt: '2026-07-27T17:05:00.000Z',
      updatedAt: '2026-07-27T17:05:00.000Z',
    },
    {
      id: 'rep-2026-07-28',
      hari: 'Selasa',
      tanggal: '2026-07-28',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 4 },
        { no: 3, role: 'Pekerja', count: 5 },
        ...DEFAULT_TENAGA_KERJA.slice(3).map((t) => ({ ...t })),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t) =>
        ['Pacul', 'Palu', 'Skop', 'Mesin Gerinda'].includes(t.name)
          ? { ...t, checked: true }
          : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Pasir', 'Batu Belah', 'Besi Tulangan'].includes(m.name)
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: [
        { slot: '07.00-10.00', state: 'Cerah' },
        { slot: '10.00-12.00', state: 'Cerah' },
        { slot: '12.00-13.00', state: 'Cerah' },
        { slot: '13.00-15.00', state: 'Gerimis' },
        { slot: '15.00-17.00', state: 'Cerah' },
      ],
      kegiatan: [
        {
          id: 'act-2-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-3',
          uraian: 'Pek. Galian Tanah Pondasi Ruang UKS',
          vol: 3.24,
          sat: 'm3',
          kendalaSolusi: 'Gerimis pukul 13.30; galian ditutup terpal sementara.',
        },
        {
          id: 'act-2-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-5',
          uraian: 'Pek. Urugan Pasir Bawah Pondasi Ruang UKS',
          vol: 0.64,
          sat: 'm3',
          kendalaSolusi: 'Pemadatan manual menggunakan air dan stamper ringan.',
        },
        {
          id: 'act-2-3',
          no: 3,
          scopeId: 'pagar',
          rabItemId: 'pg-2',
          uraian: 'Galian Tanah Pondasi Pagar Sekolah (Tahap 1)',
          vol: 9.5,
          sat: 'm3',
          kendalaSolusi: 'Pengangkutan tanah galian dirapikan di zona urugan.',
        },
        {
          id: 'act-2-4',
          no: 4,
          scopeId: 'kelas3',
          rabItemId: 'k3-1',
          uraian: 'Pek. Bongkaran Atap & Kusen Lama (Kelas 3)',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Area kelas disterilkan dari aktivitas siswa.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Fadli Aziz, ST',
      createdByRole: 'Tim Teknis / Perencana',
      createdAt: '2026-07-28T17:12:00.000Z',
      updatedAt: '2026-07-28T17:12:00.000Z',
    },
    {
      id: 'rep-2026-07-29',
      hari: 'Rabu',
      tanggal: '2026-07-29',
      mingguKe: 1,
      bulanKe: 1,
      tenagaKerja: [
        { no: 1, role: 'Kepala Tukang', count: 1 },
        { no: 2, role: 'Tukang', count: 5 },
        { no: 3, role: 'Pekerja', count: 5 },
        ...DEFAULT_TENAGA_KERJA.slice(3).map((t) => ({ ...t })),
      ],
      alatDigunakan: DEFAULT_ALAT_DIGUNAKAN.map((t) =>
        ['Pacul', 'Palu', 'Skop', 'Concrete Mixer', 'Mesin Gerinda'].includes(t.name)
          ? { ...t, checked: true }
          : { ...t }
      ),
      materialOnsite: DEFAULT_MATERIAL_ONSITE.map((m) =>
        ['Semen', 'Split / Kerikil', 'Pasir', 'Batu Belah', 'Besi Tulangan', 'Bekisting'].includes(
          m.name
        )
          ? { ...m, checked: true }
          : { ...m }
      ),
      cuaca: [
        { slot: '07.00-10.00', state: 'Cerah' },
        { slot: '10.00-12.00', state: 'Cerah' },
        { slot: '12.00-13.00', state: 'Cerah' },
        { slot: '13.00-15.00', state: 'Cerah' },
        { slot: '15.00-17.00', state: 'Gerimis' },
      ],
      kegiatan: [
        {
          id: 'act-3-1',
          no: 1,
          scopeId: 'uks',
          rabItemId: 'uks-8',
          uraian: 'Pas. Pondasi Batu Kosong / Aanstamping Ruang UKS',
          vol: 2.21,
          sat: 'm3',
          kendalaSolusi: 'Terpasang penuh sesuai gambar kerja.',
        },
        {
          id: 'act-3-2',
          no: 2,
          scopeId: 'uks',
          rabItemId: 'uks-9',
          uraian: 'Pas. Pondasi Batu Kali 1 Pc : 4 Ps Ruang UKS',
          vol: 3.8,
          sat: 'm3',
          kendalaSolusi: 'Lanjut sisa 2,45 m3 besok pagi.',
        },
        {
          id: 'act-3-3',
          no: 3,
          scopeId: 'uks',
          rabItemId: 'uks-7',
          uraian: 'Perakitan & Pembesian Tapak Pondasi (60x60 cm)',
          vol: 48.7,
          sat: 'kg',
          kendalaSolusi: 'Selimut beton disiapkan menggunakan beton decking.',
        },
        {
          id: 'act-3-4',
          no: 4,
          scopeId: 'paving',
          rabItemId: 'pv-1',
          uraian: 'Pembersihan Area Pemasangan Paving Blok Halaman',
          vol: 1.0,
          sat: 'Ls',
          kendalaSolusi: 'Penandaan batas elevasi halaman selesai.',
        },
      ],
      sitePlanUrl: '',
      dokumentasi: [],
      timTeknisNama: PROJECT_METADATA.pejabat.timTeknisDefault,
      kepalaPelaksanaNama: PROJECT_METADATA.pejabat.kepalaPelaksanaDefault,
      createdBy: 'Dodi Wijaya',
      createdByRole: 'Ketua P2SP',
      createdAt: '2026-07-29T17:20:00.000Z',
      updatedAt: '2026-07-29T17:20:00.000Z',
    },
  ];

  const logs: ActivityLogEntry[] = [
    {
      id: 'log-3',
      timestamp: '2026-07-29T17:20:00.000Z',
      actorName: 'Dodi Wijaya',
      actorRole: 'Ketua P2SP',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Rabu, 29 Juli 2026 (4 item pekerjaan dicatat)',
    },
    {
      id: 'log-2',
      timestamp: '2026-07-28T17:12:00.000Z',
      actorName: 'Fadli Aziz, ST',
      actorRole: 'Tim Teknis / Perencana',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Selasa, 28 Juli 2026 (4 item pekerjaan dicatat)',
    },
    {
      id: 'log-1',
      timestamp: '2026-07-27T17:05:00.000Z',
      actorName: 'Dodi Wijaya',
      actorRole: 'Ketua P2SP',
      action: 'Laporan Harian Disimpan',
      detail: 'Laporan Senin, 27 Juli 2026 (4 item pekerjaan dicatat)',
    },
  ];

  return { reports, logs, spreadsheetConfig: null };
}
