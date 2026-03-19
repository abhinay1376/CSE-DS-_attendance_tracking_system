import { NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, Upload,
  HelpCircle, ClipboardCheck, BarChart3, Ellipsis,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { facultyGetTickets, hodGetTickets, studentGetTickets } from '@/services/api';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';

const hodLinks = [
  { to: '/hod', icon: LayoutDashboard, label: 'Home', end: true },
  { to: '/hod/students', icon: Users, label: 'Students' },
  { to: '/hod/faculty', icon: GraduationCap, label: 'Faculty' },
  { to: '/hod/subjects', icon: BookOpen, label: 'Subjects' },
  { to: '/hod/upload', icon: Upload, label: 'Upload' },
  { to: '/hod/requests', icon: HelpCircle, label: 'Help' },
];

const facultyLinks = [
  { to: '/faculty', icon: LayoutDashboard, label: 'Home', end: true },
  { to: '/faculty/attendance', icon: ClipboardCheck, label: 'Attend' },
  { to: '/faculty/reports', icon: BarChart3, label: 'Reports' },
  { to: '/faculty/helpdesk', icon: HelpCircle, label: 'Help' },
];

const studentLinks = [
  { to: '/student', icon: LayoutDashboard, label: 'Home', end: true },
  { to: '/student/attendance', icon: ClipboardCheck, label: 'Attend' },
  { to: '/student/helpdesk', icon: HelpCircle, label: 'Help' },
];

export function MobileNav() {
  const { user } = useAuthStore();
  const location = useLocation();
  const links = user?.role === 'hod' ? hodLinks : user?.role === 'faculty' ? facultyLinks : studentLinks;

  const { data: tickets = [] } = useQuery({
    queryKey:
      user?.role === 'hod'
        ? ['hod-tickets']
        : user?.role === 'faculty'
          ? ['faculty-tickets']
          : ['student-tickets'],
    queryFn:
      user?.role === 'hod'
        ? hodGetTickets
        : user?.role === 'faculty'
          ? facultyGetTickets
          : studentGetTickets,
    enabled: Boolean(user),
    staleTime: 1000 * 60,
  });

  const openTickets = tickets.filter((t) => t.status === 'open').length;
  const showHelpdeskDot = openTickets > 0;

  const hasOverflow = links.length > 5;
  const visibleLinks = hasOverflow ? links.slice(0, 4) : links.slice(0, 5);
  const overflowLinks = hasOverflow ? links.slice(4) : [];

  const isLinkActive = (to: string, end?: boolean) =>
    end ? location.pathname === to : location.pathname.startsWith(to);

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-xl safe-area-bottom">
      <div className="flex items-center justify-around px-1 py-1">
        {visibleLinks.map(link => {
          const isActive = isLinkActive(link.to, link.end);
          const isHelpdeskLink = link.to.includes('helpdesk') || link.to.includes('requests');
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={cn(
                'relative flex flex-col items-center gap-0.5 py-2 px-3 rounded-lg text-[10px] font-medium transition-colors tap-target',
                isActive ? 'text-teal-700 bg-teal-50' : 'text-muted-foreground'
              )}
            >
              <link.icon className={cn('h-5 w-5', isActive && 'text-teal-700')} />
              {isHelpdeskLink && showHelpdeskDot && (
                <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-red-500" />
              )}
              <span>{link.label}</span>
            </NavLink>
          );
        })}

        {hasOverflow && (
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  'relative flex h-auto flex-col items-center gap-0.5 py-2 px-3 rounded-lg text-[10px] font-medium',
                  overflowLinks.some((link) => isLinkActive(link.to, link.end))
                    ? 'text-teal-700 bg-teal-50'
                    : 'text-muted-foreground'
                )}
              >
                <Ellipsis className="h-5 w-5" />
                <span>More</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>More Actions</SheetTitle>
              </SheetHeader>
              <div className="mt-3 space-y-1 pb-2">
                {overflowLinks.map((link) => {
                  const active = isLinkActive(link.to, link.end);
                  const isHelpdeskLink = link.to.includes('helpdesk') || link.to.includes('requests');
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.end}
                      className={cn(
                        'relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm',
                        active ? 'bg-teal-50 text-teal-700' : 'hover:bg-muted text-foreground'
                      )}
                    >
                      <link.icon className="h-4 w-4" />
                      <span className="flex-1">{link.label}</span>
                      {isHelpdeskLink && showHelpdeskDot && <span className="h-2 w-2 rounded-full bg-red-500" />}
                    </NavLink>
                  );
                })}
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </nav>
  );
}
