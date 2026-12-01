import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { canOpenProgramme } from '../utils/programmeAccess';
import type { ProgrammeModule } from '../services/authApi';

// Wraps a programme's pages: someone without a role in that programme is sent back to the
// welcome page, which shows only the programmes they can open. Sits inside RequireAuth.
function RequireProgramme({ module }: { module: ProgrammeModule }) {
  const { state } = useAuth();
  const user = state.status === 'signedIn' ? state.user : null;
  if (!canOpenProgramme(user, module)) return <Navigate to="/" replace />;
  return <Outlet />;
}

export default RequireProgramme;
