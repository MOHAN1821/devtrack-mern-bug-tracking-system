import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { AlertCircle, Bug, CheckCircle2, ClipboardList, FolderKanban, Loader, UserCheck } from 'lucide-react';
import { dashboardApi } from '../services/api';
import useFetch from '../hooks/useFetch';
import useRealtime from '../hooks/useRealtime';
import { ErrorState, PageHeader, PageLoader } from '../components/ui';
import ActivityList from '../components/ActivityList';
import { useAuth } from '../context/AuthContext';
import { label } from '../utils/format';

const EVENTS = ['bug:created', 'bug:updated', 'bug:deleted', 'task:created', 'task:updated', 'task:deleted', 'project:updated', 'project:deleted', 'activity:new'];
const PRIORITY_COLORS = { low: '#94a3b8', medium: '#3b82f6', high: '#f97316', critical: '#ef4444' };
const STATUS_COLORS = { open: '#f43f5e', in_progress: '#f59e0b', resolved: '#10b981', closed: '#64748b' };

const Stat = ({ icon: Icon, text, value, tone }) => (
  <div className="card flex items-center gap-4 p-5 animate-in">
    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
    <div><p className="text-2xl font-bold leading-none">{value}</p><p className="mt-1 text-xs text-slate-500">{text}</p></div>
  </div>
);

const ChartCard = ({ title, children }) => (
  <div className="card p-5"><h3 className="mb-4 font-semibold">{title}</h3><div className="h-64">{children}</div></div>
);
const NoData = () => <div className="flex h-full items-center justify-center text-sm text-slate-500">No data yet</div>;

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => dashboardApi.get(), []);
  // Any relevant live event refreshes the numbers without a page reload.
  useRealtime(EVENTS, () => reload(true));

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { stats } = data;
  const priority = ['low', 'medium', 'high', 'critical'].map((k) => ({ name: label(k), key: k, value: data.bugsByPriority[k] || 0 }));
  const status = Object.keys(STATUS_COLORS).map((k) => ({ name: label(k), key: k, value: data.bugsByStatus[k] || 0 })).filter((d) => d.value);
  const progress = data.projectProgress.map((p) => ({ name: p.name.length > 14 ? `${p.name.slice(0, 13)}…` : p.name, progress: p.progress }));

  return (
    <div>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]} 👋`} subtitle="Here's what's happening across your projects." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={FolderKanban} text="Total projects" value={stats.totalProjects} tone="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20" />
        <Stat icon={Bug} text="Total bugs" value={stats.totalBugs} tone="bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200" />
        <Stat icon={AlertCircle} text="Open bugs" value={stats.openBugs} tone="bg-rose-100 text-rose-600 dark:bg-rose-500/20" />
        <Stat icon={CheckCircle2} text="Resolved bugs" value={stats.resolvedBugs} tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20" />
        <Stat icon={Loader} text="Tasks in progress" value={stats.inProgressTasks} tone="bg-amber-100 text-amber-600 dark:bg-amber-500/20" />
        <Stat icon={ClipboardList} text="Tasks assigned to me" value={stats.assignedTasks} tone="bg-sky-100 text-sky-600 dark:bg-sky-500/20" />
        <Stat icon={UserCheck} text="Bugs assigned to me" value={stats.assignedBugs} tone="bg-purple-100 text-purple-600 dark:bg-purple-500/20" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <ChartCard title="Bugs by priority">
          {stats.totalBugs ? (
            <ResponsiveContainer><BarChart data={priority}><CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="value" name="Bugs" radius={[6, 6, 0, 0]}>{priority.map((d) => <Cell key={d.key} fill={PRIORITY_COLORS[d.key]} />)}</Bar></BarChart></ResponsiveContainer>
          ) : <NoData />}
        </ChartCard>
        <ChartCard title="Bugs by status">
          {status.length ? (
            <ResponsiveContainer><PieChart><Pie data={status} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>{status.map((d) => <Cell key={d.key} fill={STATUS_COLORS[d.key]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer>
          ) : <NoData />}
        </ChartCard>
        <ChartCard title="Project progress (%)">
          {progress.length ? (
            <ResponsiveContainer><BarChart data={progress} layout="vertical"><CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} /><XAxis type="number" domain={[0, 100]} fontSize={12} /><YAxis type="category" dataKey="name" width={90} fontSize={12} /><Tooltip /><Bar dataKey="progress" name="Progress %" fill="#6366f1" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
          ) : <NoData />}
        </ChartCard>
      </div>

      <div className="card mt-6 p-5">
        <h3 className="mb-4 font-semibold">Recent activity</h3>
        <ActivityList items={data.recentActivities} />
      </div>
    </div>
  );
}
