import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Field, Spinner } from './ui';
import { bugsApi, errMsg, projectsApi, tasksApi, usersApi } from '../services/api';
import useProjectMembers from '../hooks/useProjectMembers';
import { BUG_STATUSES, PRIORITIES, PROJECT_STATUSES, TASK_STATUSES, label, toInputDate } from '../utils/format';

const Select = ({ value, onChange, options, children, ...rest }) => (
  <select className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
    {children || options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
  </select>
);

function FormShell({ onSubmit, saving, onCancel, submitText, children }) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {children}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />}{submitText}</button>
      </div>
    </form>
  );
}

// Shared submit wrapper: toast on success/failure, close on success.
function useSubmit(action, successMsg, onSaved) {
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await action();
      toast.success(successMsg);
      onSaved(res);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };
  return [saving, submit];
}

export function ProjectForm({ project, onSaved, onCancel }) {
  const [users, setUsers] = useState([]);
  const [f, setF] = useState({
    name: project?.name || '', description: project?.description || '',
    manager: project?.manager?._id || '', members: project?.members?.map((m) => m._id) || [],
    deadline: toInputDate(project?.deadline), status: project?.status || 'active',
  });
  useEffect(() => { usersApi.list().then((d) => setUsers(d.data)); }, []);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (id) => set('members')(f.members.includes(id) ? f.members.filter((m) => m !== id) : [...f.members, id]);

  const [saving, submit] = useSubmit(() => {
    const body = { ...f, manager: f.manager || null, deadline: f.deadline || null };
    return project ? projectsApi.update(project._id, body) : projectsApi.create(body);
  }, project ? 'Project updated' : 'Project created', onSaved);

  return (
    <FormShell onSubmit={submit} saving={saving} onCancel={onCancel} submitText={project ? 'Save changes' : 'Create project'}>
      <Field label="Name"><input className="input" required minLength={2} value={f.name} onChange={(e) => set('name')(e.target.value)} /></Field>
      <Field label="Description"><textarea className="input" rows={3} value={f.description} onChange={(e) => set('description')(e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project manager">
          <Select value={f.manager} onChange={set('manager')}>
            <option value="">— None —</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
          </Select>
        </Field>
        <Field label="Deadline"><input type="date" className="input" value={f.deadline} onChange={(e) => set('deadline')(e.target.value)} /></Field>
      </div>
      {project && <Field label="Status"><Select value={f.status} onChange={set('status')} options={PROJECT_STATUSES} /></Field>}
      <Field label="Team members" hint="The manager and you are always added automatically.">
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-300 p-2 dark:border-slate-700">
          {users.map((u) => (
            <label key={u._id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
              <input type="checkbox" checked={f.members.includes(u._id)} onChange={() => toggle(u._id)} /> {u.name} <span className="text-xs text-slate-500">{u.email}</span>
            </label>
          ))}
        </div>
      </Field>
    </FormShell>
  );
}

function ProjectAndAssignee({ f, set, projects, lockProject }) {
  const members = useProjectMembers(f.project);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Project">
        <Select value={f.project} onChange={(v) => { set('project')(v); set('assignee')(''); }} required disabled={lockProject}>
          <option value="">Select a project…</option>
          {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </Select>
      </Field>
      <Field label="Assignee">
        <Select value={f.assignee} onChange={set('assignee')} disabled={!f.project}>
          <option value="">Unassigned</option>
          {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </Select>
      </Field>
    </div>
  );
}

export function BugForm({ bug, projects, defaultProject, onSaved, onCancel }) {
  const [f, setF] = useState({
    project: bug?.project?._id || defaultProject || '', title: bug?.title || '', description: bug?.description || '',
    stepsToReproduce: bug?.stepsToReproduce || '', expectedResult: bug?.expectedResult || '', actualResult: bug?.actualResult || '',
    priority: bug?.priority || 'medium', status: bug?.status || 'open', assignee: bug?.assignee?._id || '', dueDate: toInputDate(bug?.dueDate),
  });
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const text = (k) => ({ value: f[k], onChange: (e) => set(k)(e.target.value) });

  const [saving, submit] = useSubmit(() => {
    const body = { ...f, assignee: f.assignee || null, dueDate: f.dueDate || null };
    if (bug) { delete body.project; return bugsApi.update(bug._id, body); }
    return bugsApi.create(body);
  }, bug ? 'Bug updated' : 'Bug reported', onSaved);

  return (
    <FormShell onSubmit={submit} saving={saving} onCancel={onCancel} submitText={bug ? 'Save changes' : 'Report bug'}>
      <ProjectAndAssignee f={f} set={set} projects={projects} lockProject={Boolean(bug)} />
      <Field label="Title"><input className="input" required minLength={3} {...text('title')} /></Field>
      <Field label="Description"><textarea className="input" rows={3} required minLength={3} {...text('description')} /></Field>
      <Field label="Steps to reproduce"><textarea className="input" rows={3} placeholder={'1. Go to…\n2. Click…'} {...text('stepsToReproduce')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Expected result"><textarea className="input" rows={2} {...text('expectedResult')} /></Field>
        <Field label="Actual result"><textarea className="input" rows={2} {...text('actualResult')} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Priority"><Select value={f.priority} onChange={set('priority')} options={PRIORITIES} /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={BUG_STATUSES} /></Field>
        <Field label="Due date"><input type="date" className="input" {...text('dueDate')} /></Field>
      </div>
    </FormShell>
  );
}

export function TaskForm({ task, projects, defaultProject, onSaved, onCancel }) {
  const [f, setF] = useState({
    project: task?.project?._id || defaultProject || '', title: task?.title || '', description: task?.description || '',
    status: task?.status || 'todo', priority: task?.priority || 'medium', assignee: task?.assignee?._id || '',
    deadline: toInputDate(task?.deadline), completion: task?.completion ?? 0,
  });
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const text = (k) => ({ value: f[k], onChange: (e) => set(k)(e.target.value) });

  const [saving, submit] = useSubmit(() => {
    const body = { ...f, assignee: f.assignee || null, deadline: f.deadline || null, completion: Number(f.completion) };
    if (task) { delete body.project; return tasksApi.update(task._id, body); }
    return tasksApi.create(body);
  }, task ? 'Task updated' : 'Task created', onSaved);

  return (
    <FormShell onSubmit={submit} saving={saving} onCancel={onCancel} submitText={task ? 'Save changes' : 'Create task'}>
      <ProjectAndAssignee f={f} set={set} projects={projects} lockProject={Boolean(task)} />
      <Field label="Title"><input className="input" required minLength={3} {...text('title')} /></Field>
      <Field label="Description"><textarea className="input" rows={3} {...text('description')} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={TASK_STATUSES} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set('priority')} options={PRIORITIES} /></Field>
        <Field label="Deadline"><input type="date" className="input" {...text('deadline')} /></Field>
      </div>
      <Field label={`Completion: ${f.status === 'done' ? 100 : f.completion}%`}>
        <input type="range" min="0" max="100" step="5" className="w-full" disabled={f.status === 'done'} value={f.status === 'done' ? 100 : f.completion} onChange={(e) => set('completion')(e.target.value)} />
      </Field>
    </FormShell>
  );
}
