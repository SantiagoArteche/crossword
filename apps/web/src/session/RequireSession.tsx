import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { api, errorCode } from '../api/client';
import { meQuery } from '../api/queries';
import { Notice } from '../components/Notice';
import { useLocale } from '../i18n/locale';
import { browserTimezone } from './session';

export function RequireSession() {
  const { t } = useLocale();
  const client = useQueryClient();
  const location = useLocation();
  const { data: user, error, refetch } = useQuery(meQuery);

  // A player on the move keeps their streak on local time.
  useEffect(() => {
    const timezone = browserTimezone();
    if (!user || user.timezone === timezone) return;
    api
      .updateUser({ timezone })
      .then((updated) => client.setQueryData(meQuery.queryKey, updated))
      .catch(() => undefined); // It will be tried again on the next visit.
  }, [user, client]);

  if (error) {
    return <Notice message={t.errors[errorCode(error)]} onRetry={() => void refetch()} />;
  }
  if (user === undefined) return <Notice message={t.common.loading} />;
  if (user === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
