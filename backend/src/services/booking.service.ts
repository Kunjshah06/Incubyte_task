import { BookingStatus } from '@prisma/client';
import {
  bookingRepository,
  BookingRepository,
  BookingWithEvent,
} from '../repositories/booking.repository';
import { EventDto, toEventDto } from './event.service';

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: EventDto;
}

export function toBookingDto(booking: BookingWithEvent): BookingDto {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice.toFixed(2)),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    event: toEventDto(booking.event),
  };
}

export class BookingService {
  constructor(private readonly bookings: BookingRepository = bookingRepository) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<{ booking: BookingDto }> {
    const booking = await this.bookings.bookTicketsTransactional(userId, eventId, tickets);
    return { booking: toBookingDto(booking) };
  }

  async getMyBookings(userId: string): Promise<{ bookings: BookingDto[] }> {
    const rows = await this.bookings.findByUserId(userId);
    return { bookings: rows.map(toBookingDto) };
  }

  async cancelBooking(bookingId: string, userId: string): Promise<{ booking: BookingDto }> {
    const updated = await this.bookings.cancelBookingTransactional(bookingId, userId);
    return { booking: toBookingDto(updated) };
  }
}

export const bookingService = new BookingService();
