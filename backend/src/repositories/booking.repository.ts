import { Booking, BookingStatus, Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';

export type BookingWithEvent = Booking & { event: Event };

interface LockedEventRow {
  id: string;
  dateTime: Date;
  ticketPrice: Prisma.Decimal;
  totalSeats: number;
  availableSeats: number;
}

interface LockedBookingRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
}

export class BookingRepository {
  async bookTicketsTransactional(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      // Acquire row-level exclusive lock on the event row so concurrent bookings serialize cleanly
      const lockedEvents = await tx.$queryRaw<LockedEventRow[]>`
        SELECT
          id,
          date_time AS "dateTime",
          ticket_price AS "ticketPrice",
          total_seats AS "totalSeats",
          available_seats AS "availableSeats"
        FROM events
        WHERE id = ${eventId}::uuid
        FOR UPDATE
      `;

      if (lockedEvents.length === 0) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      const event = lockedEvents[0];

      if (new Date(event.dateTime) <= new Date()) {
        throw new ConflictError(
          'Cannot book tickets for an event that has already started or passed',
          'PAST_EVENT',
        );
      }

      if (event.availableSeats < tickets) {
        throw new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS');
      }

      const affectedRows = await tx.$executeRaw`
        UPDATE events
        SET available_seats = available_seats - ${tickets},
            updated_at = NOW()
        WHERE id = ${eventId}::uuid
          AND available_seats >= ${tickets}
      `;

      if (affectedRows !== 1) {
        throw new ConflictError('Not enough seats available', 'INSUFFICIENT_SEATS');
      }

      const unitPrice = new Prisma.Decimal(event.ticketPrice.toString());
      const totalPrice = unitPrice.mul(tickets);

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED,
          bookedAt: new Date(),
        },
        include: {
          event: true,
        },
      });
    });
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelBookingTransactional(
    bookingId: string,
    userId: string,
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      // Lock booking row first to serialize concurrent cancellations of the same booking
      const lockedBookings = await tx.$queryRaw<LockedBookingRow[]>`
        SELECT
          id,
          user_id AS "userId",
          event_id AS "eventId",
          tickets,
          status
        FROM bookings
        WHERE id = ${bookingId}::uuid
        FOR UPDATE
      `;

      if (lockedBookings.length === 0) {
        throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      }

      const booking = lockedBookings[0];

      if (booking.userId !== userId) {
        throw new ForbiddenError(
          'You are not authorized to cancel this booking',
          'FORBIDDEN',
        );
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new ConflictError(
          'This booking has already been cancelled',
          'BOOKING_ALREADY_CANCELLED',
        );
      }

      const lockedEvents = await tx.$queryRaw<LockedEventRow[]>`
        SELECT
          id,
          date_time AS "dateTime",
          ticket_price AS "ticketPrice",
          total_seats AS "totalSeats",
          available_seats AS "availableSeats"
        FROM events
        WHERE id = ${booking.eventId}::uuid
        FOR UPDATE
      `;

      if (lockedEvents.length === 0) {
        throw new NotFoundError('Associated event not found', 'EVENT_NOT_FOUND');
      }

      const event = lockedEvents[0];

      if (new Date(event.dateTime) <= new Date()) {
        throw new ConflictError(
          'Cannot cancel a booking after the event has started',
          'EVENT_ALREADY_STARTED',
        );
      }

      if (event.availableSeats + booking.tickets > event.totalSeats) {
        throw new ConflictError(
          'Restoring seats would exceed total event capacity',
          'CAPACITY_EXCEEDED',
        );
      }

      const updatedRows = await tx.$executeRaw`
        UPDATE events
        SET available_seats = available_seats + ${booking.tickets},
            updated_at = NOW()
        WHERE id = ${booking.eventId}::uuid
          AND available_seats + ${booking.tickets} <= total_seats
      `;

      if (updatedRows !== 1) {
        throw new ConflictError(
          'Unable to restore seats within event capacity constraints',
          'CAPACITY_EXCEEDED',
        );
      }

      return tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
        },
        include: {
          event: true,
        },
      });
    });
  }
}

export const bookingRepository = new BookingRepository();
