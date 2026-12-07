import type { ScopeProgress } from '../utils/format.ts';

interface SitePlanDiagramProps {
  scopeProgress?: ScopeProgress[];
  compact?: boolean;
}

export function SitePlanDiagram({ scopeProgress = [], compact = false }: SitePlanDiagramProps) {
  const getPct = (id: string) => {
    const found = scopeProgress.find((s) => s.scope.id === id);
    return found ? Math.round(found.progressPct) : 0;
  };

  const getFill = (pct: number) => {
    if (pct >= 100) return '#DCFCE7';
    if (pct > 0) return '#E0F2FE';
    return '#F8FAFC';
  };

  const getStroke = (pct: number) => {
    if (pct >= 100) return '#16A34A';
    if (pct > 0) return '#0284C7';
    return '#64748B';
  };

  const uksPct = getPct('uks');
  const k2Pct = getPct('kelas2');
  const k3Pct = getPct('kelas3');
  const k4Pct = getPct('kelas4');
  const toiletPct = getPct('toilet');
  const pagarPct = getPct('pagar');
  const pavingPct = getPct('paving');

  return (
    <svg
      viewBox="0 0 600 280"
      className={`w-full h-auto ${compact ? 'max-h-[150px]' : 'max-h-[260px]'}`}
      role="img"
      aria-label="Site Plan Revitalisasi UPT SPF SD Negeri 104237 Dalu Sepuluh B"
    >
      {/* Background */}
      <rect x="0" y="0" width="600" height="280" fill="#FFFFFF" />

      {/* Outer Perimeter Fence (Pagar Sekolah) */}
      <rect
        x="16"
        y="16"
        width="568"
        height="248"
        fill="none"
        stroke={getStroke(pagarPct)}
        strokeWidth="3"
        strokeDasharray={pagarPct > 0 ? undefined : '6 4'}
      />
      <text x="26" y="32" fontSize="9.5" fontWeight="600" fill="#334155">
        PAGAR KELILING ({pagarPct}%)
      </text>

      {/* Paving Yard Center */}
      <rect
        x="110"
        y="148"
        width="360"
        height="96"
        rx="2"
        fill={getFill(pavingPct)}
        stroke={getStroke(pavingPct)}
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <text x="290" y="192" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
        AREA PAVING BLOK HALAMAN
      </text>
      <text x="290" y="208" textAnchor="middle" fontSize="9.5" fill="#475569">
        153,0 m² · Progres {pavingPct}%
      </text>

      {/* Kelas 2 */}
      <rect
        x="40"
        y="48"
        width="125"
        height="78"
        fill={getFill(k2Pct)}
        stroke={getStroke(k2Pct)}
        strokeWidth="1.8"
      />
      <text x="102" y="80" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0F172A">
        REHAB KELAS 2
      </text>
      <text x="102" y="96" textAnchor="middle" fontSize="9" fill="#475569">
        7,5×7,0m · {k2Pct}%
      </text>

      {/* Kelas 3 */}
      <rect
        x="175"
        y="48"
        width="125"
        height="78"
        fill={getFill(k3Pct)}
        stroke={getStroke(k3Pct)}
        strokeWidth="1.8"
      />
      <text x="237" y="80" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0F172A">
        REHAB KELAS 3
      </text>
      <text x="237" y="96" textAnchor="middle" fontSize="9" fill="#475569">
        7,5×7,0m · {k3Pct}%
      </text>

      {/* Kelas 4 */}
      <rect
        x="310"
        y="48"
        width="125"
        height="78"
        fill={getFill(k4Pct)}
        stroke={getStroke(k4Pct)}
        strokeWidth="1.8"
      />
      <text x="372" y="80" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0F172A">
        REHAB KELAS 4
      </text>
      <text x="372" y="96" textAnchor="middle" fontSize="9" fill="#475569">
        7,5×7,0m · {k4Pct}%
      </text>

      {/* Ruang UKS (Pembangunan Baru) */}
      <rect
        x="456"
        y="48"
        width="106"
        height="92"
        fill={getFill(uksPct)}
        stroke={getStroke(uksPct)}
        strokeWidth="2"
      />
      <text x="509" y="86" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0F172A">
        RUANG UKS
      </text>
      <text x="509" y="101" textAnchor="middle" fontSize="9" fill="#475569">
        BARU 6×5m · {uksPct}%
      </text>

      {/* Toilet */}
      <rect
        x="484"
        y="162"
        width="78"
        height="82"
        fill={getFill(toiletPct)}
        stroke={getStroke(toiletPct)}
        strokeWidth="1.8"
      />
      <text x="523" y="198" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F172A">
        TOILET
      </text>
      <text x="523" y="213" textAnchor="middle" fontSize="9" fill="#475569">
        8×4m · {toiletPct}%
      </text>

      {/* Gate marker */}
      <rect x="34" y="176" width="60" height="36" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
      <text x="64" y="197" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#475569">
        GERBANG
      </text>
    </svg>
  );
}
