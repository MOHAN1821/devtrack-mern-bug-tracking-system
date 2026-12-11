import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarClock, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { errMsg, projectsApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import useDebounce from '../hooks/useDebounce';
import useRealtime from '../hooks/useRealtime';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, PageLoader, Pagination, ProgressBar } from '../components/ui';
import { ProjectForm } from '../components/forms';
import { PROJECT_STATUSES, fmtDate, isOverdue, label } from '../utils/format';

export default function Projects() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounce(search);
  useEffect(() => setPage(1), [q, status, sort]);

  const { data, loading, error, reload } = useFetch(() => projectsApi.list({ page, limit: 9, search: q || undefined, status: status || undefined, sort }), [page, q, status, sort]);
  useRealtime(['project:updated', 'project:deleted', 'bug:created', 'bug:updated', 'task:updated'], () => reload(true));

  const remove = async () => {
    setBusy(true);
    try { await projectsApi.remove(deleting._id); toast.success('Project deleted'); setDeleting(null); reload(true); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Projects" subtitle="Everything your team is building.">
        {isAdmin && <button className="btn-primary" onClick={() => navigate('/projects/new')}><Plus className="h-4 w-4" />New project</button>}
      </PageHeader>
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search projects…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search projects" /></div>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option>{PROJECT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="-createdAt">Newest first</option><option value="createdAt">Oldest first</option><option value="deadline">Deadline (earliest)</option><option value="name">Name (A–Z)</option></select>
      </div>

      {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data.data.length ? (
        <EmptyState title="No projects yet" text={isAdmin ? 'Create your first project to get started.' : 'You have not been added to any project yet. Ask an admin to add you.'} action={isAdmin && <button className="btn-primary" onClick={() => navigate('/projects/new')}>Create project</button>} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.data.map((p) => (
              <div key={p._id} className="card flex flex-col p-5 transition hover:border-brand-400 animate-in">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/projects/${p._id}`} className="text-lg font-semibold hover:text-brand-600">{p.name}</Link>
                  <Badge value={p.status} />
                </div>
                <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-500">{p.description || 'No description.'}</p>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Progress</span><span>{p.progress}%</span></div>
                  <ProgressBar value={p.progress} />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex -space-x-2">{p.members.slice(0, 4).map((m) => <Avatar key={m._id} name={m.name} size="h-7 w-7 text-[10px] ring-2 ring-white dark:ring-slate-900" />)}{p.members.length > 4 && <span className="pl-3 text-xs text-slate-500">+{p.members.length - 4}</span>}</div>
                  <span className={`flex items-center gap-1 text-xs ${isOverdue(p.deadline, p.status === 'completed') ? 'text-red-500' : 'text-slate-500'}`}><CalendarClock className="h-3.5 w-3.5" />{fmtDate(p.deadline)}</span>
                </div>
                {isAdmin && (
                  <div className="mt-3 flex justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button className="btn-ghost" onClick={() => setEditing(p)} aria-label="Edit project"><Pencil className="h-4 w-4" /></button>
                    <button className="btn-ghost text-red-500" onClick={() => setDeleting(p)} aria-label="Delete project"><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'New project' : 'Edit project'} onClose={() => setEditing(null)}>
          <ProjectForm project={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(true); }} />
        </Modal>
      )}
      {deleting && <ConfirmDialog title="Delete project?" message={`"${deleting.name}" and ALL its bugs, tasks and comments will be permanently deleted.`} onConfirm={remove} onCancel={() => setDeleting(null)} busy={busy} />}
    </div>
  );
}
