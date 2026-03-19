import { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hodGetTickets, hodReplyTicket, hodResolveTicket } from '@/services/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { MessageSquare, Clock, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { Ticket } from '@/types';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const statusColors: Record<string, string> = {
  open: 'bg-accent/10 text-accent',
  'in-progress': 'bg-primary/10 text-primary',
  resolved: 'bg-success/10 text-success',
  closed: 'bg-muted text-muted-foreground',
};

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.03 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

export default function HodRequests() {
  const qc = useQueryClient();
  const ticketsQuery = useQuery({
    queryKey: ['hod-tickets'],
    queryFn: hodGetTickets,
    staleTime: 1000 * 60 * 2,
  });

  const { data: tickets = [], isLoading } = ticketsQuery;

  const replyMutation = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) => hodReplyTicket(id, message),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['hod-tickets'] }); toast.success('Response sent'); },
    onError: (err: Error) => toast.error(err.message),
  });

  const resolveMutation = useMutation({
    mutationFn: hodResolveTicket,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['hod-tickets'] }); toast.success('Ticket resolved'); },
    onError: (err: Error) => toast.error(err.message),
  });

  const [selected, setSelected] = useState<Ticket | null>(null);
  const [response, setResponse] = useState('');
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [resolveTarget, setResolveTarget] = useState<Ticket | null>(null);

  const filtered = tickets.filter((t) =>
    filter === 'open' ? t.status !== 'resolved' && t.status !== 'closed' : t.status === 'resolved' || t.status === 'closed'
  );

  const selectedTicket = selected ? tickets.find(t => t._id === selected._id) ?? selected : null;

  const handleRespond = () => {
    if (!response.trim() || !selectedTicket) return;
    replyMutation.mutate({ id: selectedTicket._id, message: response }, {
      onSuccess: () => setResponse(''),
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Help Desk"
        title="Help Desk"
        description={`${tickets.filter((t) => t.status === 'open').length} open tickets`}
      />

      {ticketsQuery.isError && (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load tickets"
              description={(ticketsQuery.error as Error | null)?.message ?? 'Please retry.'}
              onRetry={() => {
                void ticketsQuery.refetch();
              }}
            />
          </CardContent>
        </Card>
      )}

      {!ticketsQuery.isError && (
        <>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as 'open' | 'resolved')}>
        <TabsList>
          <TabsTrigger value="open">Open ({tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length})</TabsTrigger>
          <TabsTrigger value="resolved">Resolved ({tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : (
        <div className="flex gap-4">
          <motion.div variants={container} initial="hidden" animate="show" className="flex-1 space-y-2 min-w-0">
            {filtered.map(ticket => (
              <motion.div key={ticket._id} variants={item}>
                <Card
                  className={cn('cursor-pointer transition-all hover:shadow-sm', selectedTicket?._id === ticket._id && 'ring-2 ring-primary')}
                  onClick={() => setSelected(ticket)}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={cn('text-[10px] font-bold uppercase px-2 py-0.5 rounded-full', statusColors[ticket.status])}>
                          {ticket.status}
                        </span>
                        {ticket.notifyHod && (
                          <Badge variant="outline" className="text-[10px] border-red-300 text-red-700 bg-red-50">Escalated</Badge>
                        )}
                        {ticket.priority === 'high' && (
                          <Badge variant="destructive" className="text-[10px] h-4">High</Badge>
                        )}
                      </div>
                      <p className="text-sm font-semibold truncate">{ticket.subject}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        <span>{ticket.senderName ?? ticket.from}</span>
                        <Clock className="h-3 w-3" />
                        <span>{new Date(ticket.createdAt).toLocaleDateString()}</span>
                        {(ticket.thread?.length ?? ticket.messages?.length ?? 0) > 0 && (
                          <span className="flex items-center gap-0.5">
                            <MessageSquare className="h-3 w-3" /> {ticket.thread?.length ?? ticket.messages?.length}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </CardContent>
                </Card>
              </motion.div>
            ))}
            {filtered.length === 0 && (
              <Card>
                <CardContent>
                  <EmptyState
                    title={filter === 'open' ? 'All caught up!' : 'No resolved tickets yet'}
                    description={filter === 'open' ? 'There are no open tickets waiting for HOD action.' : 'Resolved tickets will appear here.'}
                    icon={MessageSquare}
                  />
                </CardContent>
              </Card>
            )}
          </motion.div>

          {selectedTicket && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="hidden lg:block w-96 shrink-0">
              <Card className="sticky top-20">
                <CardContent className="p-5 space-y-4 max-h-[calc(100vh-120px)] overflow-y-auto">
                  <div>
                    <span className={cn('text-[10px] font-bold uppercase px-2 py-0.5 rounded-full', statusColors[selectedTicket.status])}>
                      {selectedTicket.status}
                    </span>
                    <h3 className="font-bold mt-2">{selectedTicket.subject}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      By {selectedTicket.senderName ?? selectedTicket.from} · {new Date(selectedTicket.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <p className="text-sm">{selectedTicket.message}</p>

                  {((selectedTicket.thread?.length ?? 0) > 0 || (selectedTicket.messages?.length ?? 0) > 0) && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Thread</p>
                      {(selectedTicket.thread ?? selectedTicket.messages ?? []).map((r, i) => (
                        <div key={i} className="p-3 rounded-lg bg-secondary text-sm">
                          <p>{r.message ?? r.body}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {r.senderName ?? r.from} · {new Date(r.createdAt ?? r.sentAt ?? '').toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' && (
                    <div className="space-y-2">
                      <Textarea placeholder="Write a response..." value={response} onChange={e => setResponse(e.target.value.slice(0, 500))} rows={3} />
                      <p className={cn('text-xs', response.length > 450 ? 'text-amber-600' : 'text-muted-foreground')}>
                        {response.length}/500
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" onClick={handleRespond} disabled={!response.trim() || replyMutation.isPending}>
                          {replyMutation.isPending ? 'Sending...' : 'Send Response'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-success border-success/30 hover:bg-success/10"
                          onClick={() => setResolveTarget(selectedTicket)}
                          disabled={resolveMutation.isPending}
                        >
                          {resolveMutation.isPending ? 'Resolving...' : 'Resolve'}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      <Dialog open={!!resolveTarget} onOpenChange={(open) => { if (!open) setResolveTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Ticket</DialogTitle>
            <DialogDescription>
              {resolveTarget ? `Mark "${resolveTarget.subject}" as resolved? This can be reopened later if needed.` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!resolveTarget) return;
                resolveMutation.mutate(resolveTarget._id);
                setResolveTarget(null);
              }}
              disabled={resolveMutation.isPending}
            >
              Confirm Resolve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </>
      )}
    </div>
  );
}
