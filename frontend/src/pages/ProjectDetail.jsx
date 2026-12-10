import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { dashboardApi, projectsApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import useRealtime from '../hooks/useRealtime';
import { Avatar, Badge, ErrorState, Modal, PageLoader, ProgressBar } from '../components/ui';
import { BugsList, TasksList } from '../components/Lists';
import ActivityList from '../components/ActivityList';
import { ProjectForm } from '../components/forms';
import { useAuth } from '../context/AuthContext';
import { fmtDate } from '../utils/format';

const TABS = ['Bugs', 'Tasks', 'Team', 'Activity'];

export default function ProjectDetail() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState('Bugs');
  const [editing, setEditing] = useState(false);
  const { data, loading, error, reload } = useFetch(() => projectsApi.get(id), [id]);
  const activity = useFetch(() => dashboardApi.activities({ project: id }), [id]);

  useRealtime(['bug:created', 'bug:updated', 'bug:deleted', 'task:created', 'task:updated', 'task:deleted', 'project:updated'], () => reload(true));
  useRealtime(['activity:new'], (_e, a) => String(a.project) === id && activity.reload(true));

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const p = data.project;
  const canEdit = isAdmin || p.manager?._id === user._id;

  return (
    <div>
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600"><ArrowLeft className="h-4 w-4" />All projects</Link>
      <div className="card mb-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-2xl font-bold">{p.name}</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">{p.description || 'No description.'}</p></div>
          <div className="flex items-center gap-2"><Badge value={p.status} />{canEdit && <button className="btn-secondary" onClick={() => setEditing(true)}>Edit</button>}</div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-4">
          <div><p className="label">Manager</p><p className="text-sm">{p.manager?.name || '—'}</p></div>
          <div><p className="label">Deadline</p><p className="flex items-center gap-1 text-sm"><CalendarClock className="h-4 w-4" />{fmtDate(p.deadline)}</p></div>
          <div><p className="label">Work items</p><p className="text-sm">{p.bugCount} bugs · {p.taskCount} tasks</p></div>
          <div><p className="label">Progress · {p.progress}%</p><div className="pt-2"><ProgressBar value={p.progress} /></div></div>
        </div>
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition ${tab === t ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>{t}</button>
        ))}
      </div>

      {tab === 'Bugs' && <BugsList projectId={id} />}
      {tab === 'Tasks' && <TasksList projectId={id} />}
      {tab === 'Team' && (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {p.members.map((m) => (
            <div key={m._id} className="flex items-center gap-3 p-4">
              <Avatar name={m.name} /><div className="flex-1"><p className="text-sm font-medium">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></div>
              {p.manager?._id === m._id && <span className="text-xs font-medium text-brand-600">Project manager</span>}<Badge value={m.role} />
            </div>
          ))}
        </div>
      )}
      {tab === 'Activity' && <div className="card p-5"><ActivityList items={activity.data?.data} /></div>}

      {editing && <Modal title="Edit project" onClose={() => setEditing(false)}><ProjectForm project={p} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(true); }} /></Modal>}
    </div>
  );
}
