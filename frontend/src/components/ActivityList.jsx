import { Activity as Icon } from 'lucide-react';
import { timeAgo } from '../utils/format';

export default function ActivityList({ items }) {
  if (!items?.length) return <p className="py-6 text-center text-sm text-slate-500">No activity yet.</p>;
  return (
    <ul className="space-y-4">
      {items.map((a) => (
        <li key={a._id} className="flex gap-3 animate-in">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15"><Icon className="h-3.5 w-3.5" /></span>
          <div className="min-w-0">
            <p className="text-sm">{a.message}</p>
            <p className="text-xs text-slate-500">{timeAgo(a.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
