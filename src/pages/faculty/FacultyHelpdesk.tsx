import { useState } from 'react';
import { motion } from 'framer-motion';
import { useFacultyTickets } from '@/hooks/useFacultyTickets';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { MessageSquare, Clock, CheckCircle2, ChevronDown, ChevronUp, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Ticket } from '@/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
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

function extractYearSection(text: string) {
  const yearMatch = text.match(/(1st|2nd|3rd|4th)\s*year/i);
  const sectionMatch = text.match(/sec\s*([A-D])/i);
  return {
    year: yearMatch?.[1] ? `${yearMatch[1]} Year` : 'Year N/A',
    section: sectionMatch?.[1] ? `SEC ${sectionMatch[1].toUpperCase()}` : 'SEC -',
  };
}

function TicketCard({
  ticket,
  onReply,
  onResolve,
  isReplying,
  resolvedMode,
}: {
  ticket: Ticket;
  onReply: (id: string, msg: string) => void;
  onResolve: (id: string) => void;
  isReplying: boolean;
  resolvedMode: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [reply, setReply] = useState('');
  const messagePreview = ticket.messages?.[0]?.body ?? ticket.message ?? '';
  const { year, section } = extractYearSection(ticket.subject || '');

  return (
    <Card className={cn(resolvedMode && 'opacity-70 bg-muted/30 border-muted')}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={cn('text-[10px] font-bold uppercase px-2 py-0.5 rounded-full', statusColors[ticket.status])}>
                {ticket.status}
              </span>
              {ticket.priority === 'high' && <Badge variant="destructive" className="text-[10px] h-4">High</Badge>}
            </div>
            <p className="font-semibold text-sm">{ticket.subject || 'Untitled Subject'}</p>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{messagePreview}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-2 flex-wrap">
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(ticket.createdAt).toLocaleDateString()}</span>
              <span className="flex items-center gap-1"><GraduationCap className="h-3 w-3" />{year} • {section}</span>
              {(ticket.messages?.length ?? 0) > 0 && (
                <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{ticket.messages?.length} messages</span>
              )}
            </div>
          </div>
          <button onClick={() => setExpanded((p) => !p)} className="shrink-0 text-muted-foreground hover:text-foreground">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {expanded && (
          <div className="mt-3 space-y-2 border-t pt-3">
            {ticket.messages?.map((m, i) => (
              <div key={i} className={cn('p-2 rounded-lg text-sm', m.senderRole === 'faculty' ? 'bg-primary/10 ml-4' : 'bg-secondary')}>
                <p>{m.body}</p>
                <p className="text-xs text-muted-foreground mt-1">{m.senderName} · {new Date(m.sentAt || m.createdAt || ticket.createdAt).toLocaleDateString()}</p>
              </div>
            ))}

            {!resolvedMode && ticket.status !== 'resolved' && (
              <div className="space-y-2 pt-1">
                <Textarea
                  placeholder="Write a reply..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value.slice(0, 500))}
                  rows={2}
                  maxLength={500}
                />
                <div className="flex items-center justify-between">
                  <p className={cn('text-xs', reply.length > 450 ? 'text-amber-600' : 'text-muted-foreground')}>{reply.length}/500</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={!reply.trim() || isReplying}
                      onClick={() => {
                        onReply(ticket._id, reply);
                        setReply('');
                      }}
                    >
                      Reply
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onResolve(ticket._id)}>
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Mark Resolved
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function FacultyHelpdesk() {
  const {
    openTickets,
    resolvedTickets,
    isLoading,
    isError,
    errorMessage,
    refetchAll,
    replyTicket,
    resolveTicket,
    isReplying,
  } = useFacultyTickets();
  const [resolveTarget, setResolveTarget] = useState<Ticket | null>(null);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        breadcrumb="Faculty > Help Desk"
        title="Help Desk"
        description="Student support tickets for your subjects"
        actions={openTickets.length > 0 ? <Badge className="bg-destructive text-white">{openTickets.length} open</Badge> : undefined}
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load tickets"
              description={errorMessage ?? 'Please retry to load latest help desk conversations.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
      <>

      <Tabs defaultValue="open" className="space-y-3">
        <TabsList>
          <TabsTrigger value="open">Open ({openTickets.length})</TabsTrigger>
          <TabsTrigger value="resolved">Resolved ({resolvedTickets.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="open" className="space-y-2">
          {isLoading ? (
            [1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)
          ) : openTickets.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  title="No open tickets"
                  description="New student questions will appear here."
                  icon={MessageSquare}
                />
              </CardContent>
            </Card>
          ) : (
            openTickets.map((ticket) => (
              <TicketCard
                key={ticket._id}
                ticket={ticket}
                onReply={(id, msg) => replyTicket({ id, message: msg })}
                onResolve={(id) => {
                  const target = openTickets.find((t) => t._id === id) ?? null;
                  setResolveTarget(target);
                }}
                isReplying={isReplying}
                resolvedMode={false}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="resolved" className="space-y-2">
          {isLoading ? (
            [1, 2].map((i) => <Skeleton key={i} className="h-20" />)
          ) : resolvedTickets.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  title="No resolved tickets"
                  description="Resolved conversations will be listed here for reference."
                  icon={CheckCircle2}
                />
              </CardContent>
            </Card>
          ) : (
            resolvedTickets.map((ticket) => (
              <TicketCard
                key={ticket._id}
                ticket={ticket}
                onReply={(id, msg) => replyTicket({ id, message: msg })}
                onResolve={(id) => resolveTicket({ id })}
                isReplying={isReplying}
                resolvedMode
              />
            ))
          )}
        </TabsContent>
      </Tabs>
      </>
      )}

      <Dialog open={!!resolveTarget} onOpenChange={(open) => { if (!open) setResolveTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Ticket Resolved</DialogTitle>
            <DialogDescription>
              {resolveTarget ? `Resolve ticket "${resolveTarget.subject}"? You can still view it under resolved tickets.` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveTarget(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!resolveTarget) return;
                resolveTicket({ id: resolveTarget._id });
                setResolveTarget(null);
              }}
            >
              Confirm Resolve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
