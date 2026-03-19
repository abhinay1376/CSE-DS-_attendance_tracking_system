import { NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, Upload,
  HelpCircle, ClipboardCheck, BarChart3, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { facultyGetTickets, hodGetActiveSemester, hodGetTickets, studentGetTickets } from '@/services/api';
import { Badge } from '@/components/ui/badge';

const groupedHodLinks = [
  {
    label: 'Overview',
    links: [{ to: '/hod', icon: LayoutDashboard, label: 'Dashboard', end: true }],
  },
  {
    label: 'Academic',
    links: [
      { to: '/hod/students', icon: Users, label: 'Students' },
      { to: '/hod/faculty', icon: GraduationCap, label: 'Faculty' },
      { to: '/hod/subjects', icon: BookOpen, label: 'Subjects' },
    ],
  },
  {
    label: 'Operations',
    links: [
      { to: '/hod/attendance', icon: ClipboardCheck, label: 'Attendance' },
      { to: '/hod/upload', icon: Upload, label: 'Bulk Upload' },
    ],
  },
  {
    label: 'Support',
    links: [{ to: '/hod/requests', icon: HelpCircle, label: 'Help Desk' }],
  },
];

const groupedFacultyLinks = [
  {
    label: 'Overview',
    links: [{ to: '/faculty', icon: LayoutDashboard, label: 'Dashboard', end: true }],
  },
  {
    label: 'Academic',
    links: [
      { to: '/faculty/attendance', icon: ClipboardCheck, label: 'Mark Attendance' },
      { to: '/faculty/reports', icon: BarChart3, label: 'Reports' },
    ],
  },
  {
    label: 'Support',
    links: [{ to: '/faculty/helpdesk', icon: HelpCircle, label: 'Help Desk' }],
  },
];

const groupedStudentLinks = [
  {
    label: 'Overview',
    links: [{ to: '/student', icon: LayoutDashboard, label: 'Dashboard', end: true }],
  },
  {
    label: 'Academic',
    links: [{ to: '/student/attendance', icon: ClipboardCheck, label: 'Attendance' }],
  },
  {
    label: 'Support',
    links: [{ to: '/student/helpdesk', icon: HelpCircle, label: 'Help Desk' }],
  },
];

export function AppSidebar() {
  const { user } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const { data: activeSemester } = useQuery({
    queryKey: ['hod-active-semester'],
    queryFn: hodGetActiveSemester,
    enabled: user?.role === 'hod',
    staleTime: 1000 * 60 * 5,
  });

  const groupedLinks = user?.role === 'hod' ? groupedHodLinks : user?.role === 'faculty' ? groupedFacultyLinks : groupedStudentLinks;
  const roleLabel = user?.role === 'hod' ? 'Head of Department' : user?.role === 'faculty' ? 'Faculty' : 'Student';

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

  const openTickets = tickets.filter((ticket) => ticket.status === 'open').length;

  return (
    <aside
      className={cn(
        'hidden lg:flex flex-col border-r border-border bg-sidebar h-screen sticky top-0 transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header */}
      <div className={cn('flex items-center gap-3 p-4 border-b border-sidebar-border', collapsed && 'justify-center px-2')}>
        <div className="h-9 w-9 rounded-lg gradient-primary flex items-center justify-center text-primary-foreground font-extrabold text-sm shrink-0">
          R
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <h1 className="text-sm font-bold truncate text-sidebar-foreground">RGMCET</h1>
            <p className="text-[10px] text-muted-foreground truncate">Attendance System</p>
          </div>
        )}
      </div>

      {/* Role Badge */}
      {!collapsed && (
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-sidebar-accent">
            <div className="h-6 w-6 rounded-full gradient-primary flex items-center justify-center text-[10px] font-bold text-primary-foreground">
              {user?.name?.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate text-sidebar-foreground">{user?.name}</p>
              <p className="text-[10px] text-muted-foreground">{roleLabel}</p>
            </div>
          </div>
          {user?.role === 'hod' && (
            <div className="mt-3 px-3">
              <Badge variant="outline" className="text-[10px] w-full justify-center">
                {activeSemester?.name ?? 'Semester not set'}
              </Badge>
            </div>
          )}
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-2 py-2 space-y-3 overflow-y-auto">
        {groupedLinks.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                {group.label}
              </p>
            )}
            {group.links.map((link) => {
              const isActive = link.end ? location.pathname === link.to : location.pathname.startsWith(link.to);
              const isHelpdeskLink = link.to.includes('helpdesk') || link.to.includes('requests');
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={cn(
                    'relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 tap-target',
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  <link.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{link.label}</span>}
                  {isHelpdeskLink && openTickets > 0 && (
                    <span className={cn('h-2 w-2 rounded-full bg-red-500', collapsed ? 'absolute top-2 right-2' : 'ml-auto')} />
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Collapse Toggle */}
      <div className="p-2 border-t border-sidebar-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed(!collapsed)}
          className={cn('w-full', collapsed && 'px-0')}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>Collapse</span></>}
        </Button>
      </div>
    </aside>
  );
}
