import { useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMarkAttendance } from '@/hooks/useMarkAttendance';
import { useFacultyDashboard } from '@/hooks/useFacultyDashboard';
import { useAuthStore } from '@/store/authStore';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, CheckCircle2, XCircle, UserCheck, UserX, Save, RotateCcw, AlertTriangle, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { facultyGetAttendanceSessions } from '@/services/api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { notifyWarning } from '@/lib/notify';
import { EmptyState } from '@/components/shared/EmptyState';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const TODAY = format(new Date(), 'yyyy-MM-dd');
type YearFilter = 'all' | '1' | '2' | '3' | '4' | 'unknown';
type StatusFilter = 'all' | 'present' | 'absent' | 'unmarked';

function deriveCurrentYear(student: { regNo: string; email: string; currentYear?: number | null }) {
  if (student.currentYear && student.currentYear >= 1 && student.currentYear <= 4) {
    return student.currentYear;
  }

  const source = (student.regNo || student.email.split('@')[0] || '').trim();
  const match = source.match(/^(\d{2})/);
  if (!match) return null;

  const admissionYear = 2000 + Number(match[1]);
  const currentYear = new Date().getFullYear() - admissionYear + 1;
  if (currentYear < 1 || currentYear > 4) return null;

  return currentYear;
}

function toYearLabel(year: number | null) {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  if (year === 4) return '4th Year';
  return '-';
}

export default function MarkAttendance() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    subjects,
    isLoading: subjectsLoading,
    isError: subjectsError,
    errorMessage: subjectsErrorMessage,
    refetchAll,
  } = useFacultyDashboard();

  const paramSubjectId = searchParams.get('subjectId') ?? '';
  const paramSubjectCode = searchParams.get('subjectCode') ?? '';
  const paramDate = searchParams.get('date') ?? TODAY;

  const [selectedSubjectId, setSelectedSubjectId] = useState(paramSubjectId);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(paramSubjectCode);
  const [selectedDate, setSelectedDate] = useState(paramDate > TODAY ? TODAY : paramDate);

  const selectedSubject = subjects.find((s) => s._id === selectedSubjectId);
  const selectedSection = selectedSubject?.section;

  const {
    students,
    attendance,
    setStatus,
    markAll,
    presentCount,
    absentCount,
    unmarkedCount,
    markedCount,
    isLoading,
    isSubmitting,
    submit,
  } = useMarkAttendance(selectedSubjectId, selectedSubjectCode, selectedDate, selectedSection, user?.email);

  const { data: sessions = [] } = useQuery({
    queryKey: ['faculty-sessions', selectedSubjectId],
    queryFn: () => facultyGetAttendanceSessions(selectedSubjectId),
    enabled: !!selectedSubjectId,
    staleTime: 1000 * 60,
  });

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<'present' | 'absent' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const hasExistingSession = useMemo(
    () => sessions.some((session) => session.date === selectedDate),
    [sessions, selectedDate]
  );
  const isFutureDate = selectedDate > TODAY;
  const totalCount = students.length;
  const stepState = {
    subject: !!selectedSubjectId,
    date: !!selectedDate,
    mark: totalCount > 0,
  };

  const studentsWithYear = useMemo(() => {
    return students.map((student) => {
      const currentYear = deriveCurrentYear(student);
      return {
        ...student,
        currentYear,
        currentYearLabel: student.currentYearLabel ?? toYearLabel(currentYear),
      };
    });
  }, [students]);

  const yearCounts = useMemo(() => {
    const counts = { '1': 0, '2': 0, '3': 0, '4': 0, unknown: 0 };
    for (const student of studentsWithYear) {
      const key = student.currentYear ? String(student.currentYear) : 'unknown';
      if (key === '1' || key === '2' || key === '3' || key === '4') counts[key] += 1;
      else counts.unknown += 1;
    }
    return counts;
  }, [studentsWithYear]);

  const filtered = useMemo(() => {
    let result = studentsWithYear;

    if (yearFilter !== 'all') {
      result = result.filter((student) => {
        const key = student.currentYear ? String(student.currentYear) : 'unknown';
        return key === yearFilter;
      });
    }

    if (statusFilter !== 'all') {
      result = result.filter((student) => {
        const status = attendance[student._id]?.status ?? 'unmarked';
        return status === statusFilter;
      });
    }

    if (!search) return result;

    const q = search.toLowerCase();
    return result.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.regNo.toLowerCase().includes(q) ||
        (s.rollNo ?? '').toLowerCase().includes(q) ||
        (s.currentYearLabel ?? '').toLowerCase().includes(q)
    );
  }, [search, studentsWithYear, yearFilter, statusFilter, attendance]);

  const progressPct = totalCount > 0 ? Math.round((markedCount / totalCount) * 100) : 0;

  const handleSubmit = useCallback(async () => {
    setConfirmOpen(false);
    if (isFutureDate || unmarkedCount > 0) return;
    await submit();
    if (selectedSubjectId) {
      void qc.invalidateQueries({ queryKey: ['faculty-sessions', selectedSubjectId] });
    }
    setSubmitted(true);
  }, [submit, selectedSubjectId, isFutureDate, qc, unmarkedCount]);

  const handleReset = useCallback(() => {
    setSubmitted(false);
    setSelectedSubjectId('');
    setSelectedSubjectCode('');
    setSearchParams({});
  }, [setSearchParams]);

  const handleSubjectSelect = (subjectId: string) => {
    const sub = subjects.find((s) => s._id === subjectId);
    if (!sub) return;
    setSelectedSubjectId(sub._id);
    setSelectedSubjectCode(sub.code);
    setSearchParams({ subjectId: sub._id, subjectCode: sub.code, date: selectedDate });
    setSubmitted(false);
  };

  const handleDateChange = (value: string) => {
    if (value > TODAY) {
      setSelectedDate(TODAY);
      notifyWarning('Future date blocked', 'Please choose today or an earlier date.');
      return;
    }

    setSelectedDate(value);
    if (selectedSubjectId) {
      setSearchParams({ subjectId: selectedSubjectId, subjectCode: selectedSubjectCode, date: value });
    }
    setSubmitted(false);
  };

  const getAttendanceColor = (value?: number | null) => {
    if (typeof value !== 'number') return 'text-muted-foreground';
    if (value >= 75) return 'text-green-600';
    if (value >= 65) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getAttendanceProgressClass = (value?: number | null) => {
    if (typeof value !== 'number') return 'bg-muted';
    if (value >= 75) return 'bg-green-500';
    if (value >= 65) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  if (subjectsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-2 gap-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}
        </div>
      </div>
    );
  }

  if (subjectsError) {
    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumb="Faculty > Mark Attendance"
          title="Mark Attendance"
          description="Record subject-wise attendance sessions"
        />
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load subjects"
              description={subjectsErrorMessage ?? 'Try reloading your dashboard data and continue marking attendance.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="p-10 text-center max-w-xl mx-auto">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}>
              <CheckCircle2 className="h-16 w-16 text-success mx-auto mb-4" />
            </motion.div>
            <h2 className="text-xl font-bold mb-2">Attendance Submitted!</h2>
            <p className="text-muted-foreground">{selectedSubjectCode} • {format(new Date(selectedDate), 'dd MMMM yyyy')}</p>
            <p className="text-sm mt-2 text-muted-foreground">{presentCount} Present • {absentCount} Absent</p>
            <p className="text-xs text-muted-foreground mt-1">Session saved successfully</p>
            <div className="flex gap-2 justify-center mt-6">
              <Button onClick={handleReset}><RotateCcw className="h-4 w-4 mr-1" /> Mark Another Subject</Button>
              <Button variant="outline" onClick={() => navigate('/faculty/reports')}>
                View Reports <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-4 pb-20">
      <PageHeader
        breadcrumb="Faculty > Mark Attendance"
        title="Mark Attendance"
        description={`${selectedSubjectCode || 'Select Subject'} - ${selectedSubject?.name || 'Attendance Session'}${selectedSubject ? ` • SEC ${selectedSection ?? '-'} • ${selectedSubject?.year ? toYearLabel(selectedSubject.year) : '-'}` : ''}`}
      />

      <Card>
        <CardContent className="p-3 flex items-center gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className={cn('h-6 w-6 rounded-full grid place-items-center font-semibold', stepState.subject ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>1</span>
            <span className={cn(stepState.subject ? 'text-foreground' : 'text-muted-foreground')}>Select Subject</span>
          </div>
          <span className="text-muted-foreground">──●</span>
          <div className="flex items-center gap-2">
            <span className={cn('h-6 w-6 rounded-full grid place-items-center font-semibold', stepState.date ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>2</span>
            <span className={cn(stepState.date ? 'text-foreground' : 'text-muted-foreground')}>Pick Date</span>
          </div>
          <span className="text-muted-foreground">──○</span>
          <div className="flex items-center gap-2">
            <span className={cn('h-6 w-6 rounded-full grid place-items-center font-semibold', stepState.mark ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>3</span>
            <span className={cn(stepState.mark ? 'text-foreground' : 'text-muted-foreground')}>Mark Students</span>
          </div>
        </CardContent>
      </Card>

      {/* Subject Selector */}
      {subjects.length > 0 && (
        <Card>
          <CardContent className="p-3 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_auto] gap-2 items-center">
              <Select value={selectedSubjectId} onValueChange={handleSubjectSelect}>
              <SelectTrigger>
                <SelectValue placeholder="Select a subject..." />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((sub) => (
                  <SelectItem key={sub._id} value={sub._id}>
                    {sub.code} — {sub.name} {sub.year ? `(${toYearLabel(sub.year)}, SEC ${sub.section ?? '-'})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
              <Input
                type="date"
                value={selectedDate}
                max={TODAY}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full sm:w-[190px]"
              />
              <Badge variant="outline" className="justify-center h-10 px-3 text-xs">SEC {selectedSection ?? '-'}</Badge>
            </div>

            {selectedSubjectId && (
              <Alert className={cn(hasExistingSession ? 'border-orange-300 bg-orange-50' : 'border-blue-300 bg-blue-50')}>
                <AlertTriangle className={cn('h-4 w-4', hasExistingSession ? 'text-orange-700' : 'text-blue-700')} />
                <AlertTitle className={cn(hasExistingSession ? 'text-orange-900' : 'text-blue-900')}>
                  {hasExistingSession ? 'Attendance already marked — editing' : 'No attendance marked for this date'}
                </AlertTitle>
                <AlertDescription className={cn(hasExistingSession ? 'text-orange-800' : 'text-blue-800')}>
                  {hasExistingSession ? 'You can update and resubmit this session.' : 'Start marking students for this date.'}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedSubjectId && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground text-sm">
            Select a subject above to start marking attendance
          </CardContent>
        </Card>
      )}

      {selectedSubjectId && (
        <>
          <Card className="sticky top-16 z-20">
            <CardContent className="p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2">
                  ✅ <span className="font-bold text-green-700">{presentCount}</span> Present
                </div>
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2">
                  ❌ <span className="font-bold text-red-700">{absentCount}</span> Absent
                </div>
                <div className="rounded-md border border-border bg-muted/40 px-3 py-2">
                  ⬜ <span className="font-bold">{unmarkedCount}</span> Unmarked
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="text-muted-foreground">{progressPct}% marked</span>
                </div>
                <Progress value={progressPct} className="h-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-3 space-y-3">
              <div className="flex flex-wrap gap-2 items-center">
                <Button size="sm" variant="outline" onClick={() => setBulkAction('present')} disabled={students.length === 0}>
                  <UserCheck className="h-3 w-3 mr-1" /> Mark All Present
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBulkAction('absent')} disabled={students.length === 0}>
                  <UserX className="h-3 w-3 mr-1" /> Mark All Absent
                </Button>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search students..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
              </div>
                <Select value={yearFilter} onValueChange={(value) => setYearFilter(value as YearFilter)}>
                  <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="All Years" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="1">1st Year</SelectItem>
                    <SelectItem value="2">2nd Year</SelectItem>
                    <SelectItem value="3">3rd Year</SelectItem>
                    <SelectItem value="4">4th Year</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as StatusFilter)}>
                  <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                    <SelectItem value="unmarked">Unmarked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {isFutureDate && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Future Date Not Allowed</AlertTitle>
              <AlertDescription>
                Faculty can mark attendance only for today or previous dates.
              </AlertDescription>
            </Alert>
          )}

          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : students.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  title="No students enrolled"
                  description="Ask the HOD to enroll students for this subject."
                  icon={UserCheck}
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-3 space-y-3">
                {filtered.map((s) => {
                  const status = attendance[s._id]?.status ?? 'unmarked';
                  const overallAttendance = (s as { avgAttendance?: number }).avgAttendance ?? null;
                  return (
                    <div key={s._id} className="rounded-lg border border-border/80 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-full gradient-primary flex items-center justify-center font-semibold text-primary-foreground">
                            {s.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{s.name}</p>
                            <p className="text-xs text-muted-foreground font-mono">{s.regNo}</p>
                            <p className="text-xs text-muted-foreground">{s.currentYearLabel ?? '-'} • SEC {s.section ?? selectedSection ?? '-'}</p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className={cn(status === 'present' ? 'bg-green-600 text-white border-green-600 hover:bg-green-700' : 'border-border')}
                          disabled={isFutureDate}
                          onClick={() => setStatus(s._id, 'present')}
                        >
                          ✅ Present
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className={cn(status === 'absent' ? 'bg-red-600 text-white border-red-600 hover:bg-red-700' : 'border-border')}
                          disabled={isFutureDate}
                          onClick={() => setStatus(s._id, 'absent')}
                        >
                          ❌ Absent
                        </Button>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-muted-foreground">Overall: {typeof overallAttendance === 'number' ? `${overallAttendance}%` : '—'}</span>
                          <span className={cn('font-semibold', getAttendanceColor(overallAttendance))}>
                            {typeof overallAttendance === 'number' && overallAttendance < 75 ? 'Warning' : typeof overallAttendance === 'number' ? 'Good' : 'No Data'}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded bg-muted overflow-hidden">
                          <div className={cn('h-2 rounded', getAttendanceProgressClass(overallAttendance))} style={{ width: `${Math.max(0, Math.min(100, overallAttendance ?? 0))}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filtered.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No students match the selected filters.</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Sticky Bottom Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30 px-3 lg:px-6 pb-3 pointer-events-none">
            <Card className="shadow-lg border-primary/20">
              <CardContent className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pointer-events-auto">
                <div className="text-sm">
                  <p className="font-medium">{selectedSubjectCode} • {format(new Date(selectedDate), 'dd MMM yyyy')}</p>
                  <p className="text-muted-foreground">{presentCount} Present • {absentCount} Absent</p>
                  {unmarkedCount > 0 && <p className="text-xs text-amber-600">{unmarkedCount} student{unmarkedCount === 1 ? '' : 's'} not yet marked</p>}
                </div>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>
                      <Button
                        onClick={() => setConfirmOpen(true)}
                        disabled={isSubmitting || students.length === 0 || isFutureDate || unmarkedCount > 0}
                      >
                        <Save className="h-4 w-4 mr-1" /> Submit Attendance →
                      </Button>
                    </span>
                  </TooltipTrigger>
                  {unmarkedCount > 0 && (
                    <TooltipContent>
                      Mark all students before submitting.
                    </TooltipContent>
                  )}
                </Tooltip>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Dialog open={bulkAction !== null} onOpenChange={(open) => { if (!open) setBulkAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{bulkAction === 'present' ? 'Mark All Present?' : 'Mark All Absent?'}</DialogTitle>
            <DialogDescription>
              {bulkAction ? `Mark all ${students.length} students as ${bulkAction}?` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkAction(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (bulkAction) markAll(bulkAction);
                setBulkAction(null);
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Attendance</DialogTitle>
            <DialogDescription>
              {selectedSubject?.name ?? selectedSubjectCode} · {selectedDate}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-6 justify-center py-4">
            <div className="text-center">
              <p className="text-3xl font-bold text-success">{presentCount}</p>
              <p className="text-sm text-muted-foreground">Present</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-destructive">{absentCount}</p>
              <p className="text-sm text-muted-foreground">Absent</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={isSubmitting || unmarkedCount > 0}>
              {isSubmitting ? 'Saving...' : 'Confirm & Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </TooltipProvider>
  );
}
