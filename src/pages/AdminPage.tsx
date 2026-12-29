import { CheckCircle2, ShieldCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../components/ui/Button.tsx';
import { SectionHeader, Surface } from '../components/ui/Surface.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { assignUserRole, listAllUsers } from '../services/firestoreService.ts';
import type { UserProfile, UserRole } from '../types/index.ts';
import { formatRoleLabel } from '../utils/formatters.ts';

export function AdminPage() {
  const { user, refreshProfile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAllUsers();
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load CampusGenie user directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (targetUser: UserProfile, newRole: UserRole) => {
    if (!user || targetUser.role === newRole) return;
    setUpdatingUid(targetUser.uid);
    setError(null);
    setNotice(null);
    try {
      await assignUserRole({
        targetUid: targetUser.uid,
        newRole,
        grantedByUid: user.uid,
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: newRole } : u)),
      );
      if (targetUser.uid === user.uid) {
        await refreshProfile();
      }
      setNotice(`Updated ${targetUser.displayName} to ${formatRoleLabel(newRole)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Administrator Role Management"
        subtitle="Only authorized administrators can assign or revoke Faculty and Administrator roles."
        action={
          <Button variant="outline" size="sm" onClick={() => void loadUsers()} loading={loading}>
            <Users className="h-3.5 w-3.5" />
            <span>Refresh Users</span>
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <Surface padding="none">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Campus User Accounts
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Loading user accounts...
          </div>
        ) : users.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            No registered user accounts found yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">Member</th>
                  <th className="px-6 py-3 font-medium">Institution</th>
                  <th className="px-6 py-3 font-medium">Department</th>
                  <th className="px-6 py-3 font-medium">Current Role</th>
                  <th className="px-6 py-3 font-medium text-right">Assign Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {users.map((member) => (
                  <tr key={member.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                      {member.displayName}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">
                      {member.institution}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">
                      {member.department}
                    </td>
                    <td className="px-6 py-3.5 text-xs font-medium text-blue-700 dark:text-blue-400">
                      {formatRoleLabel(member.role)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <select
                        aria-label={`Assign role for ${member.displayName}`}
                        value={member.role}
                        disabled={updatingUid === member.uid}
                        onChange={(e) => void handleRoleChange(member, e.target.value as UserRole)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="student">Student</option>
                        <option value="faculty">Faculty Member</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>
    </div>
  );
}
