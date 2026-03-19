import { useMemo, useState } from 'react';
import { useHodSubjects } from '@/hooks/useHodSubjects';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Trash2, UserPlus, Search, BookOpen, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

type YearFilter = 'all' | '1' | '2' | '3' | '4' | 'unknown';
type SectionCode = 'A' | 'B' | 'C' | 'D';
type SubjectType = 'theory' | 'lab';

type SubjectLocalEdit = {
  name?: string;
  type?: SubjectType;
};

function yearLabel(year?: number | null) {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  if (year === 4) return '4th Year';
  return '-';
}

function detectType(name: string, code: string): SubjectType {
  const text = `${name} ${code}`.toLowerCase();
  if (text.includes('lab') || text.includes('practical') || text.includes('workshop')) return 'lab';
  return 'theory';
}

function getAttendanceColor(avg?: number) {
  if (typeof avg !== 'number') return 'text-muted-foreground';
  if (avg >= 75) return 'text-green-600';
  if (avg >= 65) return 'text-yellow-600';
  return 'text-red-600';
}

function sectionClass(section?: SectionCode) {
  if (section === 'A') return 'bg-blue-50 border-blue-200 text-blue-700';
  if (section === 'B') return 'bg-purple-50 border-purple-200 text-purple-700';
  if (section === 'C') return 'bg-orange-50 border-orange-200 text-orange-700';
  if (section === 'D') return 'bg-green-50 border-green-200 text-green-700';
  return 'bg-muted border-border text-muted-foreground';
}

function typeBadgeClass(type: SubjectType) {
  if (type === 'lab') return 'bg-purple-50 border-purple-300 text-purple-700';
  return 'bg-blue-50 border-blue-300 text-blue-700';
}

export default function HodSubjects() {
  const { subjects, faculty, isLoading, isError, errorMessage, refetchAll, createSubject, deleteSubject, assignFaculty, isCreating, isDeleting, isAssigning } = useHodSubjects();

  const [createOpen, setCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newYear, setNewYear] = useState<'2' | '3' | '4'>('2');
  const [newSection, setNewSection] = useState<SectionCode>('A');
  const [newType, setNewType] = useState<SubjectType>('theory');
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionCode>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | SubjectType>('all');
  const [search, setSearch] = useState('');

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignSubjectId, setAssignSubjectId] = useState<string | null>(null);
  const [assignEmail, setAssignEmail] = useState('');
  const [pendingDeleteSubject, setPendingDeleteSubject] = useState<{ id: string; name: string } | null>(null);
  const [localEdits, setLocalEdits] = useState<Record<string, SubjectLocalEdit>>({});
  const [editOpen, setEditOpen] = useState(false);
  const [editSubjectId, setEditSubjectId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<SubjectType>('theory');
  const [localTypeByCode, setLocalTypeByCode] = useState<Record<string, SubjectType>>({});

  const mergedSubjects = useMemo(() => {
    return subjects.map((subject) => {
      const edit = localEdits[subject._id];
      return {
        ...subject,
        name: edit?.name ?? subject.name,
        type: edit?.type ?? localTypeByCode[subject.code] ?? detectType(subject.name, subject.code),
      };
    });
  }, [subjects, localEdits, localTypeByCode]);

  const editSubject = useMemo(() => {
    if (!editSubjectId) return null;
    return mergedSubjects.find((subject) => subject._id === editSubjectId) ?? null;
  }, [editSubjectId, mergedSubjects]);

  const handleCreate = () => {
    if (!newCode.trim() || !newName.trim()) return;
    const code = newCode.trim().toUpperCase();
    createSubject({ code, name: newName.trim(), year: Number(newYear), section: newSection }, {
      onSuccess: () => {
        setLocalTypeByCode((prev) => ({ ...prev, [code]: newType }));
        setCreateOpen(false);
        setNewCode('');
        setNewName('');
        setNewYear('2');
        setNewSection('A');
        setNewType('theory');
      },
    });
  };

  const handleAssign = () => {
    if (!assignSubjectId || !assignEmail) return;
    assignFaculty({ subjectId: assignSubjectId, facultyEmail: assignEmail }, {
      onSuccess: () => {
        setAssignOpen(false);
        setAssignSubjectId(null);
        setAssignEmail('');
      },
    });
  };

  const yearCounts = useMemo(() => {
    const counts: Record<Exclude<YearFilter, 'all'>, number> = {
      '1': 0,
      '2': 0,
      '3': 0,
      '4': 0,
      unknown: 0,
    };

    for (const subject of mergedSubjects) {
      const key = subject.year ? String(subject.year) : 'unknown';
      if (key === '1' || key === '2' || key === '3' || key === '4') counts[key] += 1;
      else counts.unknown += 1;
    }

    return counts;
  }, [mergedSubjects]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();

    return mergedSubjects.filter((subject) => {
      if (yearFilter !== 'all') {
        const key = subject.year ? String(subject.year) : 'unknown';
        if (key !== yearFilter) return false;
      }

      if (sectionFilter !== 'all' && subject.section !== sectionFilter) return false;
      if (typeFilter !== 'all' && subject.type !== typeFilter) return false;

      if (!q) return true;
      const facultyText = subject.faculty.map((f) => `${f.name} ${f.email}`).join(' ').toLowerCase();
      return (
        subject.code.toLowerCase().includes(q) ||
        subject.name.toLowerCase().includes(q) ||
        yearLabel(subject.year).toLowerCase().includes(q) ||
        String(subject.section ?? '').toLowerCase().includes(q) ||
        String(subject.type ?? '').toLowerCase().includes(q) ||
        facultyText.includes(q)
      );
    });
  }, [mergedSubjects, yearFilter, sectionFilter, typeFilter, search]);

  const openEdit = (subjectId: string) => {
    const subject = mergedSubjects.find((s) => s._id === subjectId);
    if (!subject) return;
    setEditSubjectId(subjectId);
    setEditName(subject.name);
    setEditType((subject.type ?? 'theory') as SubjectType);
    setEditOpen(true);
  };

  const saveEdit = () => {
    if (!editSubjectId) return;
    const target = mergedSubjects.find((s) => s._id === editSubjectId);
    setLocalEdits((prev) => ({
      ...prev,
      [editSubjectId]: {
        name: editName.trim() || target?.name,
        type: editType,
      },
    }));
    if (target?.code) {
      setLocalTypeByCode((prev) => ({
        ...prev,
        [target.code]: editType,
      }));
    }
    setEditOpen(false);
    setEditSubjectId(null);
    setEditName('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Subjects"
        title="Subjects"
        description={`${filteredSubjects.length} subjects in current view`}
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> New Subject
          </Button>
        }
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load subjects"
              description={errorMessage ?? 'Please check your connection and try again.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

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

      <Card>
        <CardContent className="p-3 flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" placeholder="Search by subject code, name, faculty..." />
          </div>
          <Select value={yearFilter} onValueChange={(v) => setYearFilter(v as YearFilter)}>
            <SelectTrigger className="w-full sm:w-[170px]"><SelectValue placeholder="Filter year" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              <SelectItem value="2">2nd Year</SelectItem>
              <SelectItem value="3">3rd Year</SelectItem>
              <SelectItem value="4">4th Year</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sectionFilter} onValueChange={(v) => setSectionFilter(v as 'all' | SectionCode)}>
            <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Filter section" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sections</SelectItem>
              <SelectItem value="A">Section A</SelectItem>
              <SelectItem value="B">Section B</SelectItem>
              <SelectItem value="C">Section C</SelectItem>
              <SelectItem value="D">Section D</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as 'all' | SubjectType)}>
            <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="Filter type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="theory">Theory</SelectItem>
              <SelectItem value="lab">Lab</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => { setSearch(''); setYearFilter('all'); setSectionFilter('all'); setTypeFilter('all'); }}>Reset</Button>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-12" />)}
        </div>
      ) : filteredSubjects.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No subjects yet"
              description="Create your first subject to start assigning faculty and building timetables."
              icon={BookOpen}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 font-semibold sticky left-0 bg-card z-10">Year</th>
                  <th className="text-left p-3 font-semibold">Section</th>
                  <th className="text-left p-3 font-semibold">Code</th>
                  <th className="text-left p-3 font-semibold">Subject Name</th>
                  <th className="text-left p-3 font-semibold">Type</th>
                  <th className="text-left p-3 font-semibold hidden lg:table-cell">Faculty</th>
                  <th className="text-right p-3 font-semibold">Students</th>
                  <th className="text-right p-3 font-semibold">Avg%</th>
                  <th className="text-right p-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubjects.map((sub) => (
                  <tr key={sub._id} className="border-b border-border/50 last:border-0">
                    <td className="p-3 sticky left-0 bg-card">
                      <Badge variant="outline" className="text-[10px]">{yearLabel(sub.year)}</Badge>
                    </td>
                    <td className="p-3">
                      <Badge variant="outline" className={cn('text-[10px]', sectionClass(sub.section as SectionCode | undefined))}>
                        SEC {sub.section ?? '-'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <span className="font-mono text-xs">{sub.code}</span>
                    </td>
                    <td className="p-3 font-medium">{sub.name}</td>
                    <td className="p-3">
                      <Badge variant="outline" className={cn('text-[10px] capitalize', typeBadgeClass(sub.type as SubjectType))}>
                        {sub.type === 'lab' ? 'Lab' : 'Theory'}
                      </Badge>
                    </td>
                    <td className="p-3 hidden lg:table-cell text-xs text-muted-foreground">
                      {sub.faculty.length > 0 ? sub.faculty.map((f) => f.name).join(', ') : 'No faculty assigned'}
                    </td>
                    <td className="p-3 text-right">{sub.enrolledCount ?? 0}</td>
                    <td className={cn('p-3 text-right font-semibold', getAttendanceColor(sub.avgAttendance))}>{sub.avgAttendance !== undefined ? `${sub.avgAttendance}%` : '—'}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => { setAssignSubjectId(sub._id); setAssignEmail(''); setAssignOpen(true); }}>
                          <UserPlus className="h-3 w-3 mr-1" /> Assign
                        </Button>
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => openEdit(sub._id)}>
                          <Pencil className="h-3 w-3 mr-1" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" disabled={isDeleting} onClick={() => setPendingDeleteSubject({ id: sub._id, name: sub.name })}>
                          <Trash2 className="h-3 w-3 mr-1" /> Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Create Subject Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Subject</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Subject code (auto uppercase, e.g., CS302)"
              value={newCode}
              onChange={e => setNewCode(e.target.value.toUpperCase())}
            />
            <Input placeholder="Subject name (e.g., Data Structures Lab)" value={newName} onChange={e => setNewName(e.target.value)} />
            <Select value={newYear} onValueChange={(value) => setNewYear(value as '2' | '3' | '4')}>
              <SelectTrigger>
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2nd Year</SelectItem>
                <SelectItem value="3">3rd Year</SelectItem>
                <SelectItem value="4">4th Year</SelectItem>
              </SelectContent>
            </Select>
            <Select value={newSection} onValueChange={(value) => setNewSection(value as SectionCode)}>
              <SelectTrigger>
                <SelectValue placeholder="Select section" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A">Section A</SelectItem>
                <SelectItem value="B">Section B</SelectItem>
                <SelectItem value="C">Section C</SelectItem>
                <SelectItem value="D">Section D</SelectItem>
              </SelectContent>
            </Select>
            <Select value={newType} onValueChange={(value) => setNewType(value as SubjectType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select subject type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="theory">Theory</SelectItem>
                <SelectItem value="lab">Lab</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={isCreating || !newCode.trim() || !newName.trim()}>
              {isCreating ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Subject</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">
            You can edit subject name and type. Code, year, and section are locked to protect linked records.
          </p>
          <div className="space-y-3">
            <Input value={editSubject?.code ?? ''} disabled placeholder="Subject code" />
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Subject name" />
            <Input value={yearLabel(editSubject?.year)} disabled placeholder="Year" />
            <Input value={editSubject?.section ? `Section ${editSubject.section}` : '-'} disabled placeholder="Section" />
            <Select value={editType} onValueChange={(value) => setEditType(value as SubjectType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="theory">Theory</SelectItem>
                <SelectItem value="lab">Lab</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Faculty Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Faculty</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Select a faculty member. Already assigned faculty is highlighted.
          </p>
          <Select value={assignEmail} onValueChange={setAssignEmail}>
            <SelectTrigger>
              <SelectValue placeholder="Select faculty..." />
            </SelectTrigger>
            <SelectContent>
              {faculty.map(f => {
                const selectedSubject = mergedSubjects.find((s) => s._id === assignSubjectId);
                const alreadyAssigned = selectedSubject?.faculty.some((sf) => sf.email.toLowerCase() === f.email.toLowerCase()) ?? false;
                return (
                  <SelectItem key={f._id} value={f.email}>
                    <div className="flex flex-col">
                      <span className={cn('font-medium', alreadyAssigned && 'text-green-700')}>
                        {f.name} ({f.email})
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Currently assigned to {f.subjects.length} subjects {alreadyAssigned ? '• Already assigned to this subject' : ''}
                      </span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={handleAssign} disabled={isAssigning || !assignEmail}>
              {isAssigning ? 'Assigning...' : 'Assign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pendingDeleteSubject}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteSubject(null);
        }}
        title="Delete Subject"
        description={pendingDeleteSubject ? `Delete ${pendingDeleteSubject.name} and remove all faculty and student mappings linked to it? This action cannot be undone.` : ''}
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete Subject'}
        onConfirm={() => {
          if (!pendingDeleteSubject) return;
          deleteSubject(pendingDeleteSubject.id);
          setPendingDeleteSubject(null);
        }}
        destructive
      />
      </>
      )}
    </div>
  );
}
