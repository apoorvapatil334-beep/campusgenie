import { ArrowRight, CheckCircle2, Database, KeyRound, LogIn, MailCheck, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CampusLogo } from '../components/layout/CampusLogo.tsx';
import { Button } from '../components/ui/Button.tsx';
import { TextField } from '../components/ui/FormFields.tsx';
import { MongoStatusBanner } from '../components/ui/MongoStatusBanner.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { ROUTES, getDashboardRouteForRole } from '../config/routes.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import type { UserRole } from '../types/index.ts';
import { formatRoleLabel } from '../utils/formatters.ts';

const DEMO_USERS: Array<{ role: UserRole; label: string; email: string }> = [
  { role: 'student', label: 'Demo Student', email: 'student@campusgenie.edu' },
  { role: 'faculty', label: 'Demo Faculty', email: 'faculty@campusgenie.edu' },
  { role: 'admin', label: 'Demo Admin', email: 'admin@campusgenie.edu' },
];

export function LoginPage() {
  const {
    user,
    profile,
    isEmailVerified,
    isBootstrappedAdmin,
    loginWithEmail,
    loginWithMongo,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    signInWithGoogle,
    logout,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from || ROUTES.DASHBOARD;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const signedInRole = await loginWithMongo(email, password);
      const target =
        redirectTarget !== ROUTES.DASHBOARD
          ? redirectTarget
          : getDashboardRouteForRole(signedInRole, signedInRole === 'admin');
      navigate(target, { replace: true });
    } catch (mongoErr) {
      try {
        await loginWithEmail(email, password);
        navigate(redirectTarget, { replace: true });
      } catch (fbErr) {
        const msg =
          mongoErr instanceof Error && !mongoErr.message.includes('not configured')
            ? mongoErr.message
            : fbErr instanceof Error
              ? fbErr.message
              : 'Invalid email or password.';
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoMongoLogin = async (demoEmail: string, role: UserRole) => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const signedInRole = await loginWithMongo(demoEmail, 'CampusGenie@2026', role);
      navigate(getDashboardRouteForRole(signedInRole, signedInRole === 'admin'), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with MongoDB demo account.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogle();
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await sendPasswordReset(resetEmail);
      setNotice(`Password reset link sent to ${resetEmail.trim()}. Check your inbox.`);
      setForgotMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setLoading(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice(`Verification link re-sent to ${user?.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setLoading(true);
    setError(null);
    try {
      const verified = await refreshVerificationStatus();
      if (verified) {
        navigate(redirectTarget, { replace: true });
      } else {
        setError('Your email is still pending verification. Please open the link in your inbox.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check verification status.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-6 space-y-4">
      <MongoStatusBanner compact />
      <Surface padding="lg" className="space-y-6">
        <div className="flex items-center gap-3">
          <CampusLogo size={34} />
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {forgotMode ? 'Reset Your Password' : 'Sign in to CampusGenie'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Access your student, faculty, or administrator workspace
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {notice && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        )}

        {user && !isEmailVerified ? (
          <div className="p-5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-4">
            <div className="flex items-start gap-3">
              <MailCheck className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Email verification required
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Signed in as {user.email}. Verify your email address to unlock protected CampusGenie tools.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary" size="sm" loading={loading} onClick={() => void handleCheckVerification()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>I&apos;ve Verified</span>
              </Button>
              <Button variant="outline" size="sm" loading={loading} onClick={() => void handleResendVerification()}>
                <span>Resend Email</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        ) : user && profile ? (
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Signed in as {profile.displayName}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {formatRoleLabel(profile.role)} · {profile.institution} · {profile.department}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to={getDashboardRouteForRole(profile.role, isBootstrappedAdmin)}>
                <Button variant="primary" size="sm">
                  <span>Open My Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link to={ROUTES.SETTINGS}>
                <Button variant="outline" size="sm">
                  Profile & Settings
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                Sign Out
              </Button>
            </div>
          </div>
        ) : forgotMode ? (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <TextField
              id="reset-email"
              type="email"
              label="Account Email Address"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="you@university.edu"
            />
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary" loading={loading} className="flex-1">
                <KeyRound className="h-4 w-4" />
                <span>Send Reset Link</span>
              </Button>
              <Button type="button" variant="outline" onClick={() => setForgotMode(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <TextField
                id="login-email"
                type="email"
                label="Email Address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
              <div className="space-y-1.5">
                <TextField
                  id="login-password"
                  type="password"
                  label="Password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setForgotMode(true);
                      setError(null);
                    }}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
                <LogIn className="h-4 w-4" />
                <span>Sign In with Email</span>
              </Button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="mx-3 text-xs text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              loading={googleLoading}
              onClick={handleGoogleSignIn}
            >
              <span>Continue with Google</span>
            </Button>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Quick MongoDB Atlas Role Login</span>
                </span>
                <span className="font-mono">campusgenie.users</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_USERS.map((demo) => (
                  <Button
                    key={demo.role}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loading}
                    onClick={() => void handleDemoMongoLogin(demo.email, demo.role)}
                  >
                    {demo.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>New to CampusGenie?</span>
          <Link to={ROUTES.REGISTER} className="font-semibold text-violet-700 dark:text-violet-400 hover:underline">
            Create Campus Account
          </Link>
        </div>
      </Surface>
    </div>
  );
}
