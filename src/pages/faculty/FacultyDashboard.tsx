import { motion } from 'framer-motion';
import { useFacultyDashboard } from '@/hooks/useFacultyDashboard';
import { useFacultyTickets } from '@/hooks/useFacultyTickets';
import { useAuthStore } from '@/store/authStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useNavigate } from 'react-router-dom';
import { Clock, BookOpen, AlertCircle, CalendarDays, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { TIME_SLOTS, WEEKDAYS } from '@/lib/timetable';
import { facultyGetTimetable } from '@/services/api';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };
const TODAY = format(new Date(), 'yyyy-MM-dd');

type YearFilter = 'all' | '1' | '2' | '3' | '4' | 'unknown';

function yearLabel(year?: number | null) {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  if (year === 4) return '4th Year';
  return '-';
}

export default function FacultyDashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { subjects, todaysSessions, sessionsBySubject, stats, isLoading, isError, errorMessage, refetchAll } = useFacultyDashboard();
  const { openTickets } = useFacultyTickets();
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');

  const { data: timetableData } = useQuery({
    queryKey: ['faculty-timetable'],
    queryFn: facultyGetTimetable,
    staleTime: 1000 * 60 * 5,
  });

  const filteredSubjects = useMemo(() => {
    if (yearFilter === 'all') return subjects;
    return subjects.filter((subject) => {
      const key = subject.year ? String(subject.year) : 'unknown';
      return key === yearFilter;
    });
  }, [subjects, yearFilter]);

  const timetableMap = useMemo(() => {
    const map = new Map<string, { title: string; room: string; subjectId: string; section?: 'A' | 'B' | 'C' | 'D' }>();
    const entries = timetableData?.entries || [];
    for (const entry of entries) {
      const subject = subjects.find((sub) => sub._id === entry.subjectId);
      map.set(`${entry.day}|${entry.slot}`, {
        title: `${entry.subjectCode} - ${entry.subjectName}`,
        room: entry.room || 'TBD',
        subjectId: entry.subjectId,
        section: subject?.section,
      });
    }
    return map;
  }, [timetableData, subjects]);

  const todayWeekday = useMemo(() => format(new Date(), 'EEEE'), []);

  const todayTimetableSessions = useMemo(() => {
    const entries = (timetableData?.entries || [])
      .filter((entry) => entry.day === todayWeekday)
      .sort((a, b) => TIME_SLOTS.indexOf(a.slot) - TIME_SLOTS.indexOf(b.slot));

    return entries.map((entry) => {
      const marked = todaysSessions.some((session) => session.subjectId === entry.subjectId && session.marked);
      const subject = subjects.find((sub) => sub._id === entry.subjectId);
      return {
        ...entry,
        marked,
        section: subject?.section,
      };
    });
  }, [timetableData, todayWeekday, todaysSessions, subjects]);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const firstName = user?.name?.split(' ')[0] ?? 'Faculty';
  const todayLabel = format(new Date(), 'EEEE');

  const getAttendanceColor = (value?: number | null) => {
    if (typeof value !== 'number') return 'text-muted-foreground';
    if (value >= 75) return 'text-green-600';
    if (value >= 65) return 'text-yellow-600';
    return 'text-red-600';
  };

  const sectionClass = (section?: 'A' | 'B' | 'C' | 'D') => {
    if (section === 'A') return 'bg-blue-50 border-blue-200 text-blue-700';
    if (section === 'B') return 'bg-purple-50 border-purple-200 text-purple-700';
    if (section === 'C') return 'bg-orange-50 border-orange-200 text-orange-700';
    if (section === 'D') return 'bg-green-50 border-green-200 text-green-700';
    return 'bg-muted border-border text-muted-foreground';
  };

  const formatSlotStart = (slot: string) => {
    const first = slot.split('-')[0] ?? '09:00';
    const [hourText, minuteText] = first.split(':');
    const hourNum = Number(hourText);
    const period = hourNum >= 12 ? 'PM' : 'AM';
    const normalizedHour = hourNum % 12 === 0 ? 12 : hourNum % 12;
    return `${normalizedHour}:${minuteText} ${period}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <PageHeader
        breadcrumb="Dashboard > Overview"
        title={`${greeting()}, ${firstName} 👋`}
        description="Department of CSE (Data Science) • 2025-26 SEM 2"
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load faculty dashboard"
              description={errorMessage ?? 'Please retry and check your network.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

      <motion.div variants={item} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 border-indigo-200">
          <CardContent className="p-4">
            <BookOpen className="h-5 w-5 text-indigo-700 mb-2" />
            <p className="text-2xl font-bold text-indigo-900">{stats.totalSubjects}</p>
            <p className="text-xs text-indigo-700">My Subjects</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
          <CardContent className="p-4">
            <Clock className="h-5 w-5 text-purple-700 mb-2" />
            <p className="text-2xl font-bold text-purple-900">{todayTimetableSessions.length}</p>
            <p className="text-xs text-purple-700">Today's Sessions</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-background to-secondary/30">
          <CardContent className="p-4">
            <CheckCircle2 className={cn('h-5 w-5 mb-2', getAttendanceColor(stats.avgAttendance))} />
            <p className={cn('text-2xl font-bold', getAttendanceColor(stats.avgAttendance))}>
              {typeof stats.avgAttendance === 'number' ? `${stats.avgAttendance}%` : '—'}
            </p>
            <p className="text-xs text-muted-foreground">Avg Attendance</p>
          </CardContent>
        </Card>
        <Card className={cn('bg-gradient-to-br border', openTickets.length > 0 ? 'from-orange-50 to-orange-100 border-orange-200' : 'from-muted/40 to-muted/60 border-border')}>
          <CardContent className="p-4">
            <AlertCircle className={cn('h-5 w-5 mb-2', openTickets.length > 0 ? 'text-orange-700' : 'text-muted-foreground')} />
            <p className={cn('text-2xl font-bold', openTickets.length > 0 ? 'text-orange-900' : 'text-foreground')}>{openTickets.length}</p>
            <p className={cn('text-xs', openTickets.length > 0 ? 'text-orange-700' : 'text-muted-foreground')}>Pending Helpdesk</p>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card className="border-purple-200 bg-gradient-to-br from-white to-purple-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">📅 Today's Sessions — {format(new Date(), 'EEEE, dd MMM')}</CardTitle>
          </CardHeader>
          <CardContent>
            {todayTimetableSessions.length === 0 ? (
              <EmptyState
                title="No sessions today"
                description="If this looks wrong, ask the HOD to update your timetable."
                icon={CalendarDays}
              />
            ) : (
              <div className="space-y-3">
                {todayTimetableSessions.map((session) => (
                  <div key={`${session.subjectId}-${session.slot}`} className="rounded-lg border border-border/80 bg-card p-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{formatSlotStart(session.slot)} • {session.subjectCode} - {session.subjectName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className={cn('text-[10px]', sectionClass(session.section))}>SEC {session.section ?? '-'}</Badge>
                          <span className="text-[11px] text-muted-foreground">{session.slot}</span>
                        </div>
                      </div>

                      {session.marked ? (
                        <Badge className="bg-green-600 hover:bg-green-600">✅ Marked</Badge>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-teal-600 hover:bg-teal-700"
                          onClick={() => navigate(`/faculty/attendance?subjectId=${session.subjectId}&subjectCode=${session.subjectCode}&date=${TODAY}`)}
                        >
                          Mark Attendance →
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card>
          <CardHeader className="pb-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold">
                <BookOpen className="h-4 w-4 inline mr-2" />
                My Subject Overview
              </CardTitle>
              <Select value={yearFilter} onValueChange={(value) => setYearFilter(value as YearFilter)}>
                <SelectTrigger className="w-[170px]"><SelectValue placeholder="All Years" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  <SelectItem value="1">1st Year</SelectItem>
                  <SelectItem value="2">2nd Year</SelectItem>
                  <SelectItem value="3">3rd Year</SelectItem>
                  <SelectItem value="4">4th Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredSubjects.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No subjects for selected year</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {filteredSubjects.map((sub) => {
                  const marked = Boolean(todaysSessions.find((session) => session.subjectId === sub._id)?.marked);
                  const sessionMeta = sessionsBySubject.find((entry) => entry.subjectId === sub._id);
                  const lastMarkedDate = sessionMeta?.lastMarkedDate;
                  const daysAgo = lastMarkedDate ? differenceInCalendarDays(new Date(), parseISO(lastMarkedDate)) : null;
                  return (
                    <Card key={sub._id} className="border-border/70">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex flex-wrap gap-2 items-center">
                          <Badge variant="outline" className="font-mono text-[10px]">{sub.code}</Badge>
                          <Badge variant="outline" className="text-[10px]">{yearLabel(sub.year)}</Badge>
                          <Badge variant="outline" className={cn('text-[10px]', sectionClass(sub.section))}>SEC {sub.section ?? '-'}</Badge>
                        </div>
                        <p className="font-semibold">{sub.name}</p>
                        <div className="text-xs text-muted-foreground flex flex-wrap gap-3">
                          <span>Students: {sub.enrolledCount ?? 0}</span>
                          <span className={getAttendanceColor(sub.avgAttendance)}>Avg: {typeof sub.avgAttendance === 'number' ? `${sub.avgAttendance}%` : '—'}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Last marked: {daysAgo === null ? 'No records yet' : daysAgo === 0 ? 'Today' : `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`}
                        </p>
                        <Button
                          size="sm"
                          variant={marked ? 'outline' : 'default'}
                          className={cn(marked && 'border-green-300 text-green-700')}
                          onClick={() => navigate(`/faculty/attendance?subjectId=${sub._id}&subjectCode=${sub.code}&date=${TODAY}`)}
                        >
                          {marked ? 'Review Attendance →' : 'Mark Attendance →'}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              <CalendarDays className="h-4 w-4 inline mr-2" />
              Weekly Timetable
            </CardTitle>
          </CardHeader>
          <CardContent>
            {timetableMap.size === 0 ? (
              <EmptyState
                title="Timetable not published"
                description="Check back once the HOD publishes the weekly timetable."
                icon={CalendarDays}
              />
            ) : (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[860px] border-separate border-spacing-1.5">
                  <thead>
                    <tr>
                      <th className="text-left text-xs font-semibold text-muted-foreground p-2">Time</th>
                      {WEEKDAYS.map((day) => (
                        <th key={day} className={cn('text-left text-xs font-semibold p-2', day === todayLabel ? 'text-primary' : 'text-muted-foreground')}>
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TIME_SLOTS.map((slot) => (
                      <tr key={slot}>
                        <td className="align-top p-2 text-xs font-medium text-muted-foreground whitespace-nowrap">{slot}</td>
                        {WEEKDAYS.map((day) => {
                          const cell = timetableMap.get(`${day}|${slot}`);
                          const isMarked = cell ? todaysSessions.some((session) => session.subjectId === cell.subjectId && session.marked) : false;
                          return (
                            <td key={`${day}-${slot}`} className="align-top p-1">
                              <div
                                className={cn(
                                  'rounded-md border p-2 min-h-[86px]',
                                  cell ? 'bg-card border-border' : 'bg-muted/30 border-border',
                                  day === todayLabel && 'ring-1 ring-primary/30 bg-primary/5'
                                )}
                              >
                                {cell ? (
                                  <>
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-xs font-semibold leading-tight">{cell.title}</p>
                                      {isMarked && <span className="text-green-600 text-xs font-bold">✓</span>}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                      <Badge variant="outline" className={cn('text-[10px]', sectionClass(cell.section))}>SEC {cell.section ?? '-'}</Badge>
                                      <p className="text-[11px] text-muted-foreground">Room {cell.room}</p>
                                    </div>
                                  </>
                                ) : (
                                  <p className="text-[11px] text-muted-foreground">Free</p>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
      </>
      )}
    </motion.div>
  );
}
