import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useStudentAttendance } from '@/hooks/useStudentAttendance';
import { useQuery } from '@tanstack/react-query';
import { studentGetSubjects } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

export default function StudentAttendance() {
  const {
    subjects,
    overallPercentage,
    atRiskSubjects,
    totalAttended,
    totalClasses,
    isLoading,
    isError,
    error: errorMessage,
    refetchAll,
  } = useStudentAttendance();

  const { data: subjectMeta = [] } = useQuery({
    queryKey: ['student-subjects'],
    queryFn: studentGetSubjects,
    staleTime: 1000 * 60 * 5,
  });

  const [filter, setFilter] = useState<'all' | 'safe' | 'warning' | 'critical'>('all');

  const riskPriority: Record<'critical' | 'warning' | 'safe', number> = {
    critical: 0,
    warning: 1,
    safe: 2,
  };

  const metaByCode = useMemo(() => {
    const map = new Map<string, (typeof subjectMeta)[number]>();
    for (const s of subjectMeta) map.set(s.code, s);
    return map;
  }, [subjectMeta]);

  const enhanced = useMemo(() => {
    return subjects.map((sub) => {
      const meta = metaByCode.get(sub.subjectCode);
      return {
        ...sub,
        facultyName: meta?.faculty?.[0]?.name ?? 'Faculty TBA',
        section: meta?.section ?? '-',
        yearLabel: meta?.year ? `${meta.year}nd Year`.replace('1nd', '1st').replace('3nd', '3rd').replace('4nd', '4th') : 'Year -',
      };
    });
  }, [subjects, metaByCode]);

  const filtered = (filter === 'all' ? enhanced : enhanced.filter((s) => s.riskLevel === filter))
    .slice()
    .sort((a, b) => {
      const pa = riskPriority[a.riskLevel as 'critical' | 'warning' | 'safe'];
      const pb = riskPriority[b.riskLevel as 'critical' | 'warning' | 'safe'];
      if (pa !== pb) return pa - pb;
      return a.percentage - b.percentage;
    });

  const counts = useMemo(() => {
    const safe = enhanced.filter((s) => s.riskLevel === 'safe').length;
    const warning = enhanced.filter((s) => s.riskLevel === 'warning').length;
    const critical = enhanced.filter((s) => s.riskLevel === 'critical').length;
    return { safe, warning, critical };
  }, [enhanced]);

  const progressClass = (pct: number) => {
    if (pct >= 75) return 'bg-green-500';
    if (pct >= 65) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const progressTextClass = (pct: number) => {
    if (pct >= 75) return 'text-green-700';
    if (pct >= 65) return 'text-yellow-700';
    return 'text-red-700';
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumb="Student > Attendance"
          title="Attendance History"
          description="Subject-wise attendance breakdown"
        />
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load attendance"
              description={errorMessage ?? 'Please retry to fetch your latest attendance summary.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        breadcrumb="Student > Attendance"
        title="Attendance History"
        description="Subject-wise attendance breakdown"
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card><CardContent className="p-4"><p className={cn('text-2xl font-bold', overallPercentage >= 75 ? 'text-green-600' : 'text-red-600')}>{overallPercentage}%</p><p className="text-xs text-muted-foreground">Overall%</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-2xl font-bold">{totalAttended}</p><p className="text-xs text-muted-foreground">Classes Attended</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-2xl font-bold">{totalClasses}</p><p className="text-xs text-muted-foreground">Total Classes</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className={cn('text-2xl font-bold', atRiskSubjects.length > 0 ? 'text-red-600' : 'text-green-600')}>{atRiskSubjects.length}</p><p className="text-xs text-muted-foreground">At-Risk Subjects</p></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          { key: 'all', label: `All (${enhanced.length})` },
          { key: 'safe', label: `🟢 Safe (${counts.safe})` },
          { key: 'warning', label: `🟡 Warning (${counts.warning})` },
          { key: 'critical', label: `🔴 Critical (${counts.critical})` },
        ] as const).map((f) => (
          <Button
            key={f.key}
            size="sm"
            variant="outline"
            onClick={() => setFilter(f.key)}
            className={cn(
              'rounded-full px-4',
              filter === f.key
                ? 'bg-teal-600 text-white border-teal-600 font-bold hover:bg-teal-700 hover:text-white'
                : 'bg-muted text-muted-foreground border-border font-normal hover:bg-muted/80'
            )}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">{filtered.length} Subject{filtered.length !== 1 ? 's' : ''}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">No subjects match this filter</div>
          ) : (
            filtered.map((sub) => (
              <div key={sub.subjectId} className="rounded-lg border border-border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{sub.subjectCode} • {sub.subjectName}</p>
                    <p className="text-xs text-muted-foreground">{sub.facultyName} • {sub.yearLabel} SEC {sub.section}</p>
                  </div>
                  <span className={cn(
                    'text-[11px] px-2 py-0.5 rounded-full border',
                    sub.riskLevel === 'safe' && 'bg-green-50 border-green-200 text-green-700',
                    sub.riskLevel === 'warning' && 'bg-yellow-50 border-yellow-200 text-yellow-700',
                    sub.riskLevel === 'critical' && 'bg-red-50 border-red-200 text-red-700'
                  )}>
                    {sub.riskLevel}
                  </span>
                </div>

                <p className="text-sm mt-3">{sub.attended}/{sub.total} classes attended</p>
                <div className="h-2 rounded-full bg-secondary mt-2 overflow-hidden">
                  <div className={cn('h-2 rounded-full', progressClass(sub.percentage))} style={{ width: `${sub.percentage}%` }} />
                </div>
                <p className={cn('text-sm font-semibold mt-1', progressTextClass(sub.percentage))}>{sub.percentage}%</p>

                <div className="mt-2 text-xs">
                  {(() => {
                    const needToReach75 = Math.max(0, Math.ceil((0.75 * sub.total - sub.attended) / 0.25));
                    const canSkipSafely = Math.max(0, Math.floor((sub.attended - 0.75 * sub.total) / 0.75));
                    return (
                      <div className="rounded-md border border-border/70 bg-muted/30 p-2.5 space-y-1">
                        <p className={cn('font-semibold', sub.percentage >= 75 ? 'text-green-700' : sub.percentage >= 65 ? 'text-yellow-700' : 'text-red-700')}>
                          {sub.percentage >= 75
                            ? `Can skip ${canSkipSafely} more classes safely`
                            : `Need ${needToReach75} more classes to reach 75%`}
                        </p>
                        <p className="text-muted-foreground">You can afford to miss {canSkipSafely} classes</p>
                      </div>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
