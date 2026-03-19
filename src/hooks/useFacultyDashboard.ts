import { useQuery, useQueries } from '@tanstack/react-query'
import { facultyGetAttendanceSessions, facultyGetSubjects } from '@/services/api'
import { format } from 'date-fns'

const TODAY = format(new Date(), 'yyyy-MM-dd')

export function useFacultyDashboard() {
  const subjectsQuery = useQuery({
    queryKey: ['faculty-subjects'],
    queryFn: facultyGetSubjects,
    staleTime: 1000 * 60 * 5,
  })

  const { data: subjects = [], isLoading } = subjectsQuery

  const sessionQueries = useQueries({
    queries: subjects.map((subject) => ({
      queryKey: ['faculty-sessions', subject._id],
      queryFn: () => facultyGetAttendanceSessions(subject._id),
      enabled: subjects.length > 0,
      staleTime: 1000 * 60,
    })),
  })

  const sessionsBySubject = subjects.map((sub, index) => {
    const sessions = sessionQueries[index]?.data ?? []
    const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date))
    const lastSession = sorted[sorted.length - 1]
    return {
      subjectId: sub._id,
      sessions,
      lastMarkedDate: lastSession?.date ?? null,
      markedToday: sessions.some((session) => session.date === TODAY),
    }
  })

  const todaysSessions = subjects.map((sub, index) => {
    const sessions = sessionQueries[index]?.data ?? []
    const marked = sessions.some((session) => session.date === TODAY)
    return {
      subjectId: sub._id,
      subjectCode: sub.code,
      subjectName: sub.name,
      section: sub.section,
      marked,
    }
  })

  const markedCount = todaysSessions.filter((session) => session.marked).length
  const avgValues = subjects
    .map((subject) => subject.avgAttendance)
    .filter((value): value is number => typeof value === 'number')
  const avgAttendance = avgValues.length
    ? Math.round(avgValues.reduce((sum, value) => sum + value, 0) / avgValues.length)
    : null

  const stats = {
    totalSubjects: subjects.length,
    markedCount,
    pendingCount: subjects.length - markedCount,
    avgAttendance,
  }

  const sessionsLoading = sessionQueries.some((query) => query.isLoading)
  const sessionsError = sessionQueries.find((query) => query.isError)?.error as Error | undefined

  const isError = subjectsQuery.isError || Boolean(sessionsError)
  const errorMessage = (subjectsQuery.error as Error | null)?.message || sessionsError?.message || null

  const refetchAll = async () => {
    await subjectsQuery.refetch()
    await Promise.all(sessionQueries.map((query) => query.refetch()))
  }

  return {
    subjects,
    todaysSessions,
    sessionsBySubject,
    stats,
    isLoading: isLoading || sessionsLoading,
    isError,
    errorMessage,
    refetchAll,
  }
}
