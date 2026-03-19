import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useFacultyDashboard } from '@/hooks/useFacultyDashboard';
import { useQuery } from '@tanstack/react-query';
import { facultyGetAttendanceSessions, facultyGetStudents } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

type RangeFilter = '7' | '30' | 'all';

type StudentBreakdownRow = {
  regNo: string;
  name: string;
  section: string;
  totalSessions: number;
  present: number;
  absent: number;
  percentage: number;
  risk: 'safe' | 'warning' | 'critical' | 'no-data';
  trend: string;
};

function getAttendanceColor(pct: number) {
  if (pct >= 75) return 'text-green-600';
  if (pct >= 65) return 'text-yellow-600';
  return 'text-red-600';
}

function getAttendanceFill(pct: number) {
  if (pct >= 75) return '#16a34a';
  if (pct >= 65) return '#ca8a04';
  return '#dc2626';
}

function getRiskLabel(pct: number) {
  if (pct >= 75) return 'safe' as const;
  if (pct >= 65) return 'warning' as const;
  return 'critical' as const;
}

function trendLabel(value: number) {
  if (value >= 75) return 'Stable';
  if (value >= 65) return 'Needs watch';
  return 'Declining';
}

export default function FacultyReports() {
  const {
    subjects,
    isLoading: subjectsLoading,
    isError: dashboardError,
    errorMessage: dashboardErrorMessage,
    refetchAll,
  } = useFacultyDashboard();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>('7');

  const selectedSubject = subjects.find((s) => s._id === selectedSubjectId) ?? subjects[0] ?? null;
  const activeId = selectedSubjectId ?? selectedSubject?._id ?? null;

  const { data: sessions = [], isLoading: sessionsLoading, isError: sessionsError } = useQuery({
    queryKey: ['faculty-sessions', activeId],
    queryFn: () => facultyGetAttendanceSessions(activeId!),
    enabled: !!activeId,
    staleTime: 5 * 60 * 1000,
  });

  const { data: rawStudents = [], isLoading: studentsLoading, isError: studentsError } = useQuery({
    queryKey: ['faculty-report-students', selectedSubject?.code],
    queryFn: () => facultyGetStudents(selectedSubject!.code),
    enabled: !!selectedSubject?.code,
    staleTime: 5 * 60 * 1000,
  });

  const filteredSessions = useMemo(() => {
    if (rangeFilter === 'all') return sessions;
    const days = Number(rangeFilter);
    return sessions.slice(-days);
  }, [sessions, rangeFilter]);

  const chartData = useMemo(() => {
    return filteredSessions.map((session) => {
      const total = session.presentCount + session.absentCount;
      const percentage = total > 0 ? Math.round((session.presentCount / total) * 100) : 0;
      return {
        rawDate: session.date,
        date: session.date.slice(5),
        present: session.presentCount,
        absent: session.absentCount,
        total,
        percentage,
      };
    });
  }, [filteredSessions]);

  const totalPresent = filteredSessions.reduce((a, s) => a + s.presentCount, 0);
  const totalAbsent = filteredSessions.reduce((a, s) => a + s.absentCount, 0);
  const totalSessions = filteredSessions.length;
  const overallRate = totalPresent + totalAbsent > 0 ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100) : 0;

  const studentRows = useMemo<StudentBreakdownRow[]>(() => {
    return rawStudents.map((student) => {
      const dynamic = student as unknown as {
        present?: number;
        absent?: number;
        totalSessions?: number;
        percentage?: number;
        attendancePercentage?: number;
        trend?: string;
      };

      const total = dynamic.totalSessions ?? totalSessions;
      const present = dynamic.present ?? Math.round(((dynamic.percentage ?? dynamic.attendancePercentage ?? 0) / 100) * Math.max(total, 0));
      const absent = dynamic.absent ?? Math.max(total - present, 0);
      const percentage =
        dynamic.percentage ??
        dynamic.attendancePercentage ??
        (total > 0 ? Math.round((present / total) * 100) : 0);

      const risk = total === 0 ? 'no-data' : getRiskLabel(percentage);

      return {
        regNo: student.regNo || '-',
        name: student.name || '-',
        section: student.section || '-',
        totalSessions: total,
        present,
        absent,
        percentage,
        risk,
        trend: dynamic.trend ?? trendLabel(percentage),
      };
    });
  }, [rawStudents, totalSessions]);

  const atRiskCount = studentRows.filter((row) => row.risk === 'warning' || row.risk === 'critical').length;

  const handleExport = () => {
    if (!selectedSubject) {
      toast.error('Select a subject first');
      return;
    }

    if (studentRows.length === 0) {
      toast.error('No student rows to export');
      return;
    }

    const data = studentRows.map((s) => ({
      'Reg No': s.regNo,
      Name: s.name,
      Section: s.section,
      'Total Sessions': s.totalSessions,
      Present: s.present,
      Absent: s.absent,
      'Attendance %': `${s.percentage}%`,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
    XLSX.writeFile(wb, `${selectedSubject.code}_attendance_report.xlsx`);
    toast.success('Attendance report downloaded');
  };

  if (subjectsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const reportsError = dashboardError || sessionsError || studentsError;

  if (reportsError) {
    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumb="Faculty > Reports"
          title="Reports"
          description="Attendance analytics per subject"
        />
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load reports"
              description={dashboardErrorMessage ?? 'Please retry to fetch latest attendance analytics.'}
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
        breadcrumb="Faculty > Reports"
        title="Reports"
        description="Attendance analytics per subject"
        actions={
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1" /> Export XLSX
          </Button>
        }
      />

      {subjects.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No subjects assigned"
              description="Your subjects will appear here once HOD assigns them."
              icon={Download}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="md:hidden overflow-x-auto pb-1">
            <div className="flex gap-2 min-w-max">
              {subjects.map((sub) => (
                <Button
                  key={sub._id}
                  size="sm"
                  variant={(selectedSubjectId ?? subjects[0]?._id) === sub._id ? 'default' : 'outline'}
                  onClick={() => setSelectedSubjectId(sub._id)}
                  className="h-10 px-4"
                >
                  {sub.code}
                </Button>
              ))}
            </div>
          </div>

          <div className="hidden md:block">
            <Tabs value={selectedSubjectId ?? subjects[0]?._id ?? ''} onValueChange={setSelectedSubjectId}>
              <TabsList className="w-full justify-start overflow-x-auto">
                {subjects.map((sub) => (
                  <TabsTrigger key={sub._id} value={sub._id} className="min-w-[110px]">
                    {sub.code}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <Card>
            <CardContent className="p-3 flex flex-wrap gap-2 items-center">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mr-2">Range</span>
              <Button size="sm" variant={rangeFilter === '7' ? 'default' : 'outline'} onClick={() => setRangeFilter('7')}>Last 7 days</Button>
              <Button size="sm" variant={rangeFilter === '30' ? 'default' : 'outline'} onClick={() => setRangeFilter('30')}>Last 30 days</Button>
              <Button size="sm" variant={rangeFilter === 'all' ? 'default' : 'outline'} onClick={() => setRangeFilter('all')}>All</Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Card><CardContent className="p-4 text-center"><p className={cn('text-2xl font-bold', getAttendanceColor(overallRate))}>{overallRate}%</p><p className="text-xs text-muted-foreground">Overall%</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold">{totalSessions}</p><p className="text-xs text-muted-foreground">Total Sessions</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-green-600">{totalPresent}</p><p className="text-xs text-muted-foreground">Total Present</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-red-600">{totalAbsent}</p><p className="text-xs text-muted-foreground">Total Absent</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-amber-600">{atRiskCount}</p><p className="text-xs text-muted-foreground">Students At-Risk</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">{selectedSubject?.name ?? 'Subject'} — Session-wise Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              {sessionsLoading ? (
                <Skeleton className="h-72 w-full" />
              ) : filteredSessions.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">No sessions recorded for this range</div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" fontSize={10} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                      <YAxis fontSize={12} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                      <Tooltip
                        contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                        formatter={(value: number) => `${value}%`}
                        labelFormatter={(_label, payload) => {
                          const row = payload?.[0]?.payload as { rawDate?: string; present?: number; absent?: number } | undefined;
                          if (!row) return 'Session';
                          return `${row.rawDate} • Present ${row.present ?? 0} • Absent ${row.absent ?? 0}`;
                        }}
                      />
                      <Bar dataKey="percentage" radius={[4, 4, 0, 0]} name="Attendance %">
                        {chartData.map((entry) => (
                          <Cell key={entry.rawDate} fill={getAttendanceFill(entry.percentage)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Student Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {studentsLoading ? (
                <div className="p-4 space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}
                </div>
              ) : studentRows.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No students found for this subject.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-3 font-semibold">RegNo</th>
                      <th className="text-left p-3 font-semibold">Name</th>
                      <th className="text-left p-3 font-semibold">Section</th>
                      <th className="text-right p-3 font-semibold">Present</th>
                      <th className="text-right p-3 font-semibold">Total</th>
                      <th className="text-right p-3 font-semibold">%</th>
                      <th className="text-left p-3 font-semibold">Risk</th>
                      <th className="text-left p-3 font-semibold">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentRows.map((row) => (
                      <tr key={row.regNo + row.name} className="border-b border-border/50 last:border-0">
                        <td className="p-3 font-mono text-xs">{row.regNo}</td>
                        <td className="p-3 font-medium">{row.name}</td>
                        <td className="p-3">SEC {row.section}</td>
                        <td className="p-3 text-right">{row.present}</td>
                        <td className="p-3 text-right">{row.totalSessions}</td>
                        <td className={cn('p-3 text-right font-semibold', getAttendanceColor(row.percentage))}>{row.percentage}%</td>
                        <td className="p-3">
                          <span className={cn(
                            'text-[11px] px-2 py-0.5 rounded-full border',
                            row.risk === 'safe' && 'border-green-300 text-green-700 bg-green-50',
                            row.risk === 'warning' && 'border-yellow-300 text-yellow-700 bg-yellow-50',
                            row.risk === 'critical' && 'border-red-300 text-red-700 bg-red-50',
                            row.risk === 'no-data' && 'border-border text-muted-foreground bg-muted/30'
                          )}>
                            {row.risk}
                          </span>
                        </td>
                        <td className="p-3 text-muted-foreground">{row.trend}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </motion.div>
  );
}
