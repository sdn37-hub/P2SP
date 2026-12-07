export type ScopeCategory =
  | 'Pembangunan Baru'
  | 'Rehabilitasi'
  | 'Penataan Lingkungan'
  | 'Interior & Perabot'
  | 'Manajemen';

export interface RabItem {
  id: string;
  scopeId: string;
  division: string;
  no: string;
  uraian: string;
  analisa: string;
  vol: number;
  sat: string;
  hargaSatuan: number;
  jumlahHarga: number;
}

export interface RabScope {
  id: string;
  code: string;
  name: string;
  category: ScopeCategory;
  luas: string;
  dimensi: string;
  totalAnggaran: number;
}

export interface ProjectMetadata {
  program: string;
  tahun: number;
  npsn: string;
  namaSekolah: string;
  kabupaten: string;
  provinsi: string;
  tanggalRab: string;
  totalBantuan: number;
  totalFisik: number;
  totalPerabot: number;
  totalManajemen: number;
  pejabat: {
    ketuaP2sp: string;
    perencana: string;
    kepalaSekolah: string;
    nipKepalaSekolah: string;
    timTeknisDefault: string;
    kepalaPelaksanaDefault: string;
  };
}

export interface WorkforceEntry {
  no: number;
  role: string;
  count: number;
}

export interface ToolEntry {
  no: number;
  name: string;
  checked: boolean;
}

export interface MaterialEntry {
  no: number;
  name: string;
  checked: boolean;
}

export type WeatherState = 'Cerah' | 'Gerimis' | 'Hujan' | '';

export interface WeatherSlot {
  slot: string;
  state: WeatherState;
}

export interface ActivityEntry {
  id: string;
  no: number;
  scopeId: string;
  rabItemId: string; // empty string if custom activity
  uraian: string;
  vol: number;
  sat: string;
  kendalaSolusi: string;
}

export interface DocumentationPhoto {
  id: string;
  url: string;
  caption: string;
  scopeName?: string;
}

export interface DailyReport {
  id: string;
  hari: string;
  tanggal: string; // YYYY-MM-DD
  mingguKe: number;
  bulanKe: number;
  tenagaKerja: WorkforceEntry[];
  alatDigunakan: ToolEntry[];
  materialOnsite: MaterialEntry[];
  cuaca: WeatherSlot[];
  kegiatan: ActivityEntry[];
  sitePlanUrl: string;
  dokumentasi: DocumentationPhoto[];
  timTeknisNama: string;
  kepalaPelaksanaNama: string;
  createdBy: string;
  createdByRole: string;
  updatedAt: string;
  createdAt: string;
}

export interface TeamUser {
  id: string;
  name: string;
  role: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
}

export interface SpreadsheetConfig {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  lastSyncedAt?: string;
  lastSyncedBy?: string;
}

export interface AppStatePayload {
  reports: DailyReport[];
  logs: ActivityLogEntry[];
  onlineUsers: TeamUser[];
  spreadsheetConfig: SpreadsheetConfig | null;
}
