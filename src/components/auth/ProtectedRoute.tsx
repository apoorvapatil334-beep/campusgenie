import { Lock, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button } from '../ui/Button.tsx';
import { Surface } from '../ui/Surface.tsx';
import { ROUTES } from '../../config/routes.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import type { UserRole } from '../../types/index.ts';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: UserRole[];
}) {
  const {
    user,
    profile,
    authReady,
    isEmailVerified,
    isBootstrappedAdmin,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const location = useLocation();
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <span className="h-4 w-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <span>Verifying CampusGenie session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />;
  }

  if (!isEmailVerified) {
    const handleResend = async () => {
      setResending(true);
      setStatusMessage(null);
      try {
        await resendVerificationEmail();
        setStatusMessage(`Verification email sent to ${user.email}. Check your inbox.`);
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Unable to send verification email.');
      } finally {
        setResending(false);
      }
    };

    const handleRefresh = async () => {
      setChecking(true);
      setStatusMessage(null);
      try {
        const verified = await refreshVerificationStatus();
        if (!verified) {
          setStatusMessage('Email is not verified yet. Please click the link in your inbox first.');
        }
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Could not refresh status.');
      } finally {
        setChecking(false);
      }
    };

    return (
      <div className="max-w-lg mx-auto py-10">
        <Surface padding="lg" className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <MailCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Verify Your Email Address
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            CampusGenie requires email verification before granting access to AI tools, saved documents,
            and profile settings. Click the verification link sent to your inbox, then refresh below.
          </p>

          {statusMessage && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-200">
              {statusMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" loading={checking} onClick={() => void handleRefresh()}>
              <RefreshCw className="h-4 w-4" />
              <span>I&apos;ve Verified — Continue</span>
            </Button>
            <Button variant="outline" loading={resending} onClick={() => void handleResend()}>
              <span>Resend Email</span>
            </Button>
            <Button variant="ghost" onClick={() => void logout()}>
              <span>Sign Out</span>
            </Button>
          </div>
        </Surface>
      </div>
    );
  }

  const effectiveRole: UserRole = isBootstrappedAdmin ? 'admin' : profile?.role || 'student';

  if (allowedRoles && !allowedRoles.includes(effectiveRole)) {
    return (
      <div className="max-w-lg mx-auto py-10">
        <Surface padding="lg" className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Restricted Access
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Role authorization required
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Your current account role does not permit access to this section. Administrative privileges
            can only be assigned by an authorized CampusGenie administrator.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <Link to={ROUTES.HOME}>
              <Button variant="primary" size="sm">
                <Lock className="h-3.5 w-3.5" />
                <span>Return Home</span>
              </Button>
            </Link>
          </div>
        </Surface>
      </div>
    );
  }

  return <>{children}</>;
}
