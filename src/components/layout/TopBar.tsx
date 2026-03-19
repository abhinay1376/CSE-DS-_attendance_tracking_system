import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/contexts/ThemeContext';
import { useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sun, Moon, Bell, ChevronRight, RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const breadcrumbMap: Record<string, string> = {
  '/hod': 'Dashboard',
  '/hod/students': 'Students',
  '/hod/faculty': 'Faculty',
  '/hod/subjects': 'Subjects',
  '/hod/upload': 'Bulk Upload',
  '/hod/requests': 'Help Desk',
  '/faculty': 'Dashboard',
  '/faculty/attendance': 'Mark Attendance',
  '/faculty/reports': 'Reports',
  '/faculty/helpdesk': 'Help Desk',
  '/student': 'Dashboard',
  '/student/attendance': 'Attendance',
  '/student/helpdesk': 'Help Desk',
};

export function TopBar() {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const queryClient = useQueryClient();

  const pathParts = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = pathParts.map((_, i) => {
    const path = '/' + pathParts.slice(0, i + 1).join('/');
    return { path, label: breadcrumbMap[path] || pathParts[i] };
  });

  const handleRefresh = async () => {
    await queryClient.invalidateQueries();
    toast.success('Data refreshed');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card/80 backdrop-blur-xl px-4 lg:px-6">
      <nav className="flex items-center gap-1 text-sm flex-1 min-w-0">
        {breadcrumbs.map((bc, i) => (
          <span key={bc.path} className="flex items-center gap-1 min-w-0">
            {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />}
            {i === breadcrumbs.length - 1 ? (
              <span className="font-semibold truncate">{bc.label}</span>
            ) : (
              <Link to={bc.path} className="text-muted-foreground hover:text-foreground truncate">{bc.label}</Link>
            )}
          </span>
        ))}
      </nav>

      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={handleRefresh} className="h-9 w-9" aria-label="Refresh data">
          <RefreshCw className="h-4 w-4" />
        </Button>

        <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-9 w-9">
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </Button>

        <Button variant="ghost" size="icon" className="h-9 w-9 relative">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-2 px-2">
              <div className="h-7 w-7 rounded-full gradient-primary flex items-center justify-center text-xs font-bold text-primary-foreground">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <span className="hidden md:inline text-sm font-medium truncate max-w-[120px]">{user?.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-3 py-2 border-b border-border">
              <p className="text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
              <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                {user?.role}
              </span>
            </div>
            <DropdownMenuItem onClick={logout} className="text-destructive cursor-pointer">
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
