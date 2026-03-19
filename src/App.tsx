import { lazy, Suspense, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuthStore } from "@/store/authStore";
import { fetchAuthSession } from "aws-amplify/auth";
import { ROLE_HOME } from "@/types";
import { buildAuthUserFromSessionTokens } from "@/lib/auth";

const Login = lazy(() => import("./pages/Login"));
const Callback = lazy(() => import("./pages/auth/Callback"));
const HodDashboard = lazy(() => import("./pages/hod/HodDashboard"));
const HodStudents = lazy(() => import("./pages/hod/HodStudents"));
const HodFaculty = lazy(() => import("./pages/hod/HodFaculty"));
const HodSubjects = lazy(() => import("./pages/hod/HodSubjects"));
const HodAttendance = lazy(() => import("./pages/hod/HodAttendance"));
const HodUpload = lazy(() => import("./pages/hod/HodUpload"));
const HodRequests = lazy(() => import("./pages/hod/HodRequests"));
const FacultyDashboard = lazy(() => import("./pages/faculty/FacultyDashboard"));
const MarkAttendance = lazy(() => import("./pages/faculty/MarkAttendance"));
const FacultyReports = lazy(() => import("./pages/faculty/FacultyReports"));
const FacultyHelpdesk = lazy(() => import("./pages/faculty/FacultyHelpdesk"));
const StudentDashboard = lazy(() => import("./pages/student/StudentDashboard"));
const StudentAttendance = lazy(() => import("./pages/student/StudentAttendance"));
const StudentHelpdesk = lazy(() => import("./pages/student/StudentHelpdesk"));

const queryClient = new QueryClient();

function Loading() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-lg gradient-primary animate-pulse" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}

function RootRedirect() {
  const { isAuthenticated, isHydrated, user } = useAuthStore();

  if (!isHydrated) return <Loading />;
  if (isAuthenticated && user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <Navigate to="/login" replace />;
}

function AppInit() {
  const { finishHydration, setUser } = useAuthStore();

  useEffect(() => {
    // Restore session from Cognito on app mount
    fetchAuthSession()
      .then(({ tokens }) => {
        const user = buildAuthUserFromSessionTokens(tokens);
        if (user) {
          setUser(user);
          return;
        }

        finishHydration();
      })
      .catch(() => {
        finishHydration();
      });
  }, [finishHydration, setUser]);

  return null;
}

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <AppInit />
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<Login />} />
              <Route path="/auth" element={<Callback />} />
              <Route path="/auth/callback" element={<Callback />} />

              <Route element={<DashboardLayout requiredRole="hod" />}>
                <Route path="/hod" element={<HodDashboard />} />
                <Route path="/hod/students" element={<HodStudents />} />
                <Route path="/hod/faculty" element={<HodFaculty />} />
                <Route path="/hod/subjects" element={<HodSubjects />} />
                <Route path="/hod/attendance" element={<HodAttendance />} />
                <Route path="/hod/upload" element={<HodUpload />} />
                <Route path="/hod/requests" element={<HodRequests />} />
              </Route>

              <Route element={<DashboardLayout requiredRole="faculty" />}>
                <Route path="/faculty" element={<FacultyDashboard />} />
                <Route path="/faculty/attendance" element={<MarkAttendance />} />
                <Route path="/faculty/reports" element={<FacultyReports />} />
                <Route path="/faculty/helpdesk" element={<FacultyHelpdesk />} />
              </Route>

              <Route element={<DashboardLayout requiredRole="student" />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/attendance" element={<StudentAttendance />} />
                <Route path="/student/helpdesk" element={<StudentHelpdesk />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
