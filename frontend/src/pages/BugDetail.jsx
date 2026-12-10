import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, History, Pencil, Trash2 } from 'lucide-react';
import { bugsApi, errMsg, projectsApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import useRealtime from '../hooks/useRealtime';
import { Avatar, Badge, ConfirmDialog, ErrorState, Modal, PageLoader } from '../components/ui';
import { BugForm } from '../components/forms';
import CommentThread from '../components/CommentThread';
import { BUG_STATUSES, fmtDate, fmtDateTime, label } from '../utils/format';

const Block = ({ title, text }) => text ? (<div><p className="label">{title}</p><p className="whitespace-pre-wrap text-sm">{text}</p></div>) : null;

export default function BugDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [projects, setProjects] = useState([]);
  const { data, loading, error, reload } = useFetch(() => bugsApi.get(id), [id]);

  // Live: another user edits or deletes this bug -> this page updates / redirects.
  useRealtime(['bug:updated', 'bug:deleted'], (ev, p) => {
    if (p._id !== id) return;
    if (ev === 'bug:deleted') { toast('This bug was deleted'); navigate('/bugs'); } else reload(true);
  });

  const openEdit = async () => { setProjects((await projectsApi.list({ limit: 100 })).data); setEditing(true); };
  const setStatus = async (status) => {
    try { await bugsApi.update(id, { status }); reload(true); toast.success('Status updated'); } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async () => {
    try { await bugsApi.remove(id); toast.success('Bug deleted'); navigate('/bugs'); } catch (e) { toast.error(errMsg(e)); setDeleting(false); }
  };

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const b = data.bug;

  return (
    <div>
      <Link to="/bugs" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600"><ArrowLeft className="h-4 w-4" />All bugs</Link>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h1 className="text-xl font-bold">{b.title}</h1><p className="mt-1 text-xs text-slate-500">in <Link className="text-brand-600" to={`/projects/${b.project._id}`}>{b.project.name}</Link> · reported {fmtDateTime(b.createdAt)} by {b.reporter?.name}</p></div>
              <div className="flex"><button className="btn-ghost" onClick={openEdit} aria-label="Edit bug"><Pencil className="h-4 w-4" /></button><button className="btn-ghost text-red-500" onClick={() => setDeleting(true)} aria-label="Delete bug"><Trash2 className="h-4 w-4" /></button></div>
            </div>
            <Block title="Description" text={b.description} />
            <Block title="Steps to reproduce" text={b.stepsToReproduce} />
            <div className="grid gap-4 sm:grid-cols-2"><Block title="Expected result" text={b.expectedResult} /><Block title="Actual result" text={b.actualResult} /></div>
          </div>
          <div className="card p-6"><CommentThread targetType="bug" target={id} /></div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-4 p-5">
            <div><p className="label">Status</p><select className="input" value={b.status} onChange={(e) => setStatus(e.target.value)}>{BUG_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></div>
            <div className="flex items-center justify-between"><span className="label mb-0">Priority</span><Badge value={b.priority} /></div>
            <div className="flex items-center justify-between"><span className="label mb-0">Assignee</span>{b.assignee ? <span className="flex items-center gap-2 text-sm"><Avatar name={b.assignee.name} size="h-6 w-6 text-[10px]" />{b.assignee.name}</span> : <span className="text-sm text-slate-400">Unassigned</span>}</div>
            <div className="flex items-center justify-between"><span className="label mb-0">Due</span><span className="text-sm">{fmtDate(b.dueDate)}</span></div>
          </div>
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><History className="h-4 w-4" />History</h3>
            {b.history.length === 0 ? <p className="text-sm text-slate-500">No changes yet.</p> : (
              <ul className="space-y-3 text-sm">
                {[...b.history].reverse().map((h, i) => (
                  <li key={i}><b>{h.by?.name || 'Someone'}</b> changed <i>{h.field}</i>{h.field !== 'assignee' ? <> from <Badge value={h.from} /> to <Badge value={h.to} /></> : ' (reassigned)'}<p className="text-xs text-slate-500">{fmtDateTime(h.at)}</p></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      {editing && <Modal title="Edit bug" wide onClose={() => setEditing(false)}><BugForm bug={b} projects={projects} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(true); }} /></Modal>}
      {deleting && <ConfirmDialog title="Delete bug?" message="This bug and its comments will be permanently removed." onConfirm={remove} onCancel={() => setDeleting(false)} />}
    </div>
  );
}
