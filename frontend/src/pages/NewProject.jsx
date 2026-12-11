import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/ui';
import { ProjectForm } from '../components/forms';

export default function NewProject() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Create project" subtitle="Set up a project and choose who works on it.">
        <Link to="/projects" className="btn-ghost"><ArrowLeft className="h-4 w-4" />Back to projects</Link>
      </PageHeader>
      <div className="card p-6">
        {isAdmin ? (
          <ProjectForm project={null} onCancel={() => navigate('/projects')}
            onSaved={(res) => navigate(res?.project?._id ? `/projects/${res.project._id}` : '/projects')} />
        ) : (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <ShieldAlert className="h-10 w-10 text-amber-500" />
            <p className="text-lg font-semibold">Only admins can create projects</p>
            <p className="max-w-md text-sm text-slate-500">Your account is a developer. Ask an admin to promote your account.</p>
          </div>
        )}
      </div>
    </div>
  );
}
