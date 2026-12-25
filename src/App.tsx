import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { NexusProvider } from './context/NexusContext';
import { Activity } from './pages/Activity';
import { Agents } from './pages/Agents';
import { Assistant } from './pages/Assistant';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Memory } from './pages/Memory';
import { Register } from './pages/Register';
import { Research } from './pages/Research';
import { Settings } from './pages/Settings';
import { Tasks } from './pages/Tasks';

export function App() {
  return (
    <AuthProvider>
      <NexusProvider>
        <BrowserRouter>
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
        </BrowserRouter>
      </NexusProvider>
    </AuthProvider>
  );
}

export default App;
