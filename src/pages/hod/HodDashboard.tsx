import { motion } from 'framer-motion';
import { useHodDashboard } from '@/hooks/useHodDashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Users,
  AlertTriangle,
  BookOpen,
  GraduationCap,
  ArrowUpRight,
  ArrowDownRight,
  MessageSquare,
  CalendarDays,
  Pencil,
  Save,
  X,
  Layers3,
  ClipboardCheck,
  UserCog,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useEffect, useMemo, useState } from 'react';
import { buildTimetableEntries, WEEKDAYS, TIME_SLOTS } from '@/lib/timetable';
import { Input } from '@/components/ui/input';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { hodGetActiveSemester, hodGetTimetableOverrides, hodResetSemester, hodSaveTimetableOverrides } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

type TimetableViewMode = 'year' | 'faculty';
type SubjectYearTab = '2' | '3' | '4';

interface TimetableOverride {
  subjectId: string;
  room: string;
}

function deriveAdmissionYear(regNo: string, email: string): number | null {
  const source = (regNo?.trim() || email.split('@')[0] || '').trim();
  const match = source.match(/^(\d{2})/);
  if (!match) return null;

  const yy = Number(match[1]);
  if (!Number.isFinite(yy)) return null;

  return 2000 + yy;
}

function deriveAcademicYear(admissionYear: number | null): 1 | 2 | 3 | 4 | null {
  if (!admissionYear) return null;
  const nowYear = new Date().getFullYear();
  const year = nowYear - admissionYear + 1;
  if (year < 1 || year > 4) return null;
  return year as 1 | 2 | 3 | 4;
}

export default function HodDashboard() {
  const { stats, faculty, students, subjects, openTickets, isLoading, isError, errorMessage, refetchAll } = useHodDashboard();
  const qc = useQueryClient();
  const [selectedSubjectYearTab, setSelectedSubjectYearTab] = useState<SubjectYearTab>('2');

  const [timetableViewMode, setTimetableViewMode] = useState<TimetableViewMode>('year');
  const [selectedTimetableYear, setSelectedTimetableYear] = useState<string>('all');
  const [selectedFacultyEmail, setSelectedFacultyEmail] = useState<string>('all');
  const [selectedSectionTab, setSelectedSectionTab] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [isTimetableEditMode, setIsTimetableEditMode] = useState(false);
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string>('');
  const [editingRoom, setEditingRoom] = useState<string>('');
  const [timetableOverrides, setTimetableOverrides] = useState<Record<string, TimetableOverride>>({});
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [confirmText, setConfirmText] = useState('');
  const [semesterName, setSemesterName] = useState('');
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [resetYears, setResetYears] = useState<Record<'2' | '3' | '4', boolean>>({
    '2': false,
    '3': false,
    '4': false,
  });

  const { data: persistedTimetable } = useQuery({
    queryKey: ['hod-timetable-overrides'],
    queryFn: hodGetTimetableOverrides,
    staleTime: 1000 * 60 * 5,
  });

  const { data: activeSemester } = useQuery({
    queryKey: ['hod-active-semester'],
    queryFn: hodGetActiveSemester,
    staleTime: 1000 * 60 * 5,
  });

  const saveTimetableMutation = useMutation({
    mutationFn: hodSaveTimetableOverrides,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hod-timetable-overrides'] });
      toast.success('Timetable saved');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save timetable');
    },
  });

  const resetSemesterMutation = useMutation({
    mutationFn: (payload: { semesterName: string; startDate: string; endDate: string; years: number[] }) =>
      hodResetSemester(payload),
    onSuccess: () => {
      toast.success('Semester reset completed');
      void qc.invalidateQueries({ queryKey: ['hod-stats'] });
      void qc.invalidateQueries({ queryKey: ['hod-students'] });
      void qc.invalidateQueries({ queryKey: ['hod-subjects'] });
      void qc.invalidateQueries({ queryKey: ['hod-tickets'] });
      setResetOpen(false);
      setResetStep(1);
      setConfirmText('');
      setSemesterName('');
      setSemesterStart('');
      setSemesterEnd('');
      setResetYears({ '2': false, '3': false, '4': false });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to reset semester');
    },
  });

  useEffect(() => {
    const rows = persistedTimetable?.overrides || [];
    if (rows.length === 0) return;

    const mapped: Record<string, TimetableOverride> = {};
    for (const row of rows) {
      const key = `${row.day}|${row.slot}`;
      mapped[key] = {
        subjectId: row.subjectId,
        room: row.room,
      };
    }
    setTimetableOverrides(mapped);
  }, [persistedTimetable]);

  const persistOverrides = (next: Record<string, TimetableOverride>) => {
    const payload = Object.entries(next).map(([key, value]) => {
      const [day, slot] = key.split('|');
      return {
        day,
        slot,
        subjectId: value.subjectId,
        room: value.room,
      };
    }).filter((row) => row.day && row.slot && row.subjectId);

    saveTimetableMutation.mutate(payload);
  };

  const subjectChartData = subjects.map((s) => ({
    code: s.code,
    subjectName: s.name,
    attendance: s.avgAttendance ?? 0,
  }));

  const sectionStyles: Record<'A' | 'B' | 'C' | 'D', string> = {
    A: 'bg-sky-500/15 text-sky-700 border-sky-200',
    B: 'bg-emerald-500/15 text-emerald-700 border-emerald-200',
    C: 'bg-amber-500/15 text-amber-700 border-amber-200',
    D: 'bg-rose-500/15 text-rose-700 border-rose-200',
  };

  const selectedResetYears = useMemo(() => {
    return (['2', '3', '4'] as const)
      .filter((yearKey) => resetYears[yearKey])
      .map((yearKey) => Number(yearKey));
  }, [resetYears]);

  const resetStepOneReady = confirmText.trim().toUpperCase() === 'CONFIRM';
  const resetStepTwoReady =
    semesterName.trim().length > 0 &&
    Boolean(semesterStart) &&
    Boolean(semesterEnd) &&
    semesterStart <= semesterEnd &&
    selectedResetYears.length > 0;

  const avgAttendanceValue = stats?.avgAttendance ?? 0;
  const avgAttendanceTone = avgAttendanceValue >= 75
    ? {
      color: 'text-emerald-600',
      iconWrap: 'bg-emerald-500/15 text-emerald-700',
      cardClass: 'border-emerald-300/40 bg-gradient-to-br from-emerald-500/10 to-card',
    }
    : avgAttendanceValue >= 65
      ? {
        color: 'text-amber-600',
        iconWrap: 'bg-amber-500/15 text-amber-700',
        cardClass: 'border-amber-300/40 bg-gradient-to-br from-amber-500/10 to-card',
      }
      : {
        color: 'text-destructive',
        iconWrap: 'bg-destructive/10 text-destructive',
        cardClass: 'border-destructive/30 bg-gradient-to-br from-destructive/10 to-card',
      };

  const statCards = [
    {
      label: 'Total Students',
      value: stats?.totalStudents ?? '—',
      icon: Users,
      color: 'text-sky-700',
      iconWrap: 'bg-sky-500/15 text-sky-700',
      cardClass: 'border-sky-300/40 bg-gradient-to-br from-sky-500/10 to-card',
      trend: { direction: 'up', value: 8 },
    },
    {
      label: 'At-Risk Students',
      value: stats?.atRiskStudents ?? '—',
      icon: AlertTriangle,
      color: 'text-destructive',
      iconWrap: 'bg-destructive/10 text-destructive',
      cardClass: 'border-destructive/30 bg-gradient-to-br from-destructive/10 to-card',
      trend: { direction: 'down', value: 5 },
    },
    {
      label: 'Avg Attendance',
      value: stats?.avgAttendance !== undefined ? `${stats.avgAttendance}%` : '—',
      icon: BookOpen,
      color: avgAttendanceTone.color,
      iconWrap: avgAttendanceTone.iconWrap,
      cardClass: avgAttendanceTone.cardClass,
      trend: { direction: 'up', value: 12 },
    },
    {
      label: 'Active Faculty',
      value: stats?.totalFaculty ?? faculty.length,
      icon: GraduationCap,
      color: 'text-teal-700',
      iconWrap: 'bg-teal-500/15 text-teal-700',
      cardClass: 'border-teal-300/40 bg-gradient-to-br from-teal-500/10 to-card',
      trend: { direction: 'up', value: 3 },
    },
  ];

  const studentsWithMeta = useMemo(() => {
    return (students || []).map((student) => {
      const admissionYear = deriveAdmissionYear(student.regNo, student.email);
      const academicYear = deriveAcademicYear(admissionYear);
      const batchLabel = admissionYear ? `${admissionYear}-${String(admissionYear + 4).slice(2)}` : '-';
      const academicYearLabel = academicYear
        ? `${academicYear}${academicYear === 1 ? 'st' : academicYear === 2 ? 'nd' : academicYear === 3 ? 'rd' : 'th'} Year`
        : '-';

      return {
        ...student,
        admissionYear,
        academicYear,
        academicYearLabel,
        batchLabel,
      };
    });
  }, [students]);

  const yearAttendanceRows = useMemo(() => {
    if (stats?.yearBuckets) {
      return [
        { yearKey: '1', label: '1st Year', students: stats.yearBuckets['1']?.totalStudents ?? 0, avgAttendance: null },
        { yearKey: '2', label: '2nd Year', students: stats.yearBuckets['2']?.totalStudents ?? 0, avgAttendance: null },
        { yearKey: '3', label: '3rd Year', students: stats.yearBuckets['3']?.totalStudents ?? 0, avgAttendance: null },
        { yearKey: '4', label: '4th Year', students: stats.yearBuckets['4']?.totalStudents ?? 0, avgAttendance: null },
      ];
    }

    const subjectAttendance = new Map(subjects.map((subject) => [subject._id, subject.avgAttendance ?? 0]));
    const byYear = new Map<string, { students: number; attendanceTotal: number; attendanceCount: number }>();

    for (const student of studentsWithMeta) {
      const key = student.academicYear ? `${student.academicYear}` : 'unknown';
      if (!byYear.has(key)) {
        byYear.set(key, { students: 0, attendanceTotal: 0, attendanceCount: 0 });
      }

      const row = byYear.get(key)!;
      row.students += 1;

      for (const subjectId of student.subjects) {
        if (!subjectAttendance.has(subjectId)) continue;
        row.attendanceTotal += subjectAttendance.get(subjectId) || 0;
        row.attendanceCount += 1;
      }
    }

    const ordered: Array<{ yearKey: string; label: string; students: number; avgAttendance: number | null }> = [
      { yearKey: '1', label: '1st Year', students: 0, avgAttendance: null },
      { yearKey: '2', label: '2nd Year', students: 0, avgAttendance: null },
      { yearKey: '3', label: '3rd Year', students: 0, avgAttendance: null },
      { yearKey: '4', label: '4th Year', students: 0, avgAttendance: null },
    ];

    return ordered.map((base) => {
      const row = byYear.get(base.yearKey);
      if (!row) return base;

      return {
        ...base,
        students: row.students,
        avgAttendance: row.attendanceCount > 0 ? Math.round(row.attendanceTotal / row.attendanceCount) : null,
      };
    });
  }, [stats, studentsWithMeta, subjects]);

  const timetableYearOptions = useMemo(() => {
    const years = new Set<number>();
    for (const subject of subjects) {
      if (subject.year) years.add(subject.year);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [subjects]);

  const timetableFacultyOptions = useMemo(() => {
    return faculty
      .map((member) => ({ email: member.email, name: member.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [faculty]);

  const timetableScopedSubjects = useMemo(() => {
    let scoped = subjects;

    if (timetableViewMode === 'year') {
      if (selectedTimetableYear !== 'all') {
        scoped = scoped.filter((subject) => String(subject.year ?? 'unknown') === selectedTimetableYear);
      }
    } else if (selectedFacultyEmail !== 'all') {
      scoped = scoped.filter((subject) => subject.faculty.some((member) => member.email === selectedFacultyEmail));
    }

    const hasSections = scoped.some((subject) => Boolean(subject.section));
    if (!hasSections) return scoped;

    return scoped.filter((subject) => subject.section === selectedSectionTab);
  }, [subjects, timetableViewMode, selectedTimetableYear, selectedFacultyEmail, selectedSectionTab]);

  const timetableEntries = useMemo(() => {
    return buildTimetableEntries(
      timetableScopedSubjects.map((subject) => ({
        id: subject._id,
        code: subject.code,
        name: subject.name,
      })),
      `hod-weekly-plan-${timetableViewMode}-${selectedTimetableYear}-${selectedFacultyEmail}`,
      2
    );
  }, [timetableScopedSubjects, timetableViewMode, selectedTimetableYear, selectedFacultyEmail]);

  const facultyBySubjectId = useMemo(() => {
    const map = new Map<string, string>();
    for (const subject of subjects) {
      const facultyNames = (subject.faculty || []).map((member) => member.name).join(', ');
      map.set(subject._id, facultyNames || 'Unassigned');
    }
    return map;
  }, [subjects]);

  const subjectById = useMemo(() => {
    const map = new Map<string, typeof subjects[number]>();
    for (const subject of subjects) map.set(subject._id, subject);
    return map;
  }, [subjects]);

  const defaulters = useMemo(() => {
    const rows = studentsWithMeta.map((student) => {
      const subjectScores = student.subjects
        .map((subjectId) => subjectById.get(subjectId)?.avgAttendance)
        .filter((value): value is number => typeof value === 'number');

      const avg = subjectScores.length > 0
        ? Math.round(subjectScores.reduce((sum, val) => sum + val, 0) / subjectScores.length)
        : null;

      return {
        id: student._id,
        name: student.name,
        initials: student.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        regNo: student.regNo,
        section: student.section ?? '-',
        yearLabel: student.academicYearLabel,
        avg,
      };
    });

    return rows
      .filter((row) => row.avg !== null && row.avg < 75)
      .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))
        .slice(0, 5);
  }, [studentsWithMeta, subjectById]);

  const sectionAttendanceBreakdown = useMemo(() => {
    const source = {
      A: { students: 0, total: 0, count: 0 },
      B: { students: 0, total: 0, count: 0 },
      C: { students: 0, total: 0, count: 0 },
      D: { students: 0, total: 0, count: 0 },
    };

    for (const student of studentsWithMeta) {
      const section = student.section;
      if (!section || !(section in source)) continue;

      source[section as 'A' | 'B' | 'C' | 'D'].students += 1;
      for (const subjectId of student.subjects) {
        const score = subjectById.get(subjectId)?.avgAttendance;
        if (typeof score !== 'number') continue;
        source[section as 'A' | 'B' | 'C' | 'D'].total += score;
        source[section as 'A' | 'B' | 'C' | 'D'].count += 1;
      }
    }

    return (['A', 'B', 'C', 'D'] as const).map((section) => {
      const row = source[section];
      const avgAttendance = row.count > 0 ? Math.round(row.total / row.count) : null;
      const atRiskCount = studentsWithMeta.filter((student) => {
        if (student.section !== section) return false;
        const subjectScores = student.subjects
          .map((subjectId) => subjectById.get(subjectId)?.avgAttendance)
          .filter((value): value is number => typeof value === 'number');
        if (subjectScores.length === 0) return false;
        const studentAvg = Math.round(subjectScores.reduce((sum, val) => sum + val, 0) / subjectScores.length);
        return studentAvg < 75;
      }).length;

      return {
        section,
        students: row.students,
        avgAttendance,
        atRiskCount,
      };
    });
  }, [studentsWithMeta, subjectById]);

  const yearSubjectRows = useMemo(() => {
    return subjects
      .filter((subject) => String(subject.year ?? '') === selectedSubjectYearTab)
      .map((subject) => ({
        id: subject._id,
        name: subject.name,
        code: subject.code,
        section: subject.section ?? '-',
        facultyNames: subject.faculty.length > 0 ? subject.faculty.map((member) => member.name).join(', ') : 'Unassigned',
        students: subject.enrolledCount ?? 0,
        avgAttendance: subject.avgAttendance ?? null,
      }))
      .sort((a, b) => (a.avgAttendance ?? 0) - (b.avgAttendance ?? 0));
  }, [subjects, selectedSubjectYearTab]);

  const workflowGuidance = useMemo(() => {
    return [
      {
        title: 'Finalize subjects and faculty assignments',
        description: `${subjects.length} subjects configured. Ensure each section has assigned faculty.`,
        to: '/hod/subjects',
      },
      {
        title: 'Review at-risk student interventions',
        description: `${defaulters.length} defaulters currently below 75% attendance.`,
        to: '/hod/students',
      },
      {
        title: 'Close pending helpdesk tickets',
        description: `${openTickets.length} open issues waiting for HOD action.`,
        to: '/hod/requests',
      },
      {
        title: 'Run attendance correction audit',
        description: 'Verify missing or corrected sessions before weekly review.',
        to: '/hod/attendance',
      },
    ];
  }, [subjects.length, defaulters.length, openTickets.length]);

  const facultyWorkload = useMemo(() => {
    return faculty
      .map((member) => {
        const assignedSubjects = subjects.filter((subject) =>
          subject.faculty.some((f) => f.email === member.email)
        );
        const years = Array.from(
          new Set(assignedSubjects.map((subject) => subject.year).filter((year): year is number => typeof year === 'number'))
        ).sort((a, b) => a - b);
        const criticalSubjects = assignedSubjects.filter((subject) => (subject.avgAttendance ?? 100) < 65).length;
        const warningSubjects = assignedSubjects.filter(
          (subject) => (subject.avgAttendance ?? 100) >= 65 && (subject.avgAttendance ?? 100) < 75
        ).length;

        return {
          ...member,
          assignedCount: assignedSubjects.length,
          years,
          criticalSubjects,
          warningSubjects,
        };
      })
      .sort((a, b) => b.assignedCount - a.assignedCount)
      .slice(0, 6);
  }, [faculty, subjects]);

  const timetableEntryMap = useMemo(() => {
    const bySlot = new Map<string, ReturnType<typeof buildTimetableEntries>[number]>();
    for (const entry of timetableEntries) {
      const key = `${entry.day}|${entry.slot}`;
      const override = timetableOverrides[key];

      if (override?.subjectId) {
        const overrideSubject = subjectById.get(override.subjectId);
        if (overrideSubject) {
          bySlot.set(key, {
            ...entry,
            subjectId: overrideSubject._id,
            subjectCode: overrideSubject.code,
            subjectName: overrideSubject.name,
            room: override.room || entry.room,
          });
          continue;
        }
      }

      bySlot.set(key, entry);
    }

    for (const [key, override] of Object.entries(timetableOverrides)) {
      if (bySlot.has(key)) continue;
      const overrideSubject = subjectById.get(override.subjectId);
      if (!overrideSubject) continue;

      const [day, slot] = key.split('|');
      if (!day || !slot) continue;

      bySlot.set(key, {
        day: day as (typeof WEEKDAYS)[number],
        slot,
        subjectId: overrideSubject._id,
        subjectCode: overrideSubject.code,
        subjectName: overrideSubject.name,
        room: override.room || 'TBD',
      });
    }

    return bySlot;
  }, [timetableEntries, timetableOverrides, subjectById]);

  const startEditingCell = (cellKey: string) => {
    const current = timetableEntryMap.get(cellKey);
    setEditingCellKey(cellKey);
    setEditingSubjectId(current?.subjectId || timetableScopedSubjects[0]?._id || '');
    setEditingRoom(current?.room || 'A-101');
  };

  const cancelEditingCell = () => {
    setEditingCellKey(null);
    setEditingSubjectId('');
    setEditingRoom('');
  };

  const saveEditingCell = () => {
    if (!editingCellKey || !editingSubjectId) return;
    setTimetableOverrides((prev) => {
      const next = {
        ...prev,
        [editingCellKey]: {
          subjectId: editingSubjectId,
          room: editingRoom.trim() || 'TBD',
        },
      };
      persistOverrides(next);
      return next;
    });
    cancelEditingCell();
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <div className="grid lg:grid-cols-2 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <PageHeader
        breadcrumb="Dashboard > Overview"
        title="HOD Dashboard"
        description="Department of Computer Science & Engineering"
        actions={
          <>
            <Badge variant="outline" className="text-[10px]">
              {activeSemester?.name ?? 'Semester not set'}
            </Badge>
            <Button variant="outline" size="sm" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setResetOpen(true)}>
              <AlertTriangle className="h-4 w-4 mr-1.5" /> Fresh Semester
            </Button>
          </>
        }
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load dashboard"
              description={errorMessage ?? 'Please retry and check your network.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

      <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className={cn('border-border/50 shadow-sm', stat.cardClass)}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className={cn('h-9 w-9 rounded-lg flex items-center justify-center', stat.iconWrap)}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </span>
                {stat.label === 'At-Risk Students' && Number(stats?.atRiskStudents ?? 0) > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] text-destructive font-semibold">
                    <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" /> urgent
                  </span>
                ) : null}
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px] px-2 py-0.5 flex items-center gap-1',
                    stat.trend.direction === 'up'
                      ? 'text-success border-success/30 bg-success/5'
                      : 'text-destructive border-destructive/30 bg-destructive/5'
                  )}
                >
                  {stat.trend.direction === 'up' ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                  {stat.trend.value}% vs last week
                </Badge>
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      <motion.div variants={item} className="grid lg:grid-cols-3 gap-4">
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              Semester Control
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border p-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Active Semester</p>
              <p className="font-semibold mt-1">{activeSemester?.name ?? 'Semester not set'}</p>
            </div>
            <p className="text-xs text-muted-foreground">Use Fresh Semester from header for a controlled two-step reset.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Layers3 className="h-4 w-4 text-primary" /> Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="outline" asChild><Link to="/hod/subjects">+ New Subject</Link></Button>
            <Button size="sm" variant="outline" asChild><Link to="/hod/upload">↑ Bulk Upload</Link></Button>
            <Button size="sm" variant="outline" asChild><Link to="/hod/attendance">✓ Attendance</Link></Button>
            <Button size="sm" variant="outline" asChild><Link to="/hod/requests">🎫 Help Desk</Link></Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-primary" /> What To Do Next
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {workflowGuidance.map((step) => (
              <Link key={step.title} to={step.to} className="block rounded-md border border-border p-2 hover:bg-secondary/40 transition-colors">
                <p className="text-sm font-medium">{step.title}</p>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <AlertDialog
        open={resetOpen}
        onOpenChange={(open) => {
          setResetOpen(open);
          if (!open) {
            setResetStep(1);
            setConfirmText('');
            setSemesterName('');
            setSemesterStart('');
            setSemesterEnd('');
            setResetYears({ '2': false, '3': false, '4': false });
          }
        }}
      >
        <AlertDialogContent>
          {resetStep === 1 ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Start Fresh Semester</AlertDialogTitle>
                <AlertDialogDescription>
                  This will archive attendance and clear enrollments for selected years. Students remain intact. Type
                  <span className="mx-1 font-semibold text-foreground">CONFIRM</span> to continue.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2">
                <Input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Type CONFIRM to proceed"
                />
                <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
              </div>
              <AlertDialogFooter>
                <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
                <Button onClick={() => setResetStep(2)} disabled={!resetStepOneReady}>
                  Continue
                </Button>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Semester Details</AlertDialogTitle>
                <AlertDialogDescription>
                  Provide the new semester details and select the active years.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-3">
                <Input
                  value={semesterName}
                  onChange={(e) => setSemesterName(e.target.value)}
                  placeholder="Semester Name (e.g. 2025-26 SEM 2)"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input type="date" value={semesterStart} onChange={(e) => setSemesterStart(e.target.value)} />
                  <Input type="date" value={semesterEnd} onChange={(e) => setSemesterEnd(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Active Years</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['2', '3', '4'] as const).map((yearKey) => (
                      <label key={yearKey} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={resetYears[yearKey]}
                          onCheckedChange={(checked) =>
                            setResetYears((prev) => ({
                              ...prev,
                              [yearKey]: Boolean(checked),
                            }))
                          }
                        />
                        {yearKey === '2' ? '2nd Year' : yearKey === '3' ? '3rd Year' : '4th Year'}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <AlertDialogFooter>
                <Button variant="outline" onClick={() => setResetStep(1)}>
                  Back
                </Button>
                <Button
                  variant="destructive"
                  disabled={!resetStepTwoReady || resetSemesterMutation.isPending}
                  onClick={() =>
                    resetSemesterMutation.mutate({
                      semesterName: semesterName.trim(),
                      startDate: semesterStart,
                      endDate: semesterEnd,
                      years: selectedResetYears,
                    })
                  }
                >
                  {resetSemesterMutation.isPending ? 'Resetting...' : 'Confirm Reset'}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      <div className="grid lg:grid-cols-3 gap-4">
        <motion.div variants={item} className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Subject-wise Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              {subjectChartData.length === 0 ? (
                <EmptyState
                  title="No subjects created yet"
                  description="Create your first subject to unlock attendance analytics and year-wise tracking."
                  icon={BookOpen}
                  action={
                    <Button size="sm" asChild>
                      <Link to="/hod/subjects">Create your first subject</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="h-96">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="code" fontSize={12} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                      <YAxis domain={[0, 100]} fontSize={12} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                      <ReferenceLine y={75} stroke="#ef4444" strokeDasharray="6 4" />
                      <Tooltip
                        contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                        labelStyle={{ color: 'hsl(var(--foreground))' }}
                        formatter={(v, _name, ctx) => [`${v}%`, (ctx?.payload as { subjectName?: string })?.subjectName ?? 'Attendance']}
                      />
                      <Bar dataKey="attendance" radius={[6, 6, 0, 0]}>
                        {subjectChartData.map((entry) => (
                          <Cell
                            key={`bar-${entry.code}`}
                            fill={entry.attendance >= 75 ? '#22c55e' : entry.attendance >= 65 ? '#eab308' : '#ef4444'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" /> Healthy (≥75%)</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#eab308]" /> Warning (65-74%)</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" /> Critical (&lt;65%)</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Open Tickets ({openTickets.length})</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/hod/requests">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {openTickets.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No open tickets</div>
                ) : openTickets.slice(0, 6).map((t) => (
                  <div key={t._id} className="flex items-start gap-3 py-2 border-b border-border/50 last:border-0">
                    <MessageSquare className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.subject}</p>
                      <p className="text-xs text-muted-foreground">{t.senderName ?? t.from} · {new Date(t.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Defaulter List</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[10px]">Below 75%</Badge>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/hod/students">View All</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {defaulters.length === 0 ? (
                <EmptyState
                  title="No defaulters"
                  description="All listed students are at or above 75%."
                  icon={AlertTriangle}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left p-2">Student</th>
                        <th className="text-left p-2">Reg No</th>
                        <th className="text-left p-2">Year</th>
                        <th className="text-left p-2">Sec</th>
                        <th className="text-right p-2">Overall</th>
                        <th className="text-right p-2">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {defaulters.map((student) => (
                        <tr key={student.id} className="border-b border-border/50 last:border-0 border-l-2 border-l-destructive/60">
                          <td className="p-2 font-medium">
                            <div className="flex items-center gap-2">
                              <span className="h-7 w-7 rounded-full bg-destructive/15 text-destructive font-bold text-[10px] flex items-center justify-center">{student.initials}</span>
                              <span>{student.name}</span>
                            </div>
                          </td>
                          <td className="p-2 font-mono">{student.regNo}</td>
                          <td className="p-2">{student.yearLabel}</td>
                          <td className="p-2">{student.section}</td>
                          <td className="p-2 text-right font-bold text-destructive">{student.avg}%</td>
                          <td className="p-2 text-right">
                            <Button size="sm" variant="outline" asChild>
                              <Link to="/hod/students">View</Link>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={item}>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Section-wise Attendance Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {sectionAttendanceBreakdown.map((row) => (
                <div key={row.section} className={cn(
                  'rounded-lg border p-3',
                  (row.avgAttendance ?? 0) >= 75 ? 'border-emerald-300/50' : (row.avgAttendance ?? 0) >= 65 ? 'border-amber-300/60' : 'border-destructive/40'
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline">Section {row.section}</Badge>
                    <span className="text-xs text-muted-foreground">{row.students} students</span>
                  </div>
                  <p className={cn(
                    'text-2xl font-bold',
                    (row.avgAttendance ?? 0) >= 75 ? 'text-emerald-600' : (row.avgAttendance ?? 0) >= 65 ? 'text-amber-600' : 'text-destructive'
                  )}>
                    {row.avgAttendance === null ? '—' : `${row.avgAttendance}%`}
                  </p>
                  <p className="text-xs text-muted-foreground">Avg attendance</p>
                  <p className="text-xs text-muted-foreground mt-1">At-risk: <span className="font-semibold text-destructive">{row.atRiskCount}</span></p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-4">
        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Subjects</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/hod/subjects">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {subjects.slice(0, 8).map((s) => (
                  <div key={s._id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{s.code}</p>
                    </div>
                    {s.avgAttendance !== undefined && (
                      <span className={cn('text-sm font-bold', s.avgAttendance < 75 ? 'text-accent' : 'text-success')}>
                        {s.avgAttendance}%
                      </span>
                    )}
                  </div>
                ))}
                {subjects.length === 0 && (
                  <p className="text-muted-foreground text-sm text-center py-4">No subjects yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Faculty</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/hod/faculty">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {facultyWorkload.map((f) => (
                  <div key={f._id} className="flex items-start gap-3 py-2 border-b border-border/50 last:border-0">
                    <div className="h-8 w-8 rounded-full gradient-primary flex items-center justify-center text-xs font-bold text-primary-foreground shrink-0">
                      {f.name.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{f.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {f.assignedCount} subjects · Years {f.years.length > 0 ? f.years.join(', ') : '-'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive">
                          {f.criticalSubjects} critical
                        </Badge>
                        <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-700">
                          {f.warningSubjects} warning
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
                {faculty.length === 0 && (
                  <p className="text-muted-foreground text-sm text-center py-4">No faculty yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Year-wise Attendance Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-2 font-semibold sticky left-0 bg-card z-10">Year</th>
                      <th className="text-right p-2 font-semibold">Students</th>
                      <th className="text-right p-2 font-semibold">Avg Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearAttendanceRows.map((row) => (
                      <tr key={row.yearKey} className="border-b border-border/50 last:border-0">
                        <td className="p-2 sticky left-0 bg-card">{row.label}</td>
                        <td className="p-2 text-right font-medium">{row.students}</td>
                        <td className={cn('p-2 text-right font-bold', (row.avgAttendance ?? 0) < 75 ? 'text-accent' : 'text-success')}>
                          {row.avgAttendance === null ? '—' : `${row.avgAttendance}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Computed from student-subject enrollments and subject average attendance.</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">Year-wise Subject Health</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs value={selectedSubjectYearTab} onValueChange={(value) => setSelectedSubjectYearTab(value as SubjectYearTab)}>
                <TabsList className="mb-3 w-full sm:w-auto">
                  <TabsTrigger value="2">2nd Year</TabsTrigger>
                  <TabsTrigger value="3">3rd Year</TabsTrigger>
                  <TabsTrigger value="4">4th Year</TabsTrigger>
                </TabsList>
              </Tabs>

              {students.length === 0 ? (
                <EmptyState
                  title="No students uploaded yet"
                  description="Upload student records first to start year-wise tracking and risk analysis."
                  icon={Users}
                  action={
                    <Button size="sm" asChild>
                      <Link to="/hod/upload">Bulk Upload Students</Link>
                    </Button>
                  }
                />
              ) : yearSubjectRows.length === 0 ? (
                <EmptyState
                  title="No subjects created yet"
                  description="Create and assign subjects for this year to see workload and health status."
                  icon={BookOpen}
                  action={
                    <Button size="sm" asChild>
                      <Link to="/hod/subjects">Create your first subject</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left p-2 font-semibold">Subject</th>
                        <th className="text-left p-2 font-semibold">Code</th>
                        <th className="text-left p-2 font-semibold">Section</th>
                        <th className="text-left p-2 font-semibold">Faculty</th>
                        <th className="text-right p-2 font-semibold">Students</th>
                        <th className="text-right p-2 font-semibold">Avg Attendance</th>
                        <th className="text-right p-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearSubjectRows.map((row) => (
                        <tr key={row.id} className="border-b border-border/50 last:border-0">
                          <td className="p-2 font-medium">{row.name}</td>
                          <td className="p-2 font-mono text-xs">{row.code}</td>
                          <td className="p-2">{row.section}</td>
                          <td className="p-2 text-xs text-muted-foreground max-w-[220px] truncate">{row.facultyNames}</td>
                          <td className="p-2 text-right">{row.students}</td>
                          <td className={cn(
                            'p-2 text-right font-bold',
                            (row.avgAttendance ?? 0) >= 75 ? 'text-emerald-600' : (row.avgAttendance ?? 0) >= 65 ? 'text-amber-600' : 'text-destructive'
                          )}>
                            {row.avgAttendance === null ? '—' : `${row.avgAttendance}%`}
                          </td>
                          <td className="p-2 text-right">
                            {(row.avgAttendance ?? 0) >= 75 ? (
                              <Badge className="bg-emerald-600 hover:bg-emerald-600">Healthy</Badge>
                            ) : (row.avgAttendance ?? 0) < 65 ? (
                              <Badge variant="destructive">At Risk</Badge>
                            ) : (
                              <Badge variant="outline" className="border-amber-500/40 text-amber-700">Watch</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={item}>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Department Timetable
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={isTimetableEditMode ? 'default' : 'outline'}
                onClick={() => {
                  setIsTimetableEditMode((prev) => !prev);
                  cancelEditingCell();
                }}
              >
                {isTimetableEditMode ? 'Done Editing' : 'Edit Timetable'}
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to="/hod/subjects">Manage Subjects</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Section</div>
              <Tabs value={selectedSectionTab} onValueChange={(value) => setSelectedSectionTab(value as 'A' | 'B' | 'C' | 'D')}>
                <TabsList>
                  <TabsTrigger value="A">SEC A</TabsTrigger>
                  <TabsTrigger value="B">SEC B</TabsTrigger>
                  <TabsTrigger value="C">SEC C</TabsTrigger>
                  <TabsTrigger value="D">SEC D</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="grid md:grid-cols-2 gap-3 mb-4">
              <Select value={timetableViewMode} onValueChange={(value) => setTimetableViewMode(value as TimetableViewMode)}>
                <SelectTrigger>
                  <SelectValue placeholder="View mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="year">Year-wise Timetable</SelectItem>
                  <SelectItem value="faculty">Faculty-wise Timetable</SelectItem>
                </SelectContent>
              </Select>

              {timetableViewMode === 'year' ? (
                <Select value={selectedTimetableYear} onValueChange={setSelectedTimetableYear}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    {timetableYearOptions.map((year) => (
                      <SelectItem key={year} value={String(year)}>
                        {year}
                        {year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} Year
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Select value={selectedFacultyEmail} onValueChange={setSelectedFacultyEmail}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select faculty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Faculty</SelectItem>
                    {timetableFacultyOptions.map((option) => (
                      <SelectItem key={option.email} value={option.email}>{option.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {timetableScopedSubjects.length === 0 ? (
              <div className="py-4">
                <EmptyState
                  title="No subjects available"
                  description="Timetable will appear once subjects are created and assigned."
                  icon={UserCog}
                  action={
                    <Button size="sm" asChild>
                      <Link to="/hod/subjects">Go To Subjects</Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="px-2 py-1 rounded-md bg-secondary">View: {timetableViewMode === 'year' ? 'Year-wise' : 'Faculty-wise'}</span>
                  <span className="px-2 py-1 rounded-md bg-secondary">Subjects: {timetableScopedSubjects.length}</span>
                  <span className="px-2 py-1 rounded-md bg-secondary">Slots/Day: {TIME_SLOTS.length}</span>
                </div>

                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {WEEKDAYS.map((day) => {
                    const filledSlots = TIME_SLOTS.filter((slot) => timetableEntryMap.has(`${day}|${slot}`)).length;

                    return (
                      <div key={day} className="rounded-xl border border-border bg-card shadow-sm">
                        <div className="px-4 py-3 border-b border-border bg-secondary/35 flex items-center justify-between">
                          <p className="text-sm font-semibold tracking-wide">{day}</p>
                          <span className="text-[11px] text-muted-foreground">{filledSlots}/{TIME_SLOTS.length} filled</span>
                        </div>

                        <div className="p-3 space-y-2">
                          {TIME_SLOTS.map((slot) => {
                            const cellKey = `${day}|${slot}`;
                            const entry = timetableEntryMap.get(cellKey);
                            const isEditingThisCell = editingCellKey === cellKey;

                            return (
                              <div
                                key={cellKey}
                                className={cn(
                                  'rounded-lg border border-border p-2.5 bg-background transition-colors',
                                  isEditingThisCell ? 'ring-2 ring-primary/40 border-primary/40' : 'hover:bg-secondary/20'
                                )}
                              >
                                <div className="flex items-center justify-between mb-1.5">
                                  <p className="text-[11px] font-mono text-muted-foreground">{slot}</p>
                                  {!isEditingThisCell && isTimetableEditMode && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 px-1.5 text-[10px]"
                                      onClick={() => startEditingCell(cellKey)}
                                    >
                                      <Pencil className="h-3 w-3 mr-1" /> {entry ? 'Edit' : 'Add'}
                                    </Button>
                                  )}
                                </div>

                                {isEditingThisCell ? (
                                  <div className="space-y-2">
                                    <Select value={editingSubjectId} onValueChange={setEditingSubjectId}>
                                      <SelectTrigger className="h-8 text-xs">
                                        <SelectValue placeholder="Select subject" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {timetableScopedSubjects.map((subject) => (
                                          <SelectItem key={subject._id} value={subject._id}>
                                            {subject.code} - {subject.name}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    <Input
                                      value={editingRoom}
                                      onChange={(event) => setEditingRoom(event.target.value)}
                                      placeholder="Room (eg. A-204)"
                                      className="h-8 text-xs"
                                    />
                                    <div className="flex gap-1.5">
                                      <Button size="sm" className="h-7 px-2 text-xs" onClick={saveEditingCell}>
                                        <Save className="h-3 w-3 mr-1" /> Save
                                      </Button>
                                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={cancelEditingCell}>
                                        <X className="h-3 w-3 mr-1" /> Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : entry ? (
                                  <>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={cn(
                                          'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                                          entry.subjectId ? sectionStyles[subjectById.get(entry.subjectId)?.section as 'A' | 'B' | 'C' | 'D'] ?? 'bg-secondary text-muted-foreground border-border' : 'bg-secondary text-muted-foreground border-border'
                                        )}
                                      >
                                        {entry.subjectCode}
                                      </span>
                                      <span className="text-xs font-semibold leading-snug">{entry.subjectName}</span>
                                    </div>
                                    <p className="text-[11px] text-primary leading-snug mt-0.5">{facultyBySubjectId.get(entry.subjectId) || 'Unassigned'}</p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Room {entry.room}</p>
                                  </>
                                ) : (
                                  <p className="text-xs text-muted-foreground">Free slot</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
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
