import { useQuery } from '@tanstack/react-query'
import {
  hodGetStats,
  hodGetFaculty,
  hodGetStudents,
  hodGetSubjects,
  hodGetTickets,
} from '@/services/api'

export function useHodDashboard() {
  const statsQuery = useQuery({
    queryKey: ['hod-stats'],
    queryFn: hodGetStats,
    staleTime: 1000 * 60 * 2,
  })

  const facultyQuery = useQuery({
    queryKey: ['hod-faculty'],
    queryFn: hodGetFaculty,
    staleTime: 1000 * 60 * 5,
  })

  const studentsQuery = useQuery({
    queryKey: ['hod-students'],
    queryFn: hodGetStudents,
    staleTime: 1000 * 60 * 5,
  })

  const subjectsQuery = useQuery({
    queryKey: ['hod-subjects'],
    queryFn: hodGetSubjects,
    staleTime: 1000 * 60 * 5,
  })

  const ticketsQuery = useQuery({
    queryKey: ['hod-tickets'],
    queryFn: hodGetTickets,
    staleTime: 1000 * 60 * 2,
  })

  const isLoading =
    statsQuery.isLoading ||
    facultyQuery.isLoading ||
    studentsQuery.isLoading ||
    subjectsQuery.isLoading ||
    ticketsQuery.isLoading

  const isError =
    statsQuery.isError ||
    facultyQuery.isError ||
    studentsQuery.isError ||
    subjectsQuery.isError ||
    ticketsQuery.isError

  const errorMessage =
    (statsQuery.error as Error | null)?.message ||
    (facultyQuery.error as Error | null)?.message ||
    (studentsQuery.error as Error | null)?.message ||
    (subjectsQuery.error as Error | null)?.message ||
    (ticketsQuery.error as Error | null)?.message ||
    null

  const refetchAll = async () => {
    await Promise.all([
      statsQuery.refetch(),
      facultyQuery.refetch(),
      studentsQuery.refetch(),
      subjectsQuery.refetch(),
      ticketsQuery.refetch(),
    ])
  }

  return {
    stats: statsQuery.data,
    faculty: facultyQuery.data ?? [],
    students: studentsQuery.data ?? [],
    subjects: subjectsQuery.data ?? [],
    tickets: ticketsQuery.data ?? [],
    openTickets: (ticketsQuery.data ?? []).filter((t) => t.status === 'open'),
    isLoading,
    isError,
    errorMessage,
    refetchAll,
  }
}
