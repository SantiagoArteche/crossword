import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { createQueryClient } from './api/queries';
import { Layout } from './components/Layout';
import { LocaleProvider } from './i18n/LocaleProvider';
import { AuthPage } from './pages/auth/AuthPage';
import { GamePage } from './pages/game/GamePage';
import { HomePage } from './pages/home/HomePage';
import { StatsPage } from './pages/stats/StatsPage';
import { RequireSession } from './session/RequireSession';

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route element={<RequireSession />}>
              <Route element={<Layout />}>
                <Route index element={<HomePage />} />
                <Route path="/games/:id" element={<GamePage />} />
                <Route path="/progress" element={<StatsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LocaleProvider>
    </QueryClientProvider>
  );
}
