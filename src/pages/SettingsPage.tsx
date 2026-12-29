import { CheckCircle2, LogOut, Moon, Save, ShieldCheck, Sun } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.tsx';
import { SelectField, TextField } from '../components/ui/FormFields.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { ROUTES } from '../config/routes.ts';
import { SUPPORTED_LANGUAGES } from '../config/languages.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { useTheme } from '../hooks/useTheme.ts';
import { verifyBackendSession } from '../services/aiService.ts';
import type { SupportedLanguage, ThemeMode, TonePreference, TtsVoiceName } from '../types/index.ts';
import { formatRoleLabel } from '../utils/formatters.ts';

export function SettingsPage() {
  const { user, profile, privateInfo, isBootstrappedAdmin, savePreferences, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme(profile?.theme);

  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [department, setDepartment] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [campusId, setCampusId] = useState('');
  const [preferredTone, setPreferredTone] = useState<TonePreference>('academic');
  const [voiceName, setVoiceName] = useState<TtsVoiceName>('Kore');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(language);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [backendVerified, setBackendVerified] = useState<boolean | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setInstitution(profile.institution);
      setDepartment(profile.department);
      setPhotoUrl(profile.photoUrl);
      setPreferredTone(profile.preferredTone);
      setVoiceName(profile.voiceName);
      setPreferredLanguage(profile.preferredLanguage || language);
      setTheme(profile.theme);
      setAvatarBroken(false);
    }
    if (privateInfo) {
      setCampusId(privateInfo.campusId);
    }
  }, [profile, privateInfo, language, setTheme]);

  useEffect(() => {
    if (!user) return;
    verifyBackendSession()
      .then((res) => setBackendVerified(res.verified))
      .catch(() => setBackendVerified(false));
  }, [user]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);
    setSavedBanner(false);
    try {
      await savePreferences({
        displayName,
        institution,
        department,
        photoUrl,
        campusId,
        preferredTone,
        voiceName,
        preferredLanguage,
        theme,
      });
      setLanguage(preferredLanguage);
      setSavedBanner(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile and settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSelect = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
  };

  const effectiveRole = isBootstrappedAdmin ? 'admin' : profile?.role || 'student';
  const initials = (displayName || profile?.displayName || user?.email || 'CG')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            User Profile & Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your profile picture, campus identity, AI defaults, and appearance theme.
          </p>
        </div>
        {effectiveRole === 'admin' && (
          <Link to={ROUTES.ADMIN}>
            <Button variant="purple" size="sm">
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Role Management</span>
            </Button>
          </Link>
        )}
      </div>

      {/* Appearance Card */}
      <Surface className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance Theme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp Daylight White and Deep Slate Dark surfaces.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-900 text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </Surface>

      {/* Profile & Account Settings Form */}
      {user && (
        <Surface>
          <form onSubmit={handleSave} className="space-y-6">
            {/* Profile Picture & Verified Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-4">
                {photoUrl && !avatarBroken ? (
                  <img
                    src={photoUrl}
                    alt={displayName || 'Profile avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white font-display text-lg font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {displayName || profile?.displayName || 'Campus Member'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user.email} · {formatRoleLabel(effectiveRole)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Email verified ·{' '}
                    {backendVerified === true
                      ? 'Backend token verified'
                      : backendVerified === false
                        ? 'Backend session unverified'
                        : 'Checking session...'}
                  </p>
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </Button>
            </div>

            {error && (
              <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {savedBanner && (
              <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Your profile and account settings have been saved.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                id="set-name"
                label="Full Name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <TextField
                id="set-email"
                label="Verified Email"
                value={user.email || ''}
                disabled
                hint="Managed by Firebase Authentication"
              />
              <TextField
                id="set-institution"
                label="College or Institution"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
              <TextField
                id="set-dept"
                label="Department"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
              <TextField
                id="set-role-readonly"
                label="Assigned Campus Role"
                value={formatRoleLabel(effectiveRole)}
                disabled
                hint="Role changes are managed exclusively by authorized administrators."
              />
              <TextField
                id="set-campus-id"
                label="Campus ID"
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
              />
              <div className="sm:col-span-2">
                <TextField
                  id="set-photo-url"
                  type="url"
                  label="Profile Picture URL (HTTPS)"
                  value={photoUrl}
                  onChange={(e) => {
                    setPhotoUrl(e.target.value);
                    setAvatarBroken(false);
                  }}
                  placeholder="https://example.edu/avatar.jpg"
                />
              </div>
              <SelectField
                id="set-tone"
                label="Default AI Response Tone"
                value={preferredTone}
                onChange={(e) => setPreferredTone(e.target.value as TonePreference)}
              >
                <option value="academic">Academic</option>
                <option value="concise">Concise</option>
                <option value="socratic">Socratic</option>
              </SelectField>
              <SelectField
                id="set-voice"
                label="Default Voice Persona"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value as TtsVoiceName)}
              >
                <option value="Kore">Kore</option>
                <option value="Puck">Puck</option>
                <option value="Charon">Charon</option>
                <option value="Fenrir">Fenrir</option>
                <option value="Zephyr">Zephyr</option>
              </SelectField>
              <div className="sm:col-span-2">
                <SelectField
                  id="set-language"
                  label="Default Assistant Language"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                  hint="Applied automatically across AI Chat, Campus Info, Study Assistant, PDF Analyzer, and Voice."
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name === lang.nativeName ? lang.name : `${lang.name} (${lang.nativeName})`}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" loading={saving}>
                <Save className="h-4 w-4" />
                <span>Save Profile & Settings</span>
              </Button>
            </div>
          </form>
        </Surface>
      )}
    </div>
  );
}
