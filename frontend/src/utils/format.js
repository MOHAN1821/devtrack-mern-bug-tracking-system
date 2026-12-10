export const PRIORITIES = ['low', 'medium', 'high', 'critical'];
export const BUG_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
export const TASK_STATUSES = ['todo', 'in_progress', 'done'];
export const PROJECT_STATUSES = ['active', 'on_hold', 'completed'];

export const label = (s) => (s ? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '');

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const units = [['min', 60], ['hr', 3600], ['day', 86400]];
  let out = 'just now';
  units.forEach(([n, sec]) => { if (s >= sec) { const v = Math.floor(s / sec); out = `${v} ${n}${v > 1 ? 's' : ''} ago`; } });
  return out;
}

export const isOverdue = (d, done) => d && !done && new Date(d) < new Date(new Date().toDateString());

export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
