import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { hodGetStudents, hodDeleteStudent, hodGetSubjects } from '@/services/api'
import { notifyError, notifySuccess } from '@/lib/notify'

type YearFilter = 'all' | '1' | '2' | '3' | '4' | 'unknown'
type SectionFilter = 'all' | 'A' | 'B' | 'C' | 'D'

function deriveAdmissionYear(student: { regNo?: string; email?: string }): number | null {
  const fromRegNo = student.regNo?.trim() ?? ''
  const fromEmail = student.email?.split('@')[0]?.trim() ?? ''
  const source = fromRegNo.length > 0 ? fromRegNo : fromEmail

  const match = source.match(/^(\d{2})/)
  if (!match) return null

  const yy = Number(match[1])
  if (!Number.isFinite(yy)) return null

  return 2000 + yy
}

function deriveAcademicYear(admissionYear: number | null): 1 | 2 | 3 | 4 | null {
  if (!admissionYear) return null

  const nowYear = new Date().getFullYear()
  const year = nowYear - admissionYear + 1
  if (year < 1 || year > 4) return null

  return year as 1 | 2 | 3 | 4
}

function getAttendanceColorBand(avgAttendance: number | null) {
  if (avgAttendance === null) return 'no-data' as const
  if (avgAttendance < 65) return 'critical' as const
  if (avgAttendance < 75) return 'warning' as const
  return 'safe' as const
}

export function useHodStudents() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [yearFilter, setYearFilter] = useState<YearFilter>('all')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all')

  const studentsQuery = useQuery({
    queryKey: ['hod-students'],
    queryFn: hodGetStudents,
    staleTime: 1000 * 60 * 5,
  })

  const { data: students = [], isLoading } = studentsQuery

  const subjectsQuery = useQuery({
    queryKey: ['hod-subjects'],
    queryFn: hodGetSubjects,
    staleTime: 1000 * 60 * 5,
  })

  const { data: subjects = [] } = subjectsQuery

  const deleteMutation = useMutation({
    mutationFn: hodDeleteStudent,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hod-students'] })
      notifySuccess('Student removed', 'The student and subject mappings were deleted.')
    },
    onError: (err: Error) => notifyError('Could not remove student', err.message),
  })

  const subjectByKey = useMemo(() => {
    const map = new Map<string, { avgAttendance?: number | null; code: string }>()
    for (const subject of subjects) {
      map.set(subject._id, subject)
      map.set(subject.code, subject)
    }
    return map
  }, [subjects])

  const studentsWithDerivedMeta = useMemo(() => {
    return students.map((student) => {
      const admissionYear = student.admissionYear ?? deriveAdmissionYear(student)
      const academicYear = student.currentYear && student.currentYear >= 1 && student.currentYear <= 4
        ? (student.currentYear as 1 | 2 | 3 | 4)
        : deriveAcademicYear(admissionYear)

      const subjectCodes = student.subjects
        .map((value) => subjectByKey.get(value)?.code ?? value)
        .filter((value) => value && value.trim().length > 0)

      const subjectScores = student.subjects
        .map((id) => subjectByKey.get(id)?.avgAttendance)
        .filter((value): value is number => typeof value === 'number')

      const avgAttendance = subjectScores.length > 0
        ? Math.round(subjectScores.reduce((sum, val) => sum + val, 0) / subjectScores.length)
        : null

      const colorBand = getAttendanceColorBand(avgAttendance)
      const riskLevel = colorBand === 'no-data' ? 'no-data' : colorBand

      return {
        ...student,
        subjects: subjectCodes,
        admissionYear,
        academicYear,
        academicYearLabel: academicYear ? `${academicYear}${academicYear === 1 ? 'st' : academicYear === 2 ? 'nd' : academicYear === 3 ? 'rd' : 'th'} Year` : '-',
        batchLabel: admissionYear ? `${admissionYear}-${String(admissionYear + 4).slice(2)}` : '-',
        avgAttendance,
        riskLevel,
      }
    })
  }, [students, subjectByKey])

  const subjectOptions = useMemo(() => {
    const unique = new Set<string>()
    for (const student of studentsWithDerivedMeta) {
      for (const subjectCode of student.subjects) unique.add(subjectCode)
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  }, [studentsWithDerivedMeta])

  const yearCounts = useMemo(() => {
    const counts: Record<Exclude<YearFilter, 'all'>, number> = {
      '1': 0,
      '2': 0,
      '3': 0,
      '4': 0,
      unknown: 0,
    }

    for (const student of studentsWithDerivedMeta) {
      if (!student.academicYear) {
        counts.unknown += 1
      } else {
        counts[String(student.academicYear) as '1' | '2' | '3' | '4'] += 1
      }
    }

    return counts
  }, [studentsWithDerivedMeta])

  const filtered = useMemo(() => {
    let result = studentsWithDerivedMeta

    if (yearFilter !== 'all') {
      result = result.filter((student) => {
        if (yearFilter === 'unknown') return !student.academicYear
        return String(student.academicYear) === yearFilter
      })
    }

    if (subjectFilter !== 'all') {
      result = result.filter((student) => student.subjects.includes(subjectFilter))
    }

    if (sectionFilter !== 'all') {
      result = result.filter((student) => student.section === sectionFilter)
    }

    if (!search.trim()) return result

    const q = search.toLowerCase()
    return result.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.regNo.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.academicYearLabel.toLowerCase().includes(q) ||
        s.batchLabel.toLowerCase().includes(q)
    )
  }, [studentsWithDerivedMeta, yearFilter, subjectFilter, sectionFilter, search])

  return {
    students: studentsWithDerivedMeta,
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
    isError: studentsQuery.isError || subjectsQuery.isError,
    errorMessage:
      (studentsQuery.error as Error | null)?.message ||
      (subjectsQuery.error as Error | null)?.message ||
      null,
    refetchAll: async () => {
      await Promise.all([studentsQuery.refetch(), subjectsQuery.refetch()])
    },
    deleteStudent: deleteMutation.mutate,
    isDeleting: deleteMutation.isPending,
  }
}
