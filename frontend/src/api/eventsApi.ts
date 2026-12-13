import { apiClient } from './client';
import {
  AdminStats,
  ApiSuccessResponse,
  EventItem,
  EventQueryParams,
  PaginationMeta,
} from '../types/api';

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
}

export interface EventsListResponse {
  events: EventItem[];
  pagination: PaginationMeta;
}

function buildQueryParams(params: EventQueryParams): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== null) {
      query[key] = value as string | number | boolean;
    }
  }
  return query;
}

export const eventsApi = {
  async list(params: EventQueryParams = {}): Promise<EventsListResponse> {
    const { data } = await apiClient.get<ApiSuccessResponse<EventsListResponse>>('/events', {
      params: buildQueryParams(params),
    });
    return data.data;
  },

  async search(params: EventQueryParams = {}): Promise<EventsListResponse> {
    const { data } = await apiClient.get<ApiSuccessResponse<EventsListResponse>>('/events/search', {
      params: buildQueryParams(params),
    });
    return data.data;
  },

  async getById(id: string): Promise<{ event: EventItem }> {
    const { data } = await apiClient.get<ApiSuccessResponse<{ event: EventItem }>>(`/events/${id}`);
    return data.data;
  },

  async getStats(): Promise<{ stats: AdminStats }> {
    const { data } =
      await apiClient.get<ApiSuccessResponse<{ stats: AdminStats }>>('/events/stats');
    return data.data;
  },

  async create(payload: EventMutationPayload): Promise<{ event: EventItem }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ event: EventItem }>>(
      '/events',
      payload,
    );
    return data.data;
  },

  async update(id: string, payload: Partial<EventMutationPayload>): Promise<{ event: EventItem }> {
    const { data } = await apiClient.put<ApiSuccessResponse<{ event: EventItem }>>(
      `/events/${id}`,
      payload,
    );
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ event: EventItem }>>(
      `/events/${id}/add-seats`,
      { seats },
    );
    return data.data;
  },
};
