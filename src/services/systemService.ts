import { apiRequest } from './api';

export interface SystemStatusResponse {
  status: string;
  version: string;
  environment: string;
  services: {
    backend: string;
    database: string;
    database_engine: string;
    redis: string;
    worker: string;
    ai_provider: string;
    ai_model: string | null;
    search_provider: string;
    google_calendar: string;
    sentry: string;
  };
}

export interface IntegrationItem {
  id: string;
  name: string;
  description: string;
  scopes: string[];
  catalog_status: 'available' | 'planned';
  credentials_configured: boolean;
  connection_status: string;
  account_label: string | null;
}

export interface BackgroundJobItem {
  id: string;
  job_type: string;
  title: string;
  status: string;
  progress: number;
  result: Record<string, unknown> | null;
  error_details: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export const systemService = {
  getStatus(): Promise<SystemStatusResponse> {
    return apiRequest<SystemStatusResponse>('/system/status', { skipAuth: true });
  },

  listIntegrations(): Promise<IntegrationItem[]> {
    return apiRequest<IntegrationItem[]>('/integrations');
  },

  listJobs(limit = 30): Promise<BackgroundJobItem[]> {
    return apiRequest<BackgroundJobItem[]>(`/jobs?limit=${limit}`);
  },

  queueResearchJob(topic: string): Promise<BackgroundJobItem> {
    return apiRequest<BackgroundJobItem>('/jobs/research', {
      method: 'POST',
      body: { topic },
    });
  },

  cancelJob(jobId: string): Promise<BackgroundJobItem> {
    return apiRequest<BackgroundJobItem>(`/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    });
  },

  cancelExecution(executionId: string): Promise<void> {
    return apiRequest<void>(`/agent/executions/${encodeURIComponent(executionId)}/cancel`, {
      method: 'POST',
    });
  },
};
