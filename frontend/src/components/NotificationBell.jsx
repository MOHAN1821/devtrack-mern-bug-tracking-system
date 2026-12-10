import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { timeAgo } from '../utils/format';

export default function NotificationBell() {
  const { notifications, unread, markRead, markAllRead, connected } = useSocket();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (n) => {
    markRead(n._id);
    setOpen(false);
    if (n.entityType === 'bug') navigate(`/bugs/${n.entityId}`);
    else if (n.entityType === 'task') navigate('/tasks');
    else if (n.project) navigate(`/projects/${n.project}`);
  };

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative" onClick={() => setOpen((o) => !o)} aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 z-40 mt-2 w-80 max-w-[90vw] animate-in overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <span className="text-sm font-semibold">Notifications</span>
              <span className={`ml-2 inline-block h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-slate-400'}`} title={connected ? 'Live' : 'Offline'} />
            </div>
            {unread > 0 && <button className="text-xs font-medium text-brand-600" onClick={markAllRead}>Mark all read</button>}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up.</p>}
            {notifications.map((n) => (
              <button key={n._id} onClick={() => go(n)} className={`block w-full border-b border-slate-100 px-4 py-3 text-left text-sm last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 ${n.read ? 'opacity-60' : ''}`}>
                <p>{n.message}</p>
                <p className="mt-0.5 text-xs text-slate-500">{timeAgo(n.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
