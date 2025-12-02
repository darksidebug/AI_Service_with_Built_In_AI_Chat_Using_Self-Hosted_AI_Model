import { Navigate, Outlet, useLocation } from 'react-router-dom';

const RouteGuard = ({ isAuthenticated = false, redirectPath = '/sign-in' }) => {
  const { pathname } = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  if (isAuthenticated && ['/sign-in', '/sign-up'].includes(pathname)) {
    return <Navigate to='/chats' replace />;
  }

  return <Outlet />;
}

export default RouteGuard
