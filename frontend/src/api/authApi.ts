import { apiClient } from './client';
import { ApiSuccessResponse, User } from '../types/api';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<{ user: User }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ user: User }>>(
      '/auth/register',
      payload,
    );
    return data.data;
  },

  async login(payload: LoginPayload): Promise<{ token: string; user: User }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ token: string; user: User }>>(
      '/auth/login',
      payload,
    );
    return data.data;
  },

  async me(): Promise<{ user: User }> {
    const { data } = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
    return data.data;
  },
};
