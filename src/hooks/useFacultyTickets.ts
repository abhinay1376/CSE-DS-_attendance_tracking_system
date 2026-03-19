import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  facultyGetTickets,
  facultyReplyTicket,
  facultyResolveTicket,
} from '@/services/api'
import { toast } from 'sonner'

export function useFacultyTickets() {
  const qc = useQueryClient()

  const { data: tickets = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['faculty-tickets'],
    queryFn: facultyGetTickets,
    staleTime: 1000 * 60 * 2,
  })

  const replyMutation = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      facultyReplyTicket(id, message),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['faculty-tickets'] })
      toast.success('Reply sent')
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const resolveMutation = useMutation({
    mutationFn: ({ id, message }: { id: string; message?: string }) =>
      facultyResolveTicket(id, message),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['faculty-tickets'] })
      toast.success('Ticket resolved')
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
    replyTicket: replyMutation.mutate,
    resolveTicket: resolveMutation.mutate,
    isReplying: replyMutation.isPending,
    isResolving: resolveMutation.isPending,
  }
}
