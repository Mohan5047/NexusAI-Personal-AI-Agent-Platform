import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { NexusProvider } from './context/NexusContext';
import { Activity } from './pages/Activity';
import { Agents } from './pages/Agents';
import { Assistant } from './pages/Assistant';
import { Dashboard } from './pages/Dashboard';
import { Memory } from './pages/Memory';
import { Research } from './pages/Research';
import { Settings } from './pages/Settings';
import { Tasks } from './pages/Tasks';

export function App() {
  return (
    <NexusProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="/research" element={<Research />} />
            <Route path="/memory" element={<Memory />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </NexusProvider>
  );
}

export default App;
