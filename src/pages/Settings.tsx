import { useEffect, useState } from 'react';
import {
  Bell,
  Database,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useNexus } from '../hooks/useNexus';
import { SERVICE_CONFIG } from '../services';
import type { ThemeMode } from '../types';
import { cn } from '../utils/cn';

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
          checked ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'
        )}
      >
        <span
          className={cn(
            'inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5.5' : 'translate-x-1'
          )}
        />
      </button>
    </div>
  );
}

export function Settings() {
  const {
    state,
    agents,
    backendStatus,
    backendInfo,
    retryBackendConnection,
    updateSettings,
    setTheme,
    resetAllMockData,
    pushToast,
  } = useNexus();
  const { profile, notifications, aiPreferences, theme } = state.settings;

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [role, setRole] = useState(profile.role);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setRole(profile.role);
    setTimezone(profile.timezone);
  }, [profile]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim() || 'Nexus User';
    const initials = trimmedName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    updateSettings((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        name: trimmedName,
        email: email.trim() || prev.profile.email,
        role: role.trim() || prev.profile.role,
        timezone,
        initials: initials || 'NU',
      },
    }));
    pushToast({
      title: 'Profile updated',
      description: 'Saved to local workspace preferences.',
      variant: 'success',
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Customize your profile, appearance, notification flags, and simulated AI assistant preferences.
        </p>
      </div>

      {/* Profile Settings */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <User className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Profile Settings
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Displayed across the sidebar and dashboard greeting
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Email Address (Mock)
              </label>
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Role / Title
              </label>
              <input
                id="profile-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-tz"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Timezone
              </label>
              <select
                id="profile-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              >
                <option value="Asia/Kolkata (IST)">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York (EST)">America/New_York (EST)</option>
                <option value="America/Los_Angeles (PST)">America/Los_Angeles (PST)</option>
                <option value="Europe/London (GMT)">Europe/London (GMT)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" size="md">
              <Save className="h-4 w-4" />
              Save Profile
            </Button>
          </div>
        </form>
      </section>

      {/* Appearance Settings */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Choose your preferred interface theme
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                mode: 'light' as ThemeMode,
                title: 'Light Mode',
                desc: 'Crisp white cards with light slate surfaces',
                icon: Sun,
              },
              {
                mode: 'dark' as ThemeMode,
                title: 'Dark Mode',
                desc: 'Deep slate palette tuned for low-light focus',
                icon: Moon,
              },
            ]
          ).map(({ mode, title, desc, icon: Icon }) => {
            const active = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={cn(
                  'flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-all cursor-pointer',
                  active
                    ? 'border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/20 dark:bg-indigo-500/10'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                )}
              >
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* AI Preferences */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              AI Preferences
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Defaults for simulated conversations and future backend agents
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-b border-slate-100 pb-5 sm:grid-cols-2 dark:border-slate-800">
          <div>
            <label
              htmlFor="default-agent"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default Agent
            </label>
            <select
              id="default-agent"
              value={aiPreferences.defaultAgentId}
              onChange={(e) =>
                updateSettings((prev) => ({
                  ...prev,
                  aiPreferences: { ...prev.aiPreferences, defaultAgentId: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name} (Demo)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="response-style"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Response Style
            </label>
            <select
              id="response-style"
              value={aiPreferences.responseStyle}
              onChange={(e) =>
                updateSettings((prev) => ({
                  ...prev,
                  aiPreferences: {
                    ...prev.aiPreferences,
                    responseStyle: e.target.value as 'concise' | 'balanced' | 'detailed',
                  },
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              <option value="concise">Concise</option>
              <option value="balanced">Balanced</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-slate-100 pt-2 dark:divide-slate-800">
          <ToggleSwitch
            label="Include Memory Context"
            description="Reference saved memory records when simulating assistant responses."
            checked={aiPreferences.includeMemoryContext}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                aiPreferences: { ...prev.aiPreferences, includeMemoryContext: val },
              }))
            }
          />
          <ToggleSwitch
            label="Show Message Timestamps"
            description="Display send times underneath user and AI chat bubbles."
            checked={aiPreferences.showTimestamps}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                aiPreferences: { ...prev.aiPreferences, showTimestamps: val },
              }))
            }
          />
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <Bell className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifications
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Frontend preference toggles ready for future push/email delivery
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <ToggleSwitch
            label="Task Reminders"
            description="Remind me about upcoming and overdue tasks."
            checked={notifications.taskReminders}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                notifications: { ...prev.notifications, taskReminders: val },
              }))
            }
          />
          <ToggleSwitch
            label="Daily Briefing"
            description="Receive a morning summary of priorities and plans."
            checked={notifications.dailyBriefing}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                notifications: { ...prev.notifications, dailyBriefing: val },
              }))
            }
          />
          <ToggleSwitch
            label="Research Report Ready"
            description="Notify when simulated or live research briefs finish."
            checked={notifications.researchComplete}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                notifications: { ...prev.notifications, researchComplete: val },
              }))
            }
          />
          <ToggleSwitch
            label="Product Updates"
            description="Occasional updates about new NexusAI phases."
            checked={notifications.productUpdates}
            onChange={(val) =>
              updateSettings((prev) => ({
                ...prev,
                notifications: { ...prev.notifications, productUpdates: val },
              }))
            }
          />
        </div>
      </section>

      {/* Backend Connection Status */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Database className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Data Source & Backend API
                </h3>
                <Badge
                  variant={
                    backendStatus === 'connected'
                      ? 'success'
                      : backendStatus === 'offline'
                        ? 'danger'
                        : backendStatus === 'connecting'
                          ? 'warning'
                          : 'indigo'
                  }
                >
                  {backendStatus === 'connected'
                    ? 'Connected (FastAPI)'
                    : backendStatus === 'offline'
                      ? 'Offline (Local Fallback)'
                      : backendStatus === 'connecting'
                        ? 'Connecting…'
                        : 'Local Mock Mode'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Endpoint:{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                  {SERVICE_CONFIG.apiBaseUrl}
                </code>
                {backendInfo && (
                  <span className="ml-2">
                    • v{backendInfo.version} • DB: {backendInfo.database} • LLM:{' '}
                    {backendInfo.llmMode}
                  </span>
                )}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void retryBackendConnection()}
            disabled={backendStatus === 'connecting'}
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', backendStatus === 'connecting' && 'animate-spin')}
            />
            {backendStatus === 'connected' ? 'Sync Now' : 'Test Connection'}
          </Button>
        </div>
      </section>

      {/* Danger Zone / Reset Mock Data */}
      <section className="rounded-2xl border border-rose-200/80 bg-white p-6 shadow-xs dark:border-rose-500/30 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
              Reset Local Mock Data
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Clears all local changes to tasks, conversations, memories, reports, activity history, and settings, restoring the initial demo dataset.
            </p>
          </div>
          <Button
            variant="danger"
            size="md"
            onClick={() => setConfirmResetOpen(true)}
          >
            <RotateCcw className="h-4 w-4" />
            Clear Mock Data
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={resetAllMockData}
        title="Reset all mock data?"
        description="This will erase every local edit, created task, conversation, research brief, and memory you added, and restore the default Phase 1 demo dataset."
        confirmLabel="Reset data"
      />
    </div>
  );
}
