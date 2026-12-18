import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';

/** Admin-only area. Guests never get dashboard access – they only receive receipts. */
export function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}
