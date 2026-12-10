import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bug } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../services/api';
import { Field, Spinner } from '../components/ui';

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-slate-50 to-white p-4 dark:from-slate-950 dark:via-slate-950 dark:to-brand-700/20">
      <div className="card w-full max-w-md p-8 animate-in">
        <div className="mb-6 flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><Bug className="h-5 w-5" /></span><span className="text-xl font-bold">DevTrack</span></div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
        {children}
        <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
      </div>
    </div>
  );
}

function useAuthForm(action) {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const submit = async (e, body) => {
    e.preventDefault();
    setBusy(true);
    try { await action(body); navigate(location.state?.from?.pathname || '/', { replace: true }); } catch (err) { toast.error(errMsg(err)); setBusy(false); }
  };
  return [busy, submit];
}

export function Login() {
  const { user, login } = useAuth();
  const [f, setF] = useState({ email: '', password: '' });
  const [busy, submit] = useAuthForm(login);
  if (user) return <Navigate to="/" replace />;
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your workspace." footer={<>New to DevTrack? <Link className="font-medium text-brand-600" to="/register">Create an account</Link></>}>
      <form className="space-y-4" onSubmit={(e) => submit(e, f)}>
        <Field label="Email"><input type="email" required className="input" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required className="input" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Sign in</button>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [busy, submit] = useAuthForm(register);
  if (user) return <Navigate to="/" replace />;
  return (
    <AuthShell title="Create your account" subtitle="The first account on a fresh install becomes the admin." footer={<>Already registered? <Link className="font-medium text-brand-600" to="/login">Sign in</Link></>}>
      <form className="space-y-4" onSubmit={(e) => submit(e, f)}>
        <Field label="Full name"><input required minLength={2} className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" required className="input" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" hint="At least 8 characters."><input type="password" required minLength={8} className="input" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}Create account</button>
      </form>
    </AuthShell>
  );
}
