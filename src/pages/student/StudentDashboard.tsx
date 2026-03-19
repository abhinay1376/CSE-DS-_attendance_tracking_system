import { motion } from 'framer-motion';
import { useStudentAttendance } from '@/hooks/useStudentAttendance';
import { useAuthStore } from '@/store/authStore';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CalendarDays, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { studentGetSubjects, studentGetTimetable } from '@/services/api';
import { TIME_SLOTS, WEEKDAYS } from '@/lib/timetable';
import { format } from 'date-fns';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

function ringColor(pct: number): string {
  if (pct >= 80) return 'hsl(var(--success))';
  if (pct >= 75) return '#ca8a04';
  return 'hsl(var(--destructive))';
}

function parseSlot(slot: string) {
  const [start, end] = slot.split('-');
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return {
    startMin: sh * 60 + sm,
    endMin: eh * 60 + em,
  };
}

function subjectColor(code: string) {
  const palette = [
    'border-l-blue-500 bg-blue-50/40',
    'border-l-purple-500 bg-purple-50/40',
    'border-l-emerald-500 bg-emerald-50/40',
    'border-l-orange-500 bg-orange-50/40',
  ];
  let hash = 0;
  for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) % palette.length;
  return palette[hash];
}

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const {
    subjects,
    overallPercentage,
    totalAttended,
    totalClasses,
    isLoading,
    error,
  } = useStudentAttendance();

  const { data: timetableData } = useQuery({
    queryKey: ['student-timetable'],
    queryFn: studentGetTimetable,
    staleTime: 1000 * 60 * 5,
  });

  const { data: subjectMeta = [] } = useQuery({
    queryKey: ['student-subjects'],
    queryFn: studentGetSubjects,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const metaByCode = useMemo(() => {
    const map = new Map<string, (typeof subjectMeta)[number]>();
    for (const s of subjectMeta) map.set(s.code, s);
    return map;
  }, [subjectMeta]);

  const enhancedSubjects = useMemo(() => {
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

  const counts = useMemo(() => {
    const safe = enhancedSubjects.filter((s) => s.riskLevel === 'safe').length;
    const warning = enhancedSubjects.filter((s) => s.riskLevel === 'warning').length;
    const critical = enhancedSubjects.filter((s) => s.riskLevel === 'critical').length;
    return { safe, warning, critical };
  }, [enhancedSubjects]);

  const timetableMap = useMemo(() => {
    const map = new Map<string, { title: string; room: string; subjectCode: string }>();
    const entries = timetableData?.entries || [];
    for (const entry of entries) {
      map.set(`${entry.day}|${entry.slot}`, {
        title: `${entry.subjectCode} - ${entry.subjectName}`,
        room: entry.room || 'TBD',
        subjectCode: entry.subjectCode,
      });
    }
    return map;
  }, [timetableData]);

  const dayWiseTimetable = useMemo(() => {
    return WEEKDAYS.map((day) => ({
      day,
      slots: TIME_SLOTS.map((slot) => ({
        slot,
        cell: timetableMap.get(`${day}|${slot}`),
      })),
    }));
  }, [timetableMap]);

  const todayLabel = format(new Date(), 'EEEE');
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

  const hero = useMemo(() => {
    if (counts.critical > 0) {
      return {
        className: 'border-red-200 bg-red-50 text-red-900',
        title: `🚨 You're at risk in ${counts.critical} subject${counts.critical === 1 ? '' : 's'}. Attend classes to avoid shortage.`,
      };
    }
    if (counts.warning > 0) {
      return {
        className: 'border-yellow-200 bg-yellow-50 text-yellow-900',
        title: `⚠️ ${counts.warning} subject${counts.warning === 1 ? '' : 's'} need attention to stay above 75%`,
      };
    }
    return {
      className: 'border-green-200 bg-green-50 text-green-900',
      title: "🎉 Great work! You're on track in all subjects.",
    };
  }, [counts]);

  const circumference = 2 * Math.PI * 74;
  const dashOffset = circumference - (overallPercentage / 100) * circumference;
  const firstName = user?.name?.split(' ')[0] ?? 'Student';

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <PageHeader
        breadcrumb="Dashboard > Overview"
        title={`Welcome back, ${firstName}! 👋`}
        description="2025-26 SEM 2 • 2nd Year • Section A"
      />

      {error ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load attendance summary"
              description={error}
              onRetry={() => {
                window.location.reload();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

      <motion.div variants={item}>
        <Card className={cn('border', hero.className)}>
          <CardContent className="p-4">
            <p className="text-sm font-semibold">{hero.title}</p>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card>
          <CardContent className="p-6 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-center">
            <div className="relative mx-auto">
              <svg width="180" height="180" className="-rotate-90">
                <circle cx="90" cy="90" r="74" fill="none" stroke="hsl(var(--secondary))" strokeWidth="14" />
                <circle
                  cx="90"
                  cy="90"
                  r="74"
                  fill="none"
                  stroke={ringColor(overallPercentage)}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={cn('text-4xl font-extrabold', overallPercentage >= 75 ? 'text-green-600' : 'text-red-600')}>
                  {overallPercentage}%
                </span>
                <span className="text-xs text-muted-foreground">Overall</span>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{totalAttended} of {totalClasses} classes attended</p>
              <div className="grid sm:grid-cols-3 gap-2 text-sm">
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2">✅ Safe subjects: <span className="font-bold">{counts.safe}</span></div>
                <div className="rounded-md border border-yellow-200 bg-yellow-50 px-3 py-2">⚠️ Warning: <span className="font-bold">{counts.warning}</span></div>
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2">🚨 Critical: <span className="font-bold">{counts.critical}</span></div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <h2 className="text-sm font-semibold mb-3">Subject-wise Attendance</h2>
        {enhancedSubjects.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground text-sm">No subjects enrolled yet</CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {enhancedSubjects.map((sub) => {
              const riskBorder = sub.riskLevel === 'critical' ? 'border-red-300' : sub.riskLevel === 'warning' ? 'border-yellow-300' : 'border-green-300';
              return (
                <Card key={sub.subjectId} className={cn('border-2', riskBorder)}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-xs">{sub.subjectCode}</p>
                      <span className={cn(
                        'text-[11px] px-2 py-0.5 rounded-full border',
                        sub.riskLevel === 'safe' && 'bg-green-50 border-green-200 text-green-700',
                        sub.riskLevel === 'warning' && 'bg-yellow-50 border-yellow-200 text-yellow-700',
                        sub.riskLevel === 'critical' && 'bg-red-50 border-red-200 text-red-700'
                      )}>
                        {sub.riskLevel === 'safe' ? 'Safe' : sub.riskLevel === 'warning' ? 'Warning ⚠️' : 'Critical 🚨'}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{sub.subjectName}</p>
                      <p className="text-xs text-muted-foreground">{sub.facultyName} • SEC {sub.section}</p>
                    </div>

                    <div>
                      <div className="h-2 rounded bg-secondary overflow-hidden">
                        <div
                          className={cn('h-2 rounded', sub.riskLevel === 'safe' ? 'bg-green-500' : sub.riskLevel === 'warning' ? 'bg-yellow-500' : 'bg-red-500')}
                          style={{ width: `${sub.percentage}%` }}
                        />
                      </div>
                      <p className="text-xs mt-1">{sub.percentage}%</p>
                      <p className="text-[11px] text-muted-foreground">{sub.attended} attended / {sub.total} total</p>
                    </div>

                    <div className="text-[11px]">
                      {sub.riskLevel === 'safe' ? (
                        <p className="text-green-700">Can skip {sub.canSkip} more classes safely</p>
                      ) : sub.riskLevel === 'warning' ? (
                        <p className="text-yellow-700">⚠️ Need {sub.classesNeeded} more classes to reach 75%</p>
                      ) : (
                        <p className="text-red-700">🚨 Need {sub.classesNeeded} more classes urgently</p>
                      )}
                      <p className="text-muted-foreground">Can skip: {sub.canSkip} classes</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </motion.div>

      <motion.div variants={item}>
        <h2 className="text-sm font-semibold mb-3">Weekly Timetable</h2>
        <Card>
          <CardContent className="p-4">
            {timetableMap.size === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-sm">Timetable not available yet.</div>
            ) : (
              <>
                <div className="md:hidden space-y-3">
                  {dayWiseTimetable.map((dayRow) => (
                    <div key={dayRow.day} className={cn('rounded-lg border bg-card p-3', dayRow.day === todayLabel && 'border-teal-400 bg-teal-50/50')}>
                      <p className={cn('text-xs font-semibold text-muted-foreground mb-2', dayRow.day === todayLabel && 'text-teal-700')}>{dayRow.day}</p>
                      <div className="space-y-2">
                        {dayRow.slots.map(({ slot, cell }) => {
                          const range = parseSlot(slot);
                          const isCurrent = dayRow.day === todayLabel && nowMin >= range.startMin && nowMin <= range.endMin;
                          return (
                            <div key={`${dayRow.day}-${slot}`} className={cn('rounded-md border p-2', cell ? cn('border-l-4', subjectColor(cell.subjectCode)) : 'bg-muted/30 border-border')}>
                              <div className="flex items-center justify-between">
                                <p className="text-[11px] font-medium text-muted-foreground">{slot}</p>
                                {isCurrent && <span className="h-2.5 w-2.5 rounded-full bg-teal-500 animate-pulse" />}
                              </div>
                              {cell ? (
                                <>
                                  <p className="text-xs font-semibold mt-1">{cell.title}</p>
                                  <p className="text-[11px] text-muted-foreground">Room {cell.room}</p>
                                </>
                              ) : (
                                <p className="text-[11px] text-muted-foreground mt-1">Free</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[780px] border-separate border-spacing-1">
                    <thead>
                      <tr>
                        <th className="text-left text-xs font-semibold text-muted-foreground p-2">Time</th>
                        {WEEKDAYS.map((day) => (
                          <th key={day} className={cn('text-left text-xs font-semibold text-muted-foreground p-2', day === todayLabel && 'bg-teal-100 text-teal-800 rounded')}>{day}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {TIME_SLOTS.map((slot) => {
                        const range = parseSlot(slot);
                        return (
                          <tr key={slot}>
                            <td className="align-top p-2 text-xs font-medium text-muted-foreground whitespace-nowrap">{slot}</td>
                            {WEEKDAYS.map((day) => {
                              const cell = timetableMap.get(`${day}|${slot}`);
                              const isCurrent = day === todayLabel && nowMin >= range.startMin && nowMin <= range.endMin;
                              return (
                                <td key={`${day}-${slot}`} className="align-top p-1">
                                  <div className={cn(
                                    'rounded-md border p-2 min-h-[64px]',
                                    cell ? cn('border-l-4', subjectColor(cell.subjectCode)) : 'bg-muted/30 border-border',
                                    day === todayLabel && 'bg-teal-50/50 border-teal-200'
                                  )}>
                                    <div className="flex items-center justify-between">
                                      {cell ? <p className="text-xs font-semibold leading-tight">{cell.title}</p> : <p className="text-[11px] text-muted-foreground">Free</p>}
                                      {isCurrent && <span className="h-2.5 w-2.5 rounded-full bg-teal-500 animate-pulse" />}
                                    </div>
                                    {cell && <p className="text-[11px] text-muted-foreground mt-1">Room {cell.room}</p>}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
      </>
      )}
    </motion.div>
  );
}
