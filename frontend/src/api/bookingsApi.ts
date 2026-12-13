import { apiClient } from './client';
import { ApiSuccessResponse, BookingItem } from '../types/api';

export const bookingsApi = {
  async book(eventId: string, tickets: number): Promise<{ booking: BookingItem }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ booking: BookingItem }>>(
      `/events/${eventId}/book`,
      { tickets },
    );
    return data.data;
  },

  async myBookings(): Promise<{ bookings: BookingItem[] }> {
    const { data } =
      await apiClient.get<ApiSuccessResponse<{ bookings: BookingItem[] }>>('/bookings/me');
    return data.data;
  },

  async cancel(bookingId: string): Promise<{ booking: BookingItem }> {
    const { data } = await apiClient.post<ApiSuccessResponse<{ booking: BookingItem }>>(
      `/bookings/${bookingId}/cancel`,
    );
    return data.data;
  },
};
