import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/PageLoader';
import { Button } from '../components/ui/Button';

export function ProtectedRoute({ roles = [] }) {
  const { user, loading, authError, refreshUser } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Checking session..." />;
  }

  if (authError) {
    return (
      <div role="alert" className="mx-auto mt-12 max-w-lg space-y-4 rounded-lg border border-[#E7EAF0] p-6 text-center">
        <p>{authError}</p>
        <Button type="button" onClick={refreshUser}>
          Retry
        </Button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  if (
    roles.includes('candidate') &&
    user.role === 'candidate' &&
    !user.isEmailVerified
  ) {
    return <Navigate to="/verify-email" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
