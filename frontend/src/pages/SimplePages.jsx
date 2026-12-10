import { useState } from 'react';
import toast from 'react-hot-toast';
import { BugsList, TasksList } from '../components/Lists';
import { Avatar, Badge, ErrorState, Field, PageHeader, PageLoader, Spinner } from '../components/ui';
import { authApi, errMsg, usersApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';

export const BugsPage = () => (<div><PageHeader title="Bugs" subtitle="Every bug across the projects you can access." /><BugsList /></div>);
export const TasksPage = () => (<div><PageHeader title="Tasks" subtitle="Plan and track the work." /><TasksList /></div>);

export function Team() {
  const { user, isAdmin } = useAuth();
  const { data, loading, error, reload } = useFetch(() => usersApi.list(), []);
  const setRole = async (id, role) => {
    try { await usersApi.setRole(id, role); toast.success('Role updated'); reload(true); } catch (e) { toast.error(errMsg(e)); }
  };
  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div>
      <PageHeader title="Team" subtitle={isAdmin ? 'Promote developers to admin or demote admins.' : 'Everyone using this workspace.'} />
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {data.data.map((u) => (
          <div key={u._id} className="flex flex-wrap items-center gap-3 p-4">
            <Avatar name={u.name} /><div className="min-w-0 flex-1"><p className="text-sm font-medium">{u.name}{u._id === user._id && <span className="text-slate-400"> (you)</span>}</p><p className="truncate text-xs text-slate-500">{u.email}</p></div>
            {isAdmin && u._id !== user._id ? (
              <select className="input w-auto py-1" value={u.role} onChange={(e) => setRole(u._id, e.target.value)} aria-label={`Role for ${u.name}`}><option value="developer">Developer</option><option value="admin">Admin</option></select>
            ) : <Badge value={u.role} />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user.name, title: user.title || '', bio: user.bio || '', currentPassword: '', password: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { name: f.name, title: f.title, bio: f.bio };
    if (f.password) { body.password = f.password; body.currentPassword = f.currentPassword; }
    try {
      const { user: u } = await authApi.updateProfile(body);
      setUser(u);
      setF((s) => ({ ...s, currentPassword: '', password: '' }));
      toast.success('Profile updated');
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" subtitle="Manage your account details." />
      <form onSubmit={submit} className="card space-y-4 p-6">
        <div className="flex items-center gap-4"><Avatar name={user.name} size="h-14 w-14 text-lg" /><div><p className="font-semibold">{user.email}</p><Badge value={user.role} /></div></div>
        <Field label="Name"><input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Job title"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Bio"><textarea className="input" rows={3} maxLength={300} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
        <div className="grid gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
          <Field label="Current password"><input type="password" className="input" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
          <Field label="New password" hint="Leave blank to keep it."><input type="password" minLength={8} className="input" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        </div>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Save profile</button>
      </form>
    </div>
  );
}
