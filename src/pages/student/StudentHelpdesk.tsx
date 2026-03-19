import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStudentTickets } from '@/hooks/useStudentTickets';
import { studentGetSubjects } from '@/services/api';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Clock, MessageSquare, ChevronDown, ChevronUp, Bell } from 'lucide-react';
import { cn } from '@/lib/utils';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Ticket } from '@/types';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

const ticketSchema = z.object({
  to: z.string().min(1, 'Select a recipient'),
  subject: z.string().min(3, 'Subject must be at least 3 characters'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});
type TicketForm = z.infer<typeof ticketSchema>;

const statusColors: Record<string, string> = {
  open: 'bg-blue-50 text-blue-700 border border-blue-200',
  resolved: 'bg-green-50 text-green-700 border border-green-200',
};

function TicketCard({
  ticket,
  onReply,
  onToggleNotify,
  subjectLabel,
}: {
  ticket: Ticket;
  onReply: (id: string, message: string) => void;
  onToggleNotify: (id: string) => void;
  subjectLabel?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [replyText, setReplyText] = useState('');

  const handleReply = () => {
    if (!replyText.trim()) return;
    onReply(ticket._id, replyText.trim());
    setReplyText('');
  };

  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={cn('text-[10px] font-bold uppercase px-2 py-0.5 rounded-full', statusColors[ticket.status] ?? 'bg-muted text-muted-foreground')}>
                {ticket.status}
              </span>
              {ticket.notifyHod && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">HOD notified</span>
              )}
            </div>
            <p className="font-semibold text-sm">{ticket.subject}</p>
            <p className="text-xs text-muted-foreground">To: {ticket.to}</p>
            {subjectLabel && <p className="text-xs text-muted-foreground">Subject: {subjectLabel}</p>}
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setExpanded((v) => !v)}>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">{ticket.message}</p>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(ticket.createdAt).toLocaleDateString()}
          </span>
          {(ticket.thread?.length ?? 0) > 0 && (
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3 w-3" /> {ticket.thread?.length ?? 0}
            </span>
          )}
          {ticket.status === 'open' && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs ml-auto"
                  onClick={() => onToggleNotify(ticket._id)}
                >
                  <Bell className="h-3 w-3 mr-1" />
                  {ticket.notifyHod ? 'Unnotify HOD' : 'Notify HOD'}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Escalates this ticket to HOD for review and intervention.
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {expanded && (
          <div className="space-y-2 pt-2 border-t border-border">
            {(ticket.thread ?? []).map((msg, i) => (
              <div key={i} className={cn('p-2 rounded-lg text-sm max-w-[85%]', msg.from === 'student' ? 'bg-primary/15 ml-auto text-right' : 'bg-secondary mr-auto')}>
                <p>{msg.message}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {msg.from} · {new Date(msg.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
            {ticket.status === 'open' && (
              <div className="flex gap-2 pt-1">
                <Textarea
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={2}
                  className="flex-1 text-sm"
                />
                <Button size="sm" onClick={handleReply} disabled={!replyText.trim()}>
                  Send
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function StudentHelpdesk() {
  const {
    tickets,
    openTickets,
    resolvedTickets,
    isLoading,
    isError,
    errorMessage,
    refetchAll,
    createTicket,
    replyTicket,
    toggleNotifyHod,
    isCreating,
  } = useStudentTickets();
  const [createOpen, setCreateOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'open' | 'resolved'>('all');
  const [selectedSubjectChip, setSelectedSubjectChip] = useState('');

  const { data: subjects = [] } = useQuery({
    queryKey: ['student-subjects'],
    queryFn: studentGetSubjects,
  });

  // Extract unique faculty from enrolled subjects
  const facultyOptions = Array.from(
    new Map(
      subjects.flatMap((s) => s.faculty).map((f) => [f.email, f])
    ).values()
  );

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<TicketForm>({ resolver: zodResolver(ticketSchema) });

  const onSubmit = (data: TicketForm) => {
    createTicket(data, {
      onSuccess: () => {
        reset();
        setSelectedSubjectChip('');
        setCreateOpen(false);
      },
    });
  };

  const displayTickets = tab === 'all' ? tickets : tab === 'open' ? openTickets : resolvedTickets;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const subjectNameByCode = new Map(subjects.map((s) => [s.code, s.name]));

  return (
    <TooltipProvider>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        breadcrumb="Student > Help Desk"
        title="Help Desk"
        description="Track your support requests"
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> New Ticket
          </Button>
        }
      />

      {isError ? (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load tickets"
              description={errorMessage ?? 'Please retry to load your support conversations.'}
              onRetry={() => {
                void refetchAll();
              }}
            />
          </CardContent>
        </Card>
      ) : (
      <>

      {openTickets.length > 0 && (
        <div className="text-sm text-muted-foreground">
          Open tickets:
          <span className="ml-2 inline-flex items-center justify-center h-5 min-w-5 px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold">
            {openTickets.length}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2">
        {(['all', 'open', 'resolved'] as const).map((t) => (
          <Button key={t} size="sm" variant={tab === t ? 'default' : 'outline'} onClick={() => setTab(t)} className="capitalize">
            {t} {t === 'open' && openTickets.length > 0 ? `(${openTickets.length})` : ''}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        {displayTickets.map((ticket) => (
          <TicketCard
            key={ticket._id}
            ticket={ticket}
            onReply={(id, message) => replyTicket({ id, message })}
            onToggleNotify={toggleNotifyHod}
            subjectLabel={subjectNameByCode.get(ticket.subject) || undefined}
          />
        ))}
        {displayTickets.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              {tab === 'all' ? 'No tickets. Everything good? 🎉' : `No ${tab} tickets`}
            </CardContent>
          </Card>
        )}
      </div>
      </>
      )}

      {/* Create Ticket Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Support Ticket</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label>Subject</Label>
              <div className="overflow-x-auto">
                <div className="flex gap-2 min-w-max py-1">
                  {subjects.map((s) => (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => {
                        setSelectedSubjectChip(s.code);
                        setValue('subject', s.code, { shouldValidate: true });
                      }}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs border transition-colors',
                        selectedSubjectChip === s.code
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-muted text-muted-foreground border-border hover:bg-muted/80'
                      )}
                    >
                      {s.code}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                {...register('subject')}
                placeholder="Choose a chip or type subject code"
              />
              {selectedSubjectChip && (
                <Badge variant="outline" className="text-xs mt-1">Selected: {selectedSubjectChip} — {subjectNameByCode.get(selectedSubjectChip)}</Badge>
              )}
              {errors.subject && <p className="text-xs text-destructive">{errors.subject.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Send to</Label>
              <Select onValueChange={(v) => setValue('to', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select faculty member" />
                </SelectTrigger>
                <SelectContent>
                  {facultyOptions.map((f) => (
                    <SelectItem key={f.email} value={f.email}>
                      {f.name} ({f.email})
                    </SelectItem>
                  ))}
                  {facultyOptions.length === 0 && (
                    <SelectItem value="hod@rgmcet.edu.in">HOD (hod@rgmcet.edu.in)</SelectItem>
                  )}
                </SelectContent>
              </Select>
              {errors.to && <p className="text-xs text-destructive">{errors.to.message}</p>}
            </div>
            <div className="space-y-1">
              <Label>Message</Label>
              <Textarea {...register('message')} placeholder="Describe your issue in detail..." rows={4} />
              {errors.message && <p className="text-xs text-destructive">{errors.message.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? 'Submitting...' : 'Submit'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      </motion.div>
    </TooltipProvider>
  );
}
