import { apiRequest } from './api';

export interface BackendUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  profile_image: string | null;
  preferences: {
    theme?: 'light' | 'dark';
    role?: string;
    timezone?: string;
    notifications?: {
      taskReminders: boolean;
      dailyBriefing: boolean;
      researchComplete: boolean;
      productUpdates: boolean;
    };
    aiPreferences?: {
      defaultAgentId: string;
      responseStyle: 'concise' | 'balanced' | 'detailed';
      includeMemoryContext: boolean;
      showTimestamps: boolean;
    };
  };
  created_at: string;
  updated_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: BackendUser;
}

export interface RegisterPayload {
  username: string;
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UserUpdatePayload {
  username?: string;
  full_name?: string;
  profile_image?: string | null;
  preferences?: Record<string, unknown>;
}

export const authService = {
  register(payload: RegisterPayload): Promise<AuthTokenResponse> {
    return apiRequest<AuthTokenResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  login(payload: LoginPayload): Promise<AuthTokenResponse> {
    return apiRequest<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  logout(): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/logout', { method: 'POST' });
  },

  getMe(): Promise<BackendUser> {
    return apiRequest<BackendUser>('/users/me');
  },

  updateProfile(payload: UserUpdatePayload): Promise<BackendUser> {
    return apiRequest<BackendUser>('/users/me', {
      method: 'PUT',
      body: payload,
    });
  },
};
