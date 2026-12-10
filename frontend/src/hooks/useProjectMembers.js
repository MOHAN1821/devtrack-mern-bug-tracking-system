import { useEffect, useState } from 'react';
import { projectsApi } from '../services/api';

// Loads the member list of the chosen project (used for assignee dropdowns).
export default function useProjectMembers(projectId) {
  const [members, setMembers] = useState([]);
  useEffect(() => {
    if (!projectId) { setMembers([]); return; }
    let live = true;
    projectsApi.get(projectId).then((d) => live && setMembers(d.project.members)).catch(() => live && setMembers([]));
    return () => { live = false; };
  }, [projectId]);
  return members;
}
