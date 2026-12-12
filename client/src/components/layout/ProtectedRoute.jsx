import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageLoader, EmptyState } from '../ui/Feedback';

/** Requires a signed-in user; optionally restricts to specific roles. */
export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, bootstrapping, role } = useAuth();
  const location = useLocation();

  if (bootstrapping) return <PageLoader label="Restoring your session…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(role)) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="You don’t have access to this page"
        description="This area is restricted to administrators. Ask an admin if you need access."
      />
    );
  }
  return children || <Outlet />;
}

/** Redirects signed-in users away from login/register. */
export function GuestRoute({ children }) {
  const { isAuthenticated, bootstrapping } = useAuth();
  if (bootstrapping) return <PageLoader />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
}
