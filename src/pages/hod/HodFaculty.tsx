import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useHodDashboard } from '@/hooks/useHodDashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { BookOpen, Mail, Search, Users, X, ArrowRight, UserPlus } from 'lucide-react';
import type { Faculty } from '@/types';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';

function yearLabel(year?: number | null) {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  if (year === 4) return '4th Year';
  return '-';
}

export default function HodFaculty() {
  const { faculty, subjects, isLoading, isError, errorMessage, refetchAll } = useHodDashboard();
  const [selected, setSelected] = useState<Faculty | null>(null);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<'all' | '2' | '3' | '4'>('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');

  const facultyRows = useMemo(() => {
    return faculty.map((member) => {
      const assignedSubjects = member.subjects
        .map((code) => subjects.find((subject) => subject.code === code))
        .filter((subject): subject is NonNullable<typeof subject> => Boolean(subject));

      const years = Array.from(
        new Set(
          assignedSubjects
            .map((subject) => subject.year)
            .filter((year): year is number => Boolean(year) && year >= 1 && year <= 4)
            .sort((a, b) => a - b)
        )
      );

      const sections = Array.from(
        new Set(
          assignedSubjects
            .map((subject) => subject.section)
            .filter((section): section is 'A' | 'B' | 'C' | 'D' => Boolean(section))
            .sort()
        )
      );

      const attendanceValues = assignedSubjects
        .map((subject) => subject.avgAttendance)
        .filter((value): value is number => typeof value === 'number');

      const avgAttendance = attendanceValues.length
        ? Number((attendanceValues.reduce((sum, value) => sum + value, 0) / attendanceValues.length).toFixed(1))
        : null;

      const workloadBand = member.subjects.length >= 5 ? 'heavy' : member.subjects.length >= 3 ? 'normal' : 'light';
      const totalStudents = assignedSubjects.reduce((sum, subject) => sum + (subject.enrolledCount ?? 0), 0);
      const attentionSubjects = assignedSubjects.filter((subject) => typeof subject.avgAttendance === 'number' && subject.avgAttendance < 75).length;

      return {
        ...member,
        assignedSubjects,
        years,
        sections,
        avgAttendance,
        workloadBand,
        totalStudents,
        attentionSubjects,
      };
    });
  }, [faculty, subjects]);

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return facultyRows.filter((member) => {
      if (yearFilter !== 'all' && !member.years.includes(Number(yearFilter))) return false;
      if (sectionFilter !== 'all' && !member.sections.includes(sectionFilter)) return false;

      return (
        q.length === 0 ||
        member.name.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        member.subjects.some((code) => code.toLowerCase().includes(q))
      );
    });
  }, [facultyRows, search, yearFilter, sectionFilter]);

  const stats = useMemo(() => {
    const overloaded = facultyRows.filter((f) => f.subjects.length >= 5).length;
    const unassigned = facultyRows.filter((f) => f.subjects.length === 0).length;
    const values = facultyRows
      .map((f) => f.avgAttendance)
      .filter((value): value is number => typeof value === 'number');
    const avgAttendance = values.length
      ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1))
      : null;
    return {
      overloaded,
      unassigned,
      avgAttendance,
    };
  }, [facultyRows]);

  const selectedRow = useMemo(() => {
    if (!selected) return null;
    return facultyRows.find((row) => row._id === selected._id) ?? null;
  }, [facultyRows, selected]);

  const attendanceColor = (value?: number | null) => {
    if (typeof value !== 'number') return 'text-muted-foreground';
    if (value >= 75) return 'text-green-600';
    if (value >= 65) return 'text-yellow-600';
    return 'text-red-600';
  };

  const workloadDots = (count: number) => {
    const dotCount = count >= 3 ? 3 : count === 2 ? 2 : 1;
    const color = count >= 3 ? 'bg-red-500' : count === 2 ? 'bg-yellow-500' : 'bg-green-500';
    return { dotCount, color };
  };

  const joinYears = (years: number[]) => {
    if (years.length === 0) return '-';
    return years.map((year) => yearLabel(year)).join(' • ');
  };

  const joinSections = (sections: Array<'A' | 'B' | 'C' | 'D'>) => {
    if (sections.length === 0) return '-';
    return sections.map((section) => `SEC ${section}`).join(' • ');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Faculty"
        title="Faculty"
        description={`${faculty.length} faculty members`}
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load faculty data"
              description={errorMessage ?? 'Please retry and check your network.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : (
        <div className="flex gap-4 items-start">
          <div className="flex-1 space-y-3">
            <Card>
              <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="rounded-md border border-border p-2">
                  <p className="text-[11px] text-muted-foreground">Overloaded (5+ subjects)</p>
                  <p className="text-lg font-bold text-red-600">{stats.overloaded}</p>
                </div>
                <div className="rounded-md border border-border p-2">
                  <p className="text-[11px] text-muted-foreground">Unassigned Faculty</p>
                  <p className="text-lg font-bold text-amber-600">{stats.unassigned}</p>
                </div>
                <div className="rounded-md border border-border p-2">
                  <p className="text-[11px] text-muted-foreground">Overall Avg Attendance%</p>
                  <p className={cn('text-lg font-bold', attendanceColor(stats.avgAttendance))}>{typeof stats.avgAttendance === 'number' ? `${stats.avgAttendance}%` : '—'}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-3 space-y-3">
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, email or subject code"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={yearFilter} onValueChange={(v) => setYearFilter(v as 'all' | '2' | '3' | '4')}>
                    <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Filter year" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Years</SelectItem>
                      <SelectItem value="2">2nd Year</SelectItem>
                      <SelectItem value="3">3rd Year</SelectItem>
                      <SelectItem value="4">4th Year</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={sectionFilter} onValueChange={(v) => setSectionFilter(v as 'all' | 'A' | 'B' | 'C' | 'D')}>
                    <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Filter section" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sections</SelectItem>
                      <SelectItem value="A">Section A</SelectItem>
                      <SelectItem value="B">Section B</SelectItem>
                      <SelectItem value="C">Section C</SelectItem>
                      <SelectItem value="D">Section D</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={() => { setSearch(''); setYearFilter('all'); setSectionFilter('all'); }}>
                    Reset
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Faculty Directory</CardTitle>
              </CardHeader>
              <CardContent className="p-3">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  {filteredFaculty.map((member) => {
                    const { dotCount, color } = workloadDots(member.subjects.length);
                    return (
                      <Card key={member._id} className={cn('border-border/70', selected?._id === member._id && 'border-primary/40 bg-primary/5')}>
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full gradient-primary flex items-center justify-center text-sm font-bold text-primary-foreground shrink-0">
                                {member.name.charAt(0)}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{member.name}</p>
                                <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              {Array.from({ length: dotCount }).map((_, idx) => (
                                <span key={`${member._id}-dot-${idx}`} className={cn('h-2.5 w-2.5 rounded-full', color)} />
                              ))}
                            </div>
                          </div>

                          <div className="border-t border-border/60 pt-3 space-y-2 text-sm">
                            <div className="flex items-center gap-4">
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <BookOpen className="h-3.5 w-3.5" /> {member.subjects.length} subjects
                              </span>
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <Users className="h-3.5 w-3.5" /> {member.totalStudents} students
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">🎓 {joinYears(member.years)}</p>
                            <p className="text-xs text-muted-foreground">🔖 {joinSections(member.sections)}</p>
                            <div>
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-muted-foreground">📊 Avg</span>
                                <span className={cn('font-semibold', attendanceColor(member.avgAttendance))}>
                                  {typeof member.avgAttendance === 'number' ? `${member.avgAttendance}%` : '—'}
                                </span>
                              </div>
                              <Progress value={member.avgAttendance ?? 0} className="h-2" />
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <Button size="sm" variant="outline" onClick={() => setSelected(member)}>
                              View Details <ArrowRight className="h-3.5 w-3.5 ml-1" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
                {filteredFaculty.length === 0 && (
                  <EmptyState
                    title="No faculty found"
                    description="Try changing the search terms or filters."
                    icon={Mail}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <AnimatePresence>
            {selectedRow && (
              <motion.div
                initial={{ x: 420, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 420, opacity: 0 }}
                transition={{ duration: 0.24 }}
                className="hidden xl:block w-[460px] shrink-0"
              >
                <Card className="sticky top-20">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="font-bold">Faculty Details</h3>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelected(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 rounded-full gradient-primary flex items-center justify-center text-xl font-bold text-primary-foreground shrink-0">
                        {selectedRow.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold truncate">{selectedRow.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{selectedRow.email}</p>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-md border border-border">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border bg-muted/30">
                            <th className="text-left p-2 font-medium">Code</th>
                            <th className="text-left p-2 font-medium">Subject Name</th>
                            <th className="text-left p-2 font-medium">Year</th>
                            <th className="text-left p-2 font-medium">Section</th>
                            <th className="text-right p-2 font-medium">Students</th>
                            <th className="text-right p-2 font-medium">Avg%</th>
                            <th className="text-right p-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRow.assignedSubjects.map((sub) => (
                            <tr key={sub._id} className="border-b border-border/50 last:border-0">
                              <td className="p-2 font-mono">{sub.code}</td>
                              <td className="p-2 max-w-[160px] truncate">{sub.name}</td>
                              <td className="p-2">{yearLabel(sub.year)}</td>
                              <td className="p-2">SEC {sub.section ?? '-'}</td>
                              <td className="p-2 text-right">{sub.enrolledCount ?? 0}</td>
                              <td className={cn('p-2 text-right font-semibold', attendanceColor(sub.avgAttendance ?? null))}>
                                {typeof sub.avgAttendance === 'number' ? `${sub.avgAttendance}%` : '—'}
                              </td>
                              <td className="p-2 text-right">
                                {typeof sub.avgAttendance !== 'number' ? (
                                  <Badge variant="outline" className="text-[10px]">No Data</Badge>
                                ) : sub.avgAttendance >= 75 ? (
                                  <Badge className="text-[10px] bg-green-600 hover:bg-green-600">Safe</Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] border-red-300 text-red-700 bg-red-50">Needs Attention</Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="rounded-md border border-border p-2">
                        <p className="text-[10px] text-muted-foreground">Total Students Taught</p>
                        <p className="font-bold">{selectedRow.totalStudents}</p>
                      </div>
                      <div className="rounded-md border border-border p-2">
                        <p className="text-[10px] text-muted-foreground">Overall Avg Attendance</p>
                        <p className={cn('font-bold', attendanceColor(selectedRow.avgAttendance))}>
                          {typeof selectedRow.avgAttendance === 'number' ? `${selectedRow.avgAttendance}%` : '—'}
                        </p>
                      </div>
                      <div className="rounded-md border border-border p-2">
                        <p className="text-[10px] text-muted-foreground">Subjects Below 75%</p>
                        <p className="font-bold text-red-600">{selectedRow.attentionSubjects}</p>
                      </div>
                    </div>

                    <Button className="w-full" onClick={() => { window.location.href = '/hod/subjects'; }}>
                      <UserPlus className="h-4 w-4 mr-1" /> Assign New Subject
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      </>
      )}
    </div>
  );
}