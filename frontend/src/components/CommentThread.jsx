import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Send, Trash2 } from 'lucide-react';
import { commentsApi, errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import useRealtime from '../hooks/useRealtime';
import { Avatar, Spinner } from './ui';
import { timeAgo } from '../utils/format';

const EVENTS = ['comment:created', 'comment:deleted'];

export default function CommentThread({ targetType, target }) {
  const { user, isAdmin } = useAuth();
  const [comments, setComments] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const load = useCallback(() => commentsApi.list(targetType, target).then((d) => setComments(d.data)).catch((e) => toast.error(errMsg(e))), [targetType, target]);
  useEffect(() => { load(); }, [load]);

  // New comments appear instantly for everyone viewing the same bug/task.
  useRealtime(EVENTS, (ev, p) => {
    if (String(p.target) !== String(target)) return;
    if (ev === 'comment:created') setComments((c) => (c && !c.some((x) => x._id === p._id) ? [...c, p] : c));
    else setComments((c) => c && c.filter((x) => x._id !== p._id));
  });
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [comments?.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const { comment } = await commentsApi.create({ targetType, target, text });
      setComments((c) => (c.some((x) => x._id === comment._id) ? c : [...c, comment]));
      setText('');
    } catch (err) { toast.error(errMsg(err)); } finally { setSending(false); }
  };
  const remove = async (id) => {
    try { await commentsApi.remove(id); setComments((c) => c.filter((x) => x._id !== id)); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div>
      <h3 className="mb-3 font-semibold">Comments {comments && <span className="text-slate-500">({comments.length})</span>}</h3>
      {!comments ? <Spinner className="h-5 w-5 text-brand-600" /> : (
        <ul className="space-y-3">
          {comments.length === 0 && <li className="text-sm text-slate-500">No comments yet. Start the discussion.</li>}
          {comments.map((c) => (
            <li key={c._id} className="group flex gap-3 animate-in">
              <Avatar name={c.author?.name} />
              <div className="min-w-0 flex-1 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span><b className="text-slate-700 dark:text-slate-200">{c.author?.name}</b> · {timeAgo(c.createdAt)}</span>
                  {(isAdmin || c.author?._id === user._id) && <button onClick={() => remove(c._id)} className="opacity-0 transition group-hover:opacity-100" aria-label="Delete comment"><Trash2 className="h-3.5 w-3.5" /></button>}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.text}</p>
              </div>
            </li>
          ))}
          <div ref={endRef} />
        </ul>
      )}
      <form onSubmit={send} className="mt-4 flex gap-2">
        <input className="input" placeholder="Write a comment…" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        <button className="btn-primary" disabled={sending || !text.trim()} aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
