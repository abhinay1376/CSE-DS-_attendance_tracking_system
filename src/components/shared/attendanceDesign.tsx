import { cn } from '@/lib/utils';

export type RiskLevel = 'safe' | 'warning' | 'critical' | 'no-data';

export const getAttendanceColor = (pct: number) =>
  pct >= 75 ? 'text-green-600' : pct >= 65 ? 'text-yellow-600' : 'text-red-600';

export const getAttendanceBg = (pct: number) =>
  pct >= 75 ? 'bg-green-50 border-green-200' : pct >= 65 ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200';

export const getAttendanceBar = (pct: number) =>
  pct >= 75 ? 'bg-green-500' : pct >= 65 ? 'bg-yellow-500' : 'bg-red-500';

export const getRisk = (pct: number | null): RiskLevel =>
  pct === null ? 'no-data' : pct >= 75 ? 'safe' : pct >= 65 ? 'warning' : 'critical';

const riskConfig: Record<RiskLevel, { label: string; className: string }> = {
  safe: { label: 'Safe', className: 'bg-green-100 text-green-700 border-green-200' },
  warning: { label: 'Warning', className: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  critical: { label: 'Critical', className: 'bg-red-100 text-red-700 border-red-200' },
  'no-data': { label: 'No Data', className: 'bg-gray-100 text-gray-500 border-gray-200' },
};

export function RiskBadge({ pct, className }: { pct: number | null; className?: string }) {
  const risk = getRisk(pct);
  return (
    <span
      className={cn(
        'text-xs px-2 py-1 rounded-full border font-medium whitespace-nowrap',
        riskConfig[risk].className,
        className
      )}
    >
      {riskConfig[risk].label}
    </span>
  );
}

export function AttendanceBar({ percentage }: { percentage: number }) {
  const width = Math.max(0, Math.min(100, percentage));
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
        <div className={cn('h-2 rounded-full transition-all', getAttendanceBar(percentage))} style={{ width: `${width}%` }} />
      </div>
      <span className={cn('text-sm font-medium w-12 text-right', getAttendanceColor(percentage))}>{percentage}%</span>
    </div>
  );
}

export function calcClassesNeeded(attended: number, total: number) {
  const needed = Math.ceil((0.75 * total - attended) / 0.25);
  const canSkip = Math.floor((attended - 0.75 * total) / 0.75);

  return {
    needed: Math.max(0, needed),
    canSkip: Math.max(0, canSkip),
  };
}

export function sectionBadgeClass(section?: 'A' | 'B' | 'C' | 'D') {
  if (section === 'A') return 'bg-blue-100 text-blue-700 border-blue-200';
  if (section === 'B') return 'bg-purple-100 text-purple-700 border-purple-200';
  if (section === 'C') return 'bg-orange-100 text-orange-700 border-orange-200';
  if (section === 'D') return 'bg-green-100 text-green-700 border-green-200';
  return 'bg-gray-100 text-gray-500 border-gray-200';
}
