import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/store/auth';

export default function RequireAuth({ children, role }) {
  const user = useAuth((s) => s.user);
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (role && user.role !== role) return <Navigate to="/play" replace />;
  return children;
}
