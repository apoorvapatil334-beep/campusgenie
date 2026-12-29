import { MailCheck, RefreshCw, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CampusLogo } from '../components/layout/CampusLogo.tsx';
import { Button } from '../components/ui/Button.tsx';
import { SelectField, TextField } from '../components/ui/FormFields.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { ROUTES } from '../config/routes.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import type { UserRole } from '../types/index.ts';

export function RegisterPage() {
  const {
    user,
    isEmailVerified,
    registerWithEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    signInWithGoogle,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [institution, setInstitution] = useState('CampusGenie University');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [role, setRole] = useState<UserRole>('student');
  const [campusId, setCampusId] = useState('');

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      await registerWithEmail({
        displayName,
        email,
        password,
        institution,
        department,
        role: role === 'faculty' ? 'faculty' : 'student',
        campusId: campusId.trim() || `CG-${Math.floor(100000 + Math.random() * 900000)}`,
      });
      setVerificationSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      await signInWithGoogle({
        displayName: displayName.trim() || undefined,
        role: role === 'faculty' ? 'faculty' : 'student',
        institution: institution.trim() || 'CampusGenie University',
        department: department.trim() || 'General Studies',
        campusId: campusId.trim() || `CG-${Math.floor(100000 + Math.random() * 900000)}`,
      });
      navigate(ROUTES.DASHBOARD);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register with Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setLoading(true);
    setError(null);
    try {
      const ok = await refreshVerificationStatus();
      if (ok) {
        navigate(ROUTES.DASHBOARD);
      } else {
        setError('Verification link has not been confirmed yet. Check your inbox or spam folder.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setError(null);
    try {
      await resendVerificationEmail();
      setInfoMessage(`Verification email resent to ${user?.email || email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-6">
      <Surface padding="lg" className="space-y-6">
        <div className="flex items-center gap-3">
          <CampusLogo size={34} />
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Register for CampusGenie
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create your verified institutional account
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
            {infoMessage}
          </div>
        )}

        {(verificationSent || (user && !isEmailVerified)) ? (
          <div className="p-5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-4">
            <div className="flex items-start gap-3">
              <MailCheck className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Check Your Inbox to Verify Your Email
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  We sent a verification link to <strong>{user?.email || email}</strong>. Click the link
                  in your email, then click below to activate your CampusGenie account.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary" size="sm" loading={loading} onClick={() => void handleCheckVerification()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>I&apos;ve Verified — Continue</span>
              </Button>
              <Button variant="outline" size="sm" loading={loading} onClick={() => void handleResend()}>
                <span>Resend Verification</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                <span>Use Another Account</span>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  id="reg-name"
                  label="Full Name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Jordan Alvarez"
                />
                <TextField
                  id="reg-email"
                  type="email"
                  label="Email Address"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@university.edu"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  id="reg-password"
                  type="password"
                  label="Password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
                <TextField
                  id="reg-confirm-password"
                  type="password"
                  label="Confirm Password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  id="reg-institution"
                  label="College or Institution"
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g., Northgate University"
                />
                <TextField
                  id="reg-dept"
                  label="Department"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g., Electrical Engineering"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectField
                  id="reg-role"
                  label="Campus Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  hint="Administrator roles can only be assigned by an authorized administrator."
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty Member</option>
                </SelectField>

                <TextField
                  id="reg-campus-id"
                  label="Campus ID (Optional)"
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  placeholder="e.g., STU-2026-4810"
                />
              </div>

              <Button type="submit" variant="purple" size="lg" className="w-full" loading={loading}>
                <UserPlus className="h-4 w-4" />
                <span>Create Account & Send Verification</span>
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
              onClick={handleGoogleRegister}
            >
              <span>Register with Google</span>
            </Button>
          </>
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Already registered?</span>
          <Link to={ROUTES.LOGIN} className="font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            Sign In Instead
          </Link>
        </div>
      </Surface>
    </div>
  );
}
