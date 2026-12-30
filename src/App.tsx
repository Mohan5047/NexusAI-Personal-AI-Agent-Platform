import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { NexusProvider } from './context/NexusContext';

// Route-level code splitting for faster initial page load
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Assistant = lazy(() => import('./pages/Assistant').then((m) => ({ default: m.Assistant })));
const Tasks = lazy(() => import('./pages/Tasks').then((m) => ({ default: m.Tasks })));
const Agents = lazy(() => import('./pages/Agents').then((m) => ({ default: m.Agents })));
const Research = lazy(() => import('./pages/Research').then((m) => ({ default: m.Research })));
const Memory = lazy(() => import('./pages/Memory').then((m) => ({ default: m.Memory })));
const Activity = lazy(() => import('./pages/Activity').then((m) => ({ default: m.Activity })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })));

function RouteFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center text-slate-500 dark:text-slate-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
      <span className="text-xs font-medium">Loading view…</span>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <NexusProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public authentication routes */}
              <Route element={<PublicOnlyRoute />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
              </Route>

              {/* Protected dashboard routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/assistant" element={<Assistant />} />
                  <Route path="/tasks" element={<Tasks />} />
                  <Route path="/agents" element={<Agents />} />
                  <Route path="/research" element={<Research />} />
                  <Route path="/memory" element={<Memory />} />
                  <Route path="/activity" element={<Activity />} />
                  <Route path="/settings" element={<Settings />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </NexusProvider>
    </AuthProvider>
  );
}

export default App;
