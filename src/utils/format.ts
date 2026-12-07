import { RAB_ITEMS, RAB_SCOPES } from '../data/rabData.ts';
import type { DailyReport, RabItem, RabScope } from '../types/p2sp.ts';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatNumber(val: number, decimals = 2): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatDateIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx < 0 || monthIdx > 11 || isNaN(day)) return dateStr;
  return `${day} ${months[monthIdx]} ${year}`;
}

export function getDayNameIndo(dateStr: string): string {
  if (!dateStr) return 'Senin';
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return 'Senin';
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[d.getDay()];
}

export interface RabItemProgress {
  item: RabItem;
  accumulatedVol: number;
  remainingVol: number;
  progressPct: number; // 0 to 100
  realizedValue: number;
  weightPct: number; // share of total RAB physical+mobiler budget
  weightedContributionPct: number;
}

export interface ScopeProgress {
  scope: RabScope;
  totalBudget: number;
  realizedValue: number;
  progressPct: number; // 0 to 100
  weightInProjectPct: number;
  itemCount: number;
  completedItems: number;
  inProgressItems: number;
}

export interface ProjectSummary {
  totalConstructionBudget: number;
  totalRealizedValue: number;
  overallProgressPct: number;
  scopeProgress: ScopeProgress[];
  itemProgressMap: Record<string, RabItemProgress>;
  dailyCurve: Array<{
    date: string;
    label: string;
    dailyAddedPct: number;
    cumulativePct: number;
    reportId: string;
  }>;
}

export function computeProjectProgress(reports: DailyReport[]): ProjectSummary {
  const totalConstructionBudget = RAB_ITEMS.reduce((acc, it) => acc + it.jumlahHarga, 0);

  // Sum volumes per rabItemId across all reports sorted chronologically
  const sortedReports = [...reports].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const volByItem: Record<string, number> = {};

  for (const r of sortedReports) {
    for (const act of r.kegiatan) {
      if (act.rabItemId) {
        volByItem[act.rabItemId] = (volByItem[act.rabItemId] || 0) + (Number(act.vol) || 0);
      }
    }
  }

  const itemProgressMap: Record<string, RabItemProgress> = {};
  let totalRealizedValue = 0;

  for (const item of RAB_ITEMS) {
    const rawAccum = volByItem[item.id] || 0;
    const progressPct = item.vol > 0 ? Math.min(100, (rawAccum / item.vol) * 100) : 0;
    const realizedValue = (progressPct / 100) * item.jumlahHarga;
    const weightPct = totalConstructionBudget > 0 ? (item.jumlahHarga / totalConstructionBudget) * 100 : 0;
    const weightedContributionPct = (progressPct / 100) * weightPct;

    totalRealizedValue += realizedValue;

    itemProgressMap[item.id] = {
      item,
      accumulatedVol: rawAccum,
      remainingVol: Math.max(0, item.vol - rawAccum),
      progressPct,
      realizedValue,
      weightPct,
      weightedContributionPct,
    };
  }

  const scopeProgress: ScopeProgress[] = RAB_SCOPES.map((scope) => {
    const scopeItems = RAB_ITEMS.filter((it) => it.scopeId === scope.id);
    const scopeRawTotal = scopeItems.reduce((s, it) => s + it.jumlahHarga, 0);
    let scopeRealized = 0;
    let completedItems = 0;
    let inProgressItems = 0;

    for (const it of scopeItems) {
      const p = itemProgressMap[it.id];
      scopeRealized += p.realizedValue;
      if (p.progressPct >= 99.9) completedItems++;
      else if (p.progressPct > 0) inProgressItems++;
    }

    const progressPct = scopeRawTotal > 0 ? Math.min(100, (scopeRealized / scopeRawTotal) * 100) : 0;
    const normalizedRealized = (progressPct / 100) * scope.totalAnggaran;

    return {
      scope,
      totalBudget: scope.totalAnggaran,
      realizedValue: normalizedRealized,
      progressPct,
      weightInProjectPct: totalConstructionBudget > 0 ? (scopeRawTotal / totalConstructionBudget) * 100 : 0,
      itemCount: scopeItems.length,
      completedItems,
      inProgressItems,
    };
  });

  const overallProgressPct =
    totalConstructionBudget > 0 ? Math.min(100, (totalRealizedValue / totalConstructionBudget) * 100) : 0;

  // Compute daily curve chronologically
  const runningVolByItem: Record<string, number> = {};
  let prevCumPct = 0;
  const dailyCurve = sortedReports.map((r) => {
    for (const act of r.kegiatan) {
      if (act.rabItemId) {
        runningVolByItem[act.rabItemId] = (runningVolByItem[act.rabItemId] || 0) + (Number(act.vol) || 0);
      }
    }
    let cumRealized = 0;
    for (const item of RAB_ITEMS) {
      const acc = runningVolByItem[item.id] || 0;
      const pct = item.vol > 0 ? Math.min(1, acc / item.vol) : 0;
      cumRealized += pct * item.jumlahHarga;
    }
    const cumulativePct = totalConstructionBudget > 0 ? Math.min(100, (cumRealized / totalConstructionBudget) * 100) : 0;
    const dailyAddedPct = Math.max(0, cumulativePct - prevCumPct);
    prevCumPct = cumulativePct;

    const parts = r.tanggal.split('-');
    const shortLabel = parts.length === 3 ? `${parts[2]}/${parts[1]}` : r.tanggal;
    return {
      date: r.tanggal,
      label: shortLabel,
      dailyAddedPct,
      cumulativePct,
      reportId: r.id,
    };
  });

  return {
    totalConstructionBudget,
    totalRealizedValue,
    overallProgressPct,
    scopeProgress,
    itemProgressMap,
    dailyCurve,
  };
}
