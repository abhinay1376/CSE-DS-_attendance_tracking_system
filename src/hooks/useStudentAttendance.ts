import { useQuery } from '@tanstack/react-query'
import { studentGetAttendance } from '@/services/api'
import {
  buildSubjectAttendance,
  calcOverallPercentage,
} from '@/lib/attendanceCalc'

export function useStudentAttendance() {
  const {
    data: raw = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student-attendance'],
    queryFn: studentGetAttendance,
    staleTime: 1000 * 60 * 5, // 5 min cache
    retry: 2,
  })

  const subjects = buildSubjectAttendance(raw)

  const overallPercentage = calcOverallPercentage(
    raw.map((s) => ({ attended: s.attended, total: s.total }))
  )

  const atRiskSubjects = subjects.filter(
    (s) => s.riskLevel === 'critical' || s.riskLevel === 'warning'
  )

  const totalAttended = raw.reduce((sum, s) => sum + s.attended, 0)
  const totalClasses = raw.reduce((sum, s) => sum + s.total, 0)

  return {
    subjects,
    overallPercentage,
    atRiskSubjects,
    totalAttended,
    totalClasses,
    isLoading,
    isError,
    error: error ? (error as Error).message : null,
    refetchAll: refetch,
  }
}
