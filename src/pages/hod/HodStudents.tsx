import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useHodStudents } from '@/hooks/useHodStudents';
import { useHodSubjects } from '@/hooks/useHodSubjects';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, X, Trash2, Mail, Users, Eye, Download, ShieldAlert, AlertTriangle, CircleCheck, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import * as XLSX from 'xlsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Student } from '@/types';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  AttendanceBar,
  RiskBadge,
  calcClassesNeeded,
  getAttendanceBg,
  getAttendanceColor,
  getRisk,
  sectionBadgeClass,
} from '@/components/shared/attendanceDesign';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

type StudentRow = Student & {
  academicYear?: number | null;
  academicYearLabel?: string;
  batchLabel?: string;
  avgAttendance?: number | null;
  riskLevel?: 'safe' | 'warning' | 'critical' | 'no-data';
};

export default function HodStudents() {
  const {
    filtered,
    search,
    setSearch,
    yearFilter,
    setYearFilter,
    subjectFilter,
    setSubjectFilter,
    sectionFilter,
    setSectionFilter,
    subjectOptions,
    yearCounts,
    isLoading,
    isError,
    errorMessage,
    refetchAll,
    deleteStudent,
    isDeleting,
  } = useHodStudents();
  const { subjects, bulkUpload, isBulkUploading } = useHodSubjects();
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [pendingDeleteStudent, setPendingDeleteStudent] = useState<Student | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newRegNo, setNewRegNo] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newYear, setNewYear] = useState<'2' | '3' | '4'>('2');
  const [newSection, setNewSection] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [createErrors, setCreateErrors] = useState<{ regNo?: string; name?: string; subjectCode?: string }>({});

  const selectedStudentDetails = useMemo(() => {
    if (!selectedStudent) return null;
    const row = selectedStudent as StudentRow;
    const enrolledSubjects = row.subjects.map((subjectCodeOrId) => {
      const subject = subjects.find((s) => s._id === subjectCodeOrId || s.code === subjectCodeOrId);
      return {
        id: subject?._id ?? subjectCodeOrId,
        name: subject?.name ?? 'Unknown Subject',
        code: subject?.code ?? subjectCodeOrId,
        faculty: subject?.faculty.length ? subject.faculty.map((f) => f.name).join(', ') : 'Unassigned',
        avgAttendance: subject?.avgAttendance ?? null,
        totalSessions: subject?.totalSessions ?? null,
      };
    });

    return {
      ...row,
      enrolledSubjects,
      overallAttendance: row.avgAttendance ?? null,
    };
  }, [selectedStudent, subjects]);

  const exportFilteredStudents = () => {
    const rows = filtered.map((student) => {
      const row = student as StudentRow;
      return {
        RegNo: row.regNo,
        Name: row.name,
        Year: row.academicYearLabel ?? '-',
        Section: row.section ?? '-',
        Batch: row.batchLabel ?? '-',
        Email: row.email,
        'Avg Attendance%': row.avgAttendance ?? '—',
        Risk: getRisk(typeof row.avgAttendance === 'number' ? row.avgAttendance : null),
        'Subjects Count': row.subjects.length,
      };
    });

    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Students');
    XLSX.writeFile(workbook, `hod_students_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const clearFilters = () => {
    setSearch('');
    setYearFilter('all');
    setSubjectFilter('all');
    setSectionFilter('all');
  };

  const totalStudents = filtered.length;
  const safeCount = filtered.filter((s) => {
    const pct = (s as StudentRow).avgAttendance;
    return typeof pct === 'number' && pct >= 75;
  }).length;
  const warningCount = filtered.filter((s) => {
    const pct = (s as StudentRow).avgAttendance;
    return typeof pct === 'number' && pct >= 65 && pct < 75;
  }).length;
  const criticalCount = filtered.filter((s) => {
    const pct = (s as StudentRow).avgAttendance;
    return typeof pct === 'number' && pct < 65;
  }).length;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Students"
        title="Student Management"
        description={`${filtered.length} students in current view across all active years and sections.`}
        actions={
          <Button size="sm" className="bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setCreateOpen(true)}>
            Create Student
          </Button>
        }
      />

      {isError && (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load students"
              description={errorMessage ?? 'Please check your connection and try again.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      )}

      {!isError && (
        <>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Card className="border-l-4 border-teal-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 rounded-lg bg-teal-50"><Users className="h-5 w-5 text-teal-600" /></div>
              <span className="text-xs text-teal-700 font-medium">Live view</span>
            </div>
            <p className="text-3xl font-bold">{totalStudents}</p>
            <p className="text-sm text-muted-foreground mt-1">Total Students</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 rounded-lg bg-green-50"><CircleCheck className="h-5 w-5 text-green-600" /></div>
              <span className="text-xs text-green-600 font-medium">at least 75%</span>
            </div>
            <p className="text-3xl font-bold">{safeCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Safe</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-yellow-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 rounded-lg bg-yellow-50"><TriangleAlert className="h-5 w-5 text-yellow-600" /></div>
              <span className="text-xs text-yellow-700 font-medium">65%-74%</span>
            </div>
            <p className="text-3xl font-bold">{warningCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Warning</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 rounded-lg bg-red-50"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
              <span className="text-xs text-red-700 font-medium">below 65%</span>
            </div>
            <p className="text-3xl font-bold">{criticalCount}</p>
            <p className="text-sm text-muted-foreground mt-1">Critical</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button className={cn('rounded-md border p-2 text-left transition-colors', yearFilter === '2' && 'bg-primary/5 border-primary/30')} onClick={() => setYearFilter('2')}>
            <p className="text-[11px] text-muted-foreground">2nd Year</p>
            <p className="text-lg font-bold">{yearCounts['2']}</p>
          </button>
          <button className={cn('rounded-md border p-2 text-left transition-colors', yearFilter === '3' && 'bg-primary/5 border-primary/30')} onClick={() => setYearFilter('3')}>
            <p className="text-[11px] text-muted-foreground">3rd Year</p>
            <p className="text-lg font-bold">{yearCounts['3']}</p>
          </button>
          <button className={cn('rounded-md border p-2 text-left transition-colors', yearFilter === '4' && 'bg-primary/5 border-primary/30')} onClick={() => setYearFilter('4')}>
            <p className="text-[11px] text-muted-foreground">4th Year</p>
            <p className="text-lg font-bold">{yearCounts['4']}</p>
          </button>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardContent className="p-3 flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, reg no, email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={yearFilter} onValueChange={(v) => setYearFilter(v as 'all' | '1' | '2' | '3' | '4' | 'unknown')}>
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue placeholder="Filter year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              <SelectItem value="2">2nd Year</SelectItem>
              <SelectItem value="3">3rd Year</SelectItem>
              <SelectItem value="4">4th Year</SelectItem>
            </SelectContent>
          </Select>

          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger className="w-full sm:w-[190px]">
              <SelectValue placeholder="Filter subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjectOptions.map((subjectCode) => (
                <SelectItem key={subjectCode} value={subjectCode}>{subjectCode}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sectionFilter} onValueChange={(v) => setSectionFilter(v as 'all' | 'A' | 'B' | 'C' | 'D')}>
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue placeholder="Filter section" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sections</SelectItem>
              <SelectItem value="A">Section A</SelectItem>
              <SelectItem value="B">Section B</SelectItem>
              <SelectItem value="C">Section C</SelectItem>
              <SelectItem value="D">Section D</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="ghost" onClick={clearFilters}>Reset</Button>
          <Button className="sm:ml-auto" variant="outline" onClick={exportFilteredStudents}>
            <Download className="h-4 w-4 mr-1" /> Export XLSX
          </Button>
        </CardContent>
      </Card>

      <div className="flex gap-4">
        {/* Table */}
        <div className="flex-1 min-w-0">
          <Card>
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10" />)}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0 rounded-lg border">
                <div className="min-w-[960px]">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-muted/40 border-b border-border">
                    <tr>
                      <th className="text-left p-2 sm:p-3 font-semibold sticky left-0 bg-muted/40 z-10">Year</th>
                      <th className="text-left p-2 sm:p-3 font-semibold">Section</th>
                      <th className="text-left p-2 sm:p-3 font-semibold">Reg No</th>
                      <th className="text-left p-2 sm:p-3 font-semibold">Name</th>
                      <th className="text-left p-2 sm:p-3 font-semibold hidden sm:table-cell">Batch</th>
                      <th className="text-right p-2 sm:p-3 font-semibold">Avg Attendance%</th>
                      <th className="text-left p-2 sm:p-3 font-semibold">Risk</th>
                      <th className="text-right p-2 sm:p-3 font-semibold">Subjects</th>
                      <th className="text-right p-2 sm:p-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(s => (
                      <tr
                        key={s._id}
                        onClick={() => setSelectedStudent(s)}
                        className={cn(
                          'border-b border-border/50 cursor-pointer transition-colors hover:bg-secondary/50',
                          selectedStudent?._id === s._id && 'bg-primary/5'
                        )}
                      >
                        <td className="p-2 sm:p-3 sticky left-0 bg-card">
                          <Badge variant="outline" className="text-[10px]">
                            {'academicYearLabel' in s ? (s as Student & { academicYearLabel?: string }).academicYearLabel ?? '-' : '-'}
                          </Badge>
                        </td>
                        <td className="p-2 sm:p-3">
                          <Badge variant="outline" className={cn('text-[10px] border', sectionBadgeClass((s as StudentRow).section))}>
                            SEC {(s as StudentRow).section ?? '-'}
                          </Badge>
                        </td>
                        <td className="p-2 sm:p-3 font-mono text-xs">{s.regNo}</td>
                        <td className="p-2 sm:p-3 font-medium">{s.name}</td>
                        <td className="p-2 sm:p-3 hidden sm:table-cell font-mono text-xs text-muted-foreground">
                          {'batchLabel' in s ? (s as Student & { batchLabel?: string }).batchLabel ?? '-' : '-'}
                        </td>
                        <td className={cn('p-2 sm:p-3 text-right font-bold', typeof (s as StudentRow).avgAttendance === 'number' ? getAttendanceColor((s as StudentRow).avgAttendance as number) : 'text-muted-foreground')}>
                          {typeof (s as StudentRow).avgAttendance === 'number' ? `${(s as StudentRow).avgAttendance}%` : '—'}
                        </td>
                        <td className="p-2 sm:p-3">
                          <RiskBadge pct={typeof (s as StudentRow).avgAttendance === 'number' ? (s as StudentRow).avgAttendance as number : null} />
                        </td>
                        <td className="p-2 sm:p-3 text-right">{s.subjects.length}</td>
                        <td className="p-2 sm:p-3 text-right">
                          <div className="inline-flex gap-1">
                            <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedStudent(s); }}>
                              <Eye className="h-3 w-3 mr-1" /> View
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              disabled={isDeleting}
                              onClick={e => { e.stopPropagation(); setPendingDeleteStudent(s); }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
                {filtered.length === 0 && (
                  <EmptyState
                    title="No students found"
                    description="Try adjusting your filters or upload a new student list."
                    icon={Users}
                    action={<Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>Create Student</Button>}
                  />
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Detail Panel */}
        <AnimatePresence>
          {selectedStudent && (
            <motion.div
              initial={{ opacity: 0, x: 20, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 360 }}
              exit={{ opacity: 0, x: 20, width: 0 }}
              className="hidden lg:block shrink-0"
            >
              <Card className="sticky top-20">
                <CardContent className="p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold">Student Details</h3>
                    <Button variant="ghost" size="icon" onClick={() => setSelectedStudent(null)} className="h-7 w-7">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="text-center">
                    <div className="h-16 w-16 rounded-full gradient-primary flex items-center justify-center text-xl font-bold text-primary-foreground mx-auto mb-2">
                      {selectedStudent.name.charAt(0)}
                    </div>
                    <p className="font-bold">{selectedStudent.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{selectedStudent.regNo}</p>
                      {'academicYearLabel' in selectedStudent && (
                        <p className="text-xs text-muted-foreground">{(selectedStudent as Student & { academicYearLabel?: string }).academicYearLabel}</p>
                      )}
                      {'batchLabel' in selectedStudent && (
                        <p className="text-xs text-muted-foreground">Batch {(selectedStudent as Student & { batchLabel?: string }).batchLabel}</p>
                      )}
                    {'section' in selectedStudent && (
                      <p className="text-xs text-muted-foreground">Section {(selectedStudent as StudentRow).section ?? '-'}</p>
                    )}
                    {selectedStudent.rollNo && (
                      <p className="text-xs text-muted-foreground">{selectedStudent.rollNo}</p>
                    )}
                  </div>

                  <div className={cn('rounded-lg border p-3', typeof selectedStudentDetails?.overallAttendance === 'number' ? getAttendanceBg(selectedStudentDetails.overallAttendance) : 'bg-muted/40 border-border')}>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Overall Attendance</p>
                      <span className={cn('text-lg font-bold', typeof selectedStudentDetails?.overallAttendance === 'number' ? getAttendanceColor(selectedStudentDetails.overallAttendance) : 'text-muted-foreground')}>
                        {typeof selectedStudentDetails?.overallAttendance === 'number' ? `${selectedStudentDetails.overallAttendance}%` : '—'}
                      </span>
                    </div>
                    {typeof selectedStudentDetails?.overallAttendance === 'number' ? (
                      <div className="mt-2">
                        <AttendanceBar percentage={selectedStudentDetails.overallAttendance} />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{selectedStudent.email}</span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Subject Breakdown</p>
                    {selectedStudentDetails?.enrolledSubjects.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left p-1.5">Subject</th>
                              <th className="text-left p-1.5">Code</th>
                              <th className="text-left p-1.5">Faculty</th>
                              <th className="text-right p-1.5">Attended</th>
                              <th className="text-right p-1.5">Total</th>
                              <th className="text-right p-1.5">%</th>
                              <th className="text-right p-1.5">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedStudentDetails.enrolledSubjects.map((subject) => (
                              <tr key={subject.id} className="border-b border-border/40 last:border-0">
                                <td className="p-1.5 truncate max-w-[120px]">{subject.name}</td>
                                <td className="p-1.5 font-mono">{subject.code}</td>
                                <td className="p-1.5 truncate max-w-[120px] text-muted-foreground">{subject.faculty}</td>
                                <td className="p-1.5 text-right">—</td>
                                <td className="p-1.5 text-right">{subject.totalSessions ?? '—'}</td>
                                <td className={cn('p-1.5 text-right font-semibold', typeof subject.avgAttendance === 'number' ? getAttendanceColor(subject.avgAttendance) : 'text-muted-foreground')}>
                                  {typeof subject.avgAttendance === 'number' ? `${subject.avgAttendance}%` : '—'}
                                </td>
                                <td className="p-1.5 text-right">
                                  <RiskBadge pct={typeof subject.avgAttendance === 'number' ? subject.avgAttendance : null} className="text-[10px]" />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">No subjects enrolled</p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Risk Summary (Approx)</p>
                    {selectedStudentDetails?.enrolledSubjects.length ? (
                      <div className="space-y-1 text-xs">
                        {selectedStudentDetails.enrolledSubjects.map((subject) => {
                          const needed = typeof subject.avgAttendance === 'number' && typeof subject.totalSessions === 'number'
                            ? calcClassesNeeded(
                                Math.round((subject.avgAttendance / 100) * subject.totalSessions),
                                subject.totalSessions
                              )
                            : null;
                          return (
                            <div key={`${subject.id}-risk`} className="flex justify-between">
                              <span className="font-mono">{subject.code}</span>
                              <span className="text-muted-foreground">
                                {needed === null ? 'Data unavailable' : needed.needed === 0 ? `Can skip ${needed.canSkip}` : `${needed.needed} classes needed`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No subject data available.</p>
                    )}
                  </div>

                  <Button variant="destructive" className="w-full" onClick={() => setPendingDeleteStudent(selectedStudent)}>
                    <ShieldAlert className="h-4 w-4 mr-1" /> Delete Student
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ConfirmDialog
        open={!!pendingDeleteStudent}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteStudent(null);
        }}
        title="Delete Student"
        description={pendingDeleteStudent ? `Remove ${pendingDeleteStudent.name} from the system and all assigned subjects? This action cannot be undone.` : ''}
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete Student'}
        onConfirm={() => {
          if (!pendingDeleteStudent) return;
          deleteStudent(pendingDeleteStudent._id);
          setPendingDeleteStudent(null);
        }}
        destructive
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Student</DialogTitle>
            <DialogDescription>
              Add a new student profile and assign at least one subject.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Registration Number</Label>
              <Input placeholder="e.g., 22A91A05A1" value={newRegNo} onChange={(e) => {
                setNewRegNo(e.target.value);
                setCreateErrors((prev) => ({ ...prev, regNo: undefined }));
              }} />
              {createErrors.regNo ? <p className="text-xs text-destructive">{createErrors.regNo}</p> : null}
            </div>

            <div className="space-y-1">
              <Label>Student Name</Label>
              <Input placeholder="e.g., Priya Reddy" value={newName} onChange={(e) => {
                setNewName(e.target.value);
                setCreateErrors((prev) => ({ ...prev, name: undefined }));
              }} />
              {createErrors.name ? <p className="text-xs text-destructive">{createErrors.name}</p> : null}
            </div>

            <div className="space-y-1">
              <Label>Email (Optional)</Label>
              <Input placeholder="student@college.edu" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </div>

            <div className="space-y-1">
              <Label>Year</Label>
            <Select value={newYear} onValueChange={(v) => setNewYear(v as '2' | '3' | '4')}>
              <SelectTrigger>
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2nd Year</SelectItem>
                <SelectItem value="3">3rd Year</SelectItem>
                <SelectItem value="4">4th Year</SelectItem>
              </SelectContent>
            </Select>
            </div>

            <div className="space-y-1">
              <Label>Section</Label>
            <Select value={newSection} onValueChange={(v) => setNewSection(v as 'A' | 'B' | 'C' | 'D')}>
              <SelectTrigger>
                <SelectValue placeholder="Section" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A">Section A</SelectItem>
                <SelectItem value="B">Section B</SelectItem>
                <SelectItem value="C">Section C</SelectItem>
                <SelectItem value="D">Section D</SelectItem>
              </SelectContent>
            </Select>
            </div>

            <div className="space-y-1">
              <Label>Assign Subject</Label>
            <Select value={newSubjectCode} onValueChange={setNewSubjectCode}>
              <SelectTrigger>
                <SelectValue placeholder="Assign Subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((subject) => (
                  <SelectItem key={subject._id} value={subject.code}>
                    {subject.name} ({subject.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {createErrors.subjectCode ? <p className="text-xs text-destructive">{createErrors.subjectCode}</p> : null}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                const nextErrors: { regNo?: string; name?: string; subjectCode?: string } = {};
                if (!newRegNo.trim()) nextErrors.regNo = 'Registration number is required';
                if (!newName.trim()) nextErrors.name = 'Student name is required';
                if (!newSubjectCode.trim()) nextErrors.subjectCode = 'Please select a subject';
                setCreateErrors(nextErrors);
                if (Object.keys(nextErrors).length > 0) return;

                bulkUpload({
                  subjectCode: newSubjectCode || undefined,
                  students: [{
                    regNo: newRegNo.trim(),
                    name: newName.trim(),
                    email: newEmail.trim() || undefined,
                    year: Number(newYear),
                    section: newSection,
                    subjectCode: newSubjectCode || undefined,
                  }],
                }, {
                  onSuccess: () => {
                    setCreateOpen(false);
                    setNewRegNo('');
                    setNewName('');
                    setNewEmail('');
                    setNewYear('2');
                    setNewSection('A');
                    setNewSubjectCode('');
                    setCreateErrors({});
                  },
                });
              }}
              disabled={isBulkUploading || !newRegNo.trim() || !newName.trim() || !newSubjectCode}
            >
              {isBulkUploading ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      )}
    </div>
  );
}
