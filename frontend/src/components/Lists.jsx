import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarClock, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { bugsApi, errMsg, projectsApi, tasksApi, usersApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import useDebounce from '../hooks/useDebounce';
import useRealtime from '../hooks/useRealtime';
import { Avatar, Badge, ConfirmDialog, EmptyState, ErrorState, Modal, PageLoader, Pagination, ProgressBar } from './ui';
import { BugForm, TaskForm } from './forms';
import CommentThread from './CommentThread';
import { BUG_STATUSES, PRIORITIES, TASK_STATUSES, fmtDate, isOverdue, label } from '../utils/format';

function FilterBar({ f, set, statuses, sorts, users }) {
  return (
    <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="relative sm:col-span-2 lg:col-span-1">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input className="input pl-9" placeholder="Search…" value={f.search} onChange={(e) => set({ search: e.target.value })} aria-label="Search" />
      </div>
      <select className="input" value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label="Filter by status">
        <option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      <select className="input" value={f.priority} onChange={(e) => set({ priority: e.target.value })} aria-label="Filter by priority">
        <option value="">All priorities</option>{PRIORITIES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      <select className="input" value={f.assignee} onChange={(e) => set({ assignee: e.target.value })} aria-label="Filter by assignee">
        <option value="">Any assignee</option><option value="me">Assigned to me</option><option value="unassigned">Unassigned</option>
        {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
      </select>
      <select className="input" value={f.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
        {sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

// Shared behaviour for the bug and task lists: filters, pagination, realtime refresh, CRUD dialogs.
function useListState(api, projectId, realtimeEvents) {
  const [f, setF] = useState({ search: '', status: '', priority: '', assignee: '', sort: '-createdAt' });
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const search = useDebounce(f.search);
  useEffect(() => { usersApi.list().then((d) => setUsers(d.data)); projectsApi.list({ limit: 100 }).then((d) => setProjects(d.data)); }, []);
  useEffect(() => setPage(1), [search, f.status, f.priority, f.assignee, f.sort, projectId]);

  const params = { page, limit: 8, search: search || undefined, status: f.status || undefined, priority: f.priority || undefined, assignee: f.assignee || undefined, sort: f.sort, project: projectId || undefined };
  const { data, loading, error, reload } = useFetch(() => api.list(params), [page, search, f.status, f.priority, f.assignee, f.sort, projectId]);
  useRealtime(realtimeEvents, () => reload(true));
  return { f, set: (patch) => setF((s) => ({ ...s, ...patch })), page, setPage, users, projects, data, loading, error, reload };
}

function useDelete(api, noun, reload) {
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try { await api.remove(target._id); toast.success(`${noun} deleted`); setTarget(null); reload(true); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return { target, setTarget, busy, confirm };
}

export function BugsList({ projectId }) {
  const s = useListState(bugsApi, projectId, ['bug:created', 'bug:updated', 'bug:deleted']);
  const [editing, setEditing] = useState(null); // null | 'new' | bug
  const del = useDelete(bugsApi, 'Bug', s.reload);
  const sorts = [['-createdAt', 'Newest first'], ['createdAt', 'Oldest first'], ['dueDate', 'Due date (earliest)'], ['-dueDate', 'Due date (latest)']];

  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" />Report bug</button></div>
      <FilterBar f={s.f} set={s.set} statuses={BUG_STATUSES} sorts={sorts} users={s.users} />
      {s.loading && !s.data ? <PageLoader /> : s.error ? <ErrorState message={s.error} onRetry={s.reload} /> : !s.data.data.length ? (
        <EmptyState title="No bugs found" text="Nothing matches your filters, or nothing has been reported yet." action={<button className="btn-primary" onClick={() => setEditing('new')}>Report a bug</button>} />
      ) : (
        <>
          <div className="space-y-3">
            {s.data.data.map((b) => (
              <div key={b._id} className="card flex flex-wrap items-center gap-3 p-4 transition hover:border-brand-400 animate-in">
                <div className="min-w-0 flex-1">
                  <Link to={`/bugs/${b._id}`} className="font-medium hover:text-brand-600">{b.title}</Link>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {!projectId && <span>{b.project?.name}</span>}
                    <span>Reported by {b.reporter?.name} · {fmtDate(b.createdAt)}</span>
                    {b.dueDate && <span className={`flex items-center gap-1 ${isOverdue(b.dueDate, ['resolved', 'closed'].includes(b.status)) ? 'text-red-500' : ''}`}><CalendarClock className="h-3 w-3" />{fmtDate(b.dueDate)}</span>}
                  </p>
                </div>
                <Badge value={b.priority} /><Badge value={b.status} />
                {b.assignee ? <Avatar name={b.assignee.name} /> : <span className="text-xs text-slate-400">Unassigned</span>}
                <div className="flex">
                  <button className="btn-ghost" onClick={() => setEditing(b)} aria-label="Edit bug"><Pencil className="h-4 w-4" /></button>
                  <button className="btn-ghost text-red-500" onClick={() => del.setTarget(b)} aria-label="Delete bug"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={s.data.page} pages={s.data.pages} onChange={s.setPage} />
        </>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'Report a bug' : 'Edit bug'} onClose={() => setEditing(null)} wide>
          <BugForm bug={editing === 'new' ? null : editing} projects={s.projects} defaultProject={projectId} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); s.reload(true); }} />
        </Modal>
      )}
      {del.target && <ConfirmDialog title="Delete bug?" message={`"${del.target.title}" and its comments will be permanently removed.`} onConfirm={del.confirm} onCancel={() => del.setTarget(null)} busy={del.busy} />}
    </div>
  );
}

export function TasksList({ projectId }) {
  const s = useListState(tasksApi, projectId, ['task:created', 'task:updated', 'task:deleted']);
  const [editing, setEditing] = useState(null);
  const del = useDelete(tasksApi, 'Task', s.reload);
  const sorts = [['-createdAt', 'Newest first'], ['createdAt', 'Oldest first'], ['deadline', 'Deadline (earliest)'], ['-deadline', 'Deadline (latest)']];

  const quickStatus = async (t, status) => {
    try { await tasksApi.update(t._id, { status }); s.reload(true); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <div className="mb-4 flex justify-end"><button className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" />New task</button></div>
      <FilterBar f={s.f} set={s.set} statuses={TASK_STATUSES} sorts={sorts} users={s.users} />
      {s.loading && !s.data ? <PageLoader /> : s.error ? <ErrorState message={s.error} onRetry={s.reload} /> : !s.data.data.length ? (
        <EmptyState title="No tasks found" text="Create a task to start tracking work." action={<button className="btn-primary" onClick={() => setEditing('new')}>New task</button>} />
      ) : (
        <>
          <div className="space-y-3">
            {s.data.data.map((t) => (
              <div key={t._id} className="card space-y-3 p-4 animate-in">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <button onClick={() => setEditing(t)} className="text-left font-medium hover:text-brand-600">{t.title}</button>
                    <p className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                      {!projectId && <span>{t.project?.name}</span>}
                      {t.deadline && <span className={`flex items-center gap-1 ${isOverdue(t.deadline, t.status === 'done') ? 'text-red-500' : ''}`}><CalendarClock className="h-3 w-3" />{fmtDate(t.deadline)}</span>}
                    </p>
                  </div>
                  <Badge value={t.priority} />
                  <select className="input w-auto py-1" value={t.status} onChange={(e) => quickStatus(t, e.target.value)} aria-label="Task status">
                    {TASK_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                  </select>
                  {t.assignee ? <Avatar name={t.assignee.name} /> : <span className="text-xs text-slate-400">Unassigned</span>}
                  <div className="flex">
                    <button className="btn-ghost" onClick={() => setEditing(t)} aria-label="Edit task"><Pencil className="h-4 w-4" /></button>
                    <button className="btn-ghost text-red-500" onClick={() => del.setTarget(t)} aria-label="Delete task"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <div className="flex items-center gap-3"><ProgressBar value={t.completion} /><span className="w-10 text-right text-xs text-slate-500">{t.completion}%</span></div>
              </div>
            ))}
          </div>
          <Pagination page={s.data.page} pages={s.data.pages} onChange={s.setPage} />
        </>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'New task' : 'Edit task'} onClose={() => setEditing(null)} wide>
          <TaskForm task={editing === 'new' ? null : editing} projects={s.projects} defaultProject={projectId} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); s.reload(true); }} />
          {editing !== 'new' && <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800"><TaskComments id={editing._id} /></div>}
        </Modal>
      )}
      {del.target && <ConfirmDialog title="Delete task?" message={`"${del.target.title}" will be permanently removed.`} onConfirm={del.confirm} onCancel={() => del.setTarget(null)} busy={del.busy} />}
    </div>
  );
}

const TaskComments = ({ id }) => <CommentThread targetType="task" target={id} />;
