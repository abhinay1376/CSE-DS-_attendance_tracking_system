import { useMemo, useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, Save, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hodGetStudents, hodGetSubjects, hodGetSessionAttendance, facultySubmitAttendance } from '@/services/api'
import { notifyError, notifySuccess, notifyWarning } from '@/lib/notify'
import { EmptyState } from '@/components/shared/EmptyState'
import { useAuthStore } from '@/store/authStore'
import { StepIndicator } from '@/components/shared/StepIndicator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { ErrorState } from '@/components/shared/ErrorState'

const TODAY = format(new Date(), 'yyyy-MM-dd')

type AttendanceEntry = { status: 'present' | 'absent'; active: boolean }

type StudentLike = {
  _id: string
  regNo: string
  rollNo?: string | null
  email: string
}

function buildStudentKeys(student: StudentLike) {
  const emailLocal = (student.email || '').split('@')[0]?.trim()
  return [student._id, student.regNo, student.rollNo ?? '', emailLocal ?? '']
    .map((value) => (value || '').trim())
    .filter(Boolean)
}

function findRecordForStudent(
  student: StudentLike,
  records: Array<{ studentId: string; status: 'present' | 'absent'; active: boolean; recordId?: string }>
) {
  const keys = new Set(buildStudentKeys(student))
  return records.find((row) => keys.has((row.studentId || '').trim()))
}

function deriveCurrentYear(student: { regNo: string; email: string; currentYear?: number | null }) {
  if (student.currentYear && student.currentYear >= 1 && student.currentYear <= 4) {
    return student.currentYear
  }

  const source = (student.regNo || student.email.split('@')[0] || '').trim()
  const match = source.match(/^(\d{2})/)
  if (!match) return null

  const admissionYear = 2000 + Number(match[1])
  const currentYear = new Date().getFullYear() - admissionYear + 1
  if (currentYear < 1 || currentYear > 4) return null

  return currentYear
}

function toYearLabel(year: number | null) {
  if (year === 1) return '1st Year'
  if (year === 2) return '2nd Year'
  if (year === 3) return '3rd Year'
  if (year === 4) return '4th Year'
  return '-'
}

export default function HodAttendance() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [date, setDate] = useState(TODAY)
  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all')
  const [attendance, setAttendance] = useState<Record<string, AttendanceEntry>>({})
  const [bulkAction, setBulkAction] = useState<'present' | 'absent' | null>(null)

  const subjectsQuery = useQuery({
    queryKey: ['hod-subjects'],
    queryFn: hodGetSubjects,
    staleTime: 1000 * 60 * 5,
  })

  const { data: subjects = [], isLoading: subjectsLoading } = subjectsQuery

  const studentsQuery = useQuery({
    queryKey: ['hod-students'],
    queryFn: hodGetStudents,
    staleTime: 1000 * 60 * 5,
  })

  const { data: students = [], isLoading: studentsLoading } = studentsQuery

  const selectedSubject = useMemo(
    () => subjects.find((s) => s._id === selectedSubjectId),
    [subjects, selectedSubjectId]
  )

  const { data: existingSession } = useQuery({
    queryKey: ['hod-session-attendance', selectedSubjectId, date],
    queryFn: () => hodGetSessionAttendance(selectedSubjectId, date),
    enabled: !!selectedSubjectId && !!date,
    staleTime: 0,
  })

  const eligibleStudents = useMemo(() => {
    if (!selectedSubject) return []

    const existingStudentIds = new Set((existingSession?.records || []).map((row) => (row.studentId || '').trim()))

    return students
      .filter((student) => {
        const enrolledInSubject =
          student.subjects.includes(selectedSubject._id) ||
          student.subjects.includes(selectedSubject.code)

        const matchedFromExisting = buildStudentKeys(student).some((key) => existingStudentIds.has(key))

        return enrolledInSubject || matchedFromExisting
      })
      .map((student) => {
        const currentYear = deriveCurrentYear(student)
        return {
          ...student,
          currentYear,
          currentYearLabel: student.currentYearLabel ?? toYearLabel(currentYear),
        }
      })
  }, [students, selectedSubject, existingSession])

  const filteredStudents = useMemo(() => {
    let result = eligibleStudents

    if (sectionFilter !== 'all') {
      result = result.filter((student) => student.section === sectionFilter)
    }

    if (!search.trim()) return result
    const q = search.toLowerCase()
    return result.filter((student) =>
      student.name.toLowerCase().includes(q) ||
      student.regNo.toLowerCase().includes(q) ||
      (student.rollNo ?? '').toLowerCase().includes(q)
    )
  }, [eligibleStudents, search, sectionFilter])

  useEffect(() => {
    if (!selectedSubjectId) {
      setAttendance({})
      return
    }

    const sessionRecords = existingSession?.records || []

    const initial: Record<string, AttendanceEntry> = {}
    for (const student of eligibleStudents) {
      const row = findRecordForStudent(student, sessionRecords)
      initial[student._id] = {
        status: row?.status ?? 'present',
        active: Boolean(row?.active),
      }
    }

    setAttendance(initial)
  }, [selectedSubjectId, eligibleStudents, existingSession])

  const presentCount = Object.values(attendance).filter((entry) => entry.status === 'present').length
  const absentCount = Object.values(attendance).filter((entry) => entry.status === 'absent').length
  const hasExistingSession = (existingSession?.records?.length || 0) > 0
  const isFutureDate = date > TODAY
  const currentStep = !selectedSubjectId ? 0 : !date ? 1 : 2

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSubjectId) throw new Error('Select a subject')
      if (isFutureDate) throw new Error('Attendance cannot be created for a future date')

      const sessionRecords = existingSession?.records || []

      const payload = eligibleStudents.map((student) => ({
        id: findRecordForStudent(student, sessionRecords)?.recordId || `${student._id}#${selectedSubjectId}#${date}`,
        studentId: student._id,
        subjectId: selectedSubjectId,
        date,
        status: attendance[student._id]?.status ?? 'present',
        active: attendance[student._id]?.active ?? false,
        facultyEmail: user?.email ?? '',
        createdAt: new Date().toISOString(),
      }))

      return facultySubmitAttendance(payload)
    },
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['hod-session-attendance', selectedSubjectId, date] })
      notifySuccess(hasExistingSession ? 'Attendance modified' : 'Attendance created', `${result.saved} records saved for ${date}.`)
    },
    onError: (error: Error) => {
      notifyError('Could not save attendance', error.message || 'Try again in a moment.')
    },
  })

  const toggleStatus = (studentId: string) => {
    setAttendance((prev) => {
      const current = prev[studentId] || { status: 'present', active: false }
      const nextStatus = current.status === 'present' ? 'absent' : 'present'
      return {
        ...prev,
        [studentId]: {
          ...current,
          status: nextStatus,
          active: nextStatus === 'absent' ? false : current.active,
        },
      }
    })
  }

  const markAll = (status: 'present' | 'absent') => {
    setAttendance((prev) => {
      const updated = { ...prev }
      for (const student of eligibleStudents) {
        updated[student._id] = {
          status,
          active: status === 'absent' ? false : (updated[student._id]?.active ?? false),
        }
      }
      return updated
    })
  }

  if (subjectsLoading || studentsLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Attendance Corrections</h1>
        <Card><CardContent className="p-8 text-center text-muted-foreground">Loading...</CardContent></Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Attendance"
        title="Attendance Corrections"
        description="HOD can create or modify subject attendance for today or past dates."
      />

      {(subjectsQuery.isError || studentsQuery.isError) && (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load attendance data"
              description={
                (subjectsQuery.error as Error | null)?.message ||
                (studentsQuery.error as Error | null)?.message ||
                'Please try again.'
              }
              onRetry={() => {
                void subjectsQuery.refetch()
                void studentsQuery.refetch()
              }}
            />
          </CardContent>
        </Card>
      )}

      {!(subjectsQuery.isError || studentsQuery.isError) && (
        <>

      <Card>
        <CardContent className="p-3">
          <StepIndicator
            steps={['Select Subject', 'Pick Date', 'Mark Students']}
            currentStep={currentStep}
            className="mb-0"
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-3 flex flex-wrap gap-2 items-center">
          <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
            <SelectTrigger className="w-full sm:w-[280px]"><SelectValue placeholder="Select subject" /></SelectTrigger>
            <SelectContent>
              {subjects.map((sub) => (
                <SelectItem key={sub._id} value={sub._id}>
                  {sub.name} ({sub.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="date"
            value={date}
            max={TODAY}
            onChange={(e) => {
              const nextDate = e.target.value
              if (nextDate > TODAY) {
                setDate(TODAY)
                notifyWarning('Future date blocked', 'Please choose today or an earlier date.')
                return
              }
              setDate(nextDate)
            }}
            className="w-full sm:w-[180px]"
          />

          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search student..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              disabled={!selectedSubjectId}
            />
          </div>

          <Select value={sectionFilter} onValueChange={(value) => setSectionFilter(value as 'all' | 'A' | 'B' | 'C' | 'D')}>
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue placeholder="Section" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sections</SelectItem>
              <SelectItem value="A">Section A</SelectItem>
              <SelectItem value="B">Section B</SelectItem>
              <SelectItem value="C">Section C</SelectItem>
              <SelectItem value="D">Section D</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="outline" onClick={() => setBulkAction('present')} disabled={!selectedSubjectId}>All Present</Button>
          <Button variant="outline" onClick={() => setBulkAction('absent')} disabled={!selectedSubjectId}>All Absent</Button>
        </CardContent>
      </Card>

      {selectedSubjectId && (
        <Alert>
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>{hasExistingSession ? 'Modify Attendance' : 'Create Attendance'}</AlertTitle>
          <AlertDescription>
            {hasExistingSession
              ? `Editing existing attendance for ${date}.`
              : `No existing attendance for ${date}. Saving will create a new session.`}
          </AlertDescription>
        </Alert>
      )}

      {selectedSubjectId && isFutureDate && (
        <Alert variant="destructive">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>Future Date Not Allowed</AlertTitle>
          <AlertDescription>
            Attendance can only be created or modified for today or previous dates.
          </AlertDescription>
        </Alert>
      )}

      {!selectedSubjectId ? (
        <Card>
          <CardContent>
            <EmptyState
              title="Select a subject"
              description="Choose a subject to start attendance corrections."
              icon={ShieldCheck}
            />
          </CardContent>
        </Card>
      ) : eligibleStudents.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No students enrolled"
              description="Assign students to this subject to start recording attendance."
              icon={ShieldCheck}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              {selectedSubject?.name} · {date}
              <span className="ml-3 text-muted-foreground font-normal">{presentCount} Present / {absentCount} Absent</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px] sticky left-0 bg-card z-10">Roll No</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="w-[120px]">Year</TableHead>
                  <TableHead className="w-[140px]">Status</TableHead>
                  <TableHead className="w-[160px] text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student) => {
                  const isPresent = attendance[student._id]?.status === 'present'
                  return (
                    <TableRow key={student._id}>
                      <TableCell className="font-mono text-xs sticky left-0 bg-card">{student.rollNo ?? student.regNo}</TableCell>
                      <TableCell className="font-medium">{student.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{student.currentYearLabel ?? '-'}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn(isPresent ? 'bg-success/10 text-success border border-success/20' : 'bg-destructive/10 text-destructive border border-destructive/20')}>
                          {isPresent ? 'Present' : 'Absent'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant={isPresent ? 'outline' : 'default'}
                          onClick={() => toggleStatus(student._id)}
                        >
                          {isPresent ? 'Mark Absent' : 'Mark Present'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            </div>
            {filteredStudents.length === 0 && (
              <EmptyState
                title="No matches"
                description="Try adjusting your search or filters."
                icon={Search}
              />
            )}
          </CardContent>
        </Card>
      )}

      <div className="sticky bottom-16 lg:bottom-0 z-20">
        <Card className="shadow-lg border-primary/20">
          <CardContent className="p-3 flex items-center justify-between">
            <div className="flex gap-4 text-sm">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4 text-success" />
                <span className="font-bold">{presentCount}</span> Present
              </span>
              <span className="flex items-center gap-1">
                <XCircle className="h-4 w-4 text-destructive" />
                <span className="font-bold">{absentCount}</span> Absent
              </span>
            </div>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!selectedSubjectId || eligibleStudents.length === 0 || saveMutation.isPending || isFutureDate}
            >
              <Save className="h-4 w-4 mr-1" />
              {saveMutation.isPending ? 'Saving...' : hasExistingSession ? 'Modify Attendance' : 'Create Attendance'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={bulkAction !== null} onOpenChange={(open) => { if (!open) setBulkAction(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{bulkAction === 'present' ? 'Mark everyone present?' : 'Mark everyone absent?'}</DialogTitle>
            <DialogDescription>
              {bulkAction ? `This will update ${eligibleStudents.length} students in the current session.` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkAction(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (bulkAction) markAll(bulkAction)
                setBulkAction(null)
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      )}
    </div>
  )
}
