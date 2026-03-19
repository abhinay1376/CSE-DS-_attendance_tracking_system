import { motion } from 'framer-motion';
import { Navigate } from 'react-router-dom';
import { signInWithRedirect } from 'aws-amplify/auth';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/button';
import { Sun, Moon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ROLE_HOME } from '@/types';
import { isAuthConfigured } from '@/lib/amplify';

export default function Login() {
  const { isAuthenticated, isHydrated, user } = useAuthStore();
  const { theme, toggleTheme } = useTheme();
  const [loading, setLoading] = useState(false);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-lg gradient-primary animate-pulse" />
          <p className="text-sm text-muted-foreground">Restoring your session...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const handleGoogleLogin = async () => {
    if (!isAuthConfigured) {
      toast.error('Cognito config missing. Restart dev server and verify VITE_COGNITO_* values.')
      return
    }

    setLoading(true);
    try {
      await signInWithRedirect({ provider: 'Google' });
    } catch (err) {
      console.error('Sign-in error:', err);
      setLoading(false);
      toast.error('Sign in failed. Try again.');
    }
  };


  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* Theme Toggle */}
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        className="fixed top-4 right-4 z-50 h-10 w-10 rounded-full bg-card shadow-md border border-border"
      >
        {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </Button>

      {/* Left Panel - Branding */}
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="lg:w-1/2 gradient-primary p-8 lg:p-16 flex flex-col justify-between min-h-[40vh] lg:min-h-screen relative overflow-hidden"
      >
        {/* Decorative circles */}
        <div className="absolute top-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-primary-foreground/5 animate-float" />
        <div className="absolute bottom-[-15%] left-[-5%] w-[40%] h-[40%] rounded-full bg-primary-foreground/5" style={{ animationDelay: '3s' }} />

        <div className="relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="flex items-center gap-3 mb-8"
          >
            <div className="h-12 w-12 rounded-xl bg-primary-foreground/20 backdrop-blur-sm flex items-center justify-center text-primary-foreground font-extrabold text-xl">
              R
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-foreground">RGMCET</h2>
              <p className="text-xs text-primary-foreground/70">Nandyal, Andhra Pradesh</p>
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-3xl lg:text-5xl font-extrabold text-primary-foreground leading-tight mb-4"
          >
            Attendance{' '}
            <span className="text-primary-foreground/70">Management</span>{' '}
            System
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="text-primary-foreground/80 text-lg max-w-md"
          >
            Streamlined attendance tracking for the Department of Computer Science & Engineering
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="relative z-10 hidden lg:block"
        >
          <p className="text-primary-foreground/50 text-sm">
            © 2026 Rajiv Gandhi Memorial College of Engineering & Technology
          </p>
        </motion.div>
      </motion.div>

      {/* Right Panel - Login */}
      <motion.div
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
        className="lg:w-1/2 flex items-center justify-center p-8 lg:p-16"
      >
        <div className="w-full max-w-md space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-xl border border-border bg-secondary/60 flex items-center justify-center text-xs font-semibold text-muted-foreground">
                RGMCET
              </div>
              <div>
                <p className="text-xs text-muted-foreground">College of Engineering & Technology</p>
                <p className="text-sm font-semibold">Department of CSE (Data Science)</p>
              </div>
            </div>
            <h2 className="text-2xl font-bold mb-2">Welcome back</h2>
            <p className="text-muted-foreground">Sign in with your RGMCET Google account to continue</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Button
              variant="google"
              size="lg"
              className="w-full h-14 text-base gap-3"
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              {loading ? 'Signing in...' : 'Continue with Google'}
            </Button>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
            className="text-xs text-center text-muted-foreground"
          >
            <span className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-border bg-secondary/50">
              Domain restricted to <span className="font-mono font-medium">@rgmcet.edu.in</span>
            </span>
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}
