import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  studentGetTickets,
  studentCreateTicket,
  studentReplyTicket,
  studentToggleNotifyHod,
} from '@/services/api'
import { toast } from 'sonner'

export function useStudentTickets() {
  const qc = useQueryClient()

  const { data: tickets = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['student-tickets'],
    queryFn: studentGetTickets,
  })

  const createMutation = useMutation({
    mutationFn: studentCreateTicket,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['student-tickets'] })
      toast.success('Ticket submitted successfully')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const replyMutation = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      studentReplyTicket(id, message),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['student-tickets'] })
      toast.success('Reply sent')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const notifyHodMutation = useMutation({
    mutationFn: (id: string) => studentToggleNotifyHod(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['student-tickets'] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const openTickets = tickets.filter((t) => t.status === 'open')
  const resolvedTickets = tickets.filter((t) => t.status === 'resolved')

  return {
    tickets,
    openTickets,
    resolvedTickets,
    isLoading,
    isError,
    errorMessage: error ? (error as Error).message : null,
    refetchAll: refetch,
    createTicket: createMutation.mutate,
    replyTicket: replyMutation.mutate,
    toggleNotifyHod: notifyHodMutation.mutate,
    isCreating: createMutation.isPending,
    isReplying: replyMutation.isPending,
  }
}
