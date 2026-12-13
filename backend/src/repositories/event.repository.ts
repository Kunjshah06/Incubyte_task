import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../utils/errors';
import { CreateEventInput, EventQueryInput, UpdateEventInput } from '../validators/event.validator';

export interface EventListResult {
  events: Event[];
  total: number;
}

export interface AdminStatsResult {
  totalEvents: number;
  upcomingEvents: number;
  totalConfirmedBookings: number;
  totalSeats: number;
  availableSeats: number;
  bookedSeats: number;
}

export class EventRepository {
  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  }

  async findByCodeInsensitive(eventCode: string, excludeId?: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        eventCode: { equals: eventCode.trim(), mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async create(data: CreateEventInput): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: data.eventCode.trim(),
        name: data.name.trim(),
        description: data.description.trim(),
        venue: data.venue.trim(),
        category: data.category.trim(),
        dateTime: data.dateTime,
        ticketPrice: new Prisma.Decimal(data.ticketPrice.toFixed(2)),
        totalSeats: data.totalSeats,
        availableSeats: data.availableSeats ?? data.totalSeats,
      },
    });
  }

  async list(query: EventQueryInput, allowIncludePast: boolean): Promise<EventListResult> {
    const now = new Date();
    const andConditions: Prisma.EventWhereInput[] = [];

    if (!(allowIncludePast && query.includePast)) {
      andConditions.push({ dateTime: { gt: now } });
    }

    const freeText = query.q ?? query.search;
    if (freeText) {
      andConditions.push({
        OR: [
          { name: { contains: freeText, mode: 'insensitive' } },
          { venue: { contains: freeText, mode: 'insensitive' } },
          { eventCode: { contains: freeText, mode: 'insensitive' } },
          { category: { contains: freeText, mode: 'insensitive' } },
        ],
      });
    }

    if (query.name) {
      andConditions.push({ name: { contains: query.name, mode: 'insensitive' } });
    }

    if (query.venue) {
      andConditions.push({ venue: { contains: query.venue, mode: 'insensitive' } });
    }

    if (query.category) {
      andConditions.push({ category: { equals: query.category, mode: 'insensitive' } });
    }

    if (query.startDate) {
      andConditions.push({ dateTime: { gte: query.startDate } });
    }

    if (query.endDate) {
      andConditions.push({ dateTime: { lte: query.endDate } });
    }

    if (query.minPrice !== undefined) {
      andConditions.push({ ticketPrice: { gte: new Prisma.Decimal(query.minPrice.toFixed(2)) } });
    }

    if (query.maxPrice !== undefined) {
      andConditions.push({ ticketPrice: { lte: new Prisma.Decimal(query.maxPrice.toFixed(2)) } });
    }

    const where: Prisma.EventWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
  }

  async updateAtomic(id: string, input: UpdateEventInput): Promise<Event> {
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      if (input.eventCode !== undefined) {
        const duplicate = await tx.event.findFirst({
          where: {
            eventCode: { equals: input.eventCode.trim(), mode: 'insensitive' },
            id: { not: id },
          },
        });
        if (duplicate) {
          throw new ConflictError(
            'An event with this event code already exists',
            'DUPLICATE_EVENT_CODE',
          );
        }
      }

      let nextAvailableSeats: number | undefined;
      if (input.totalSeats !== undefined) {
        const aggregate = await tx.booking.aggregate({
          where: { eventId: id, status: 'CONFIRMED' },
          _sum: { tickets: true },
        });
        const committedSeats = aggregate._sum.tickets ?? 0;

        if (input.totalSeats < committedSeats) {
          throw new ConflictError(
            `Cannot reduce total seats below ${committedSeats} already confirmed tickets`,
            'CAPACITY_BELOW_BOOKINGS',
          );
        }
        nextAvailableSeats = input.totalSeats - committedSeats;
      }

      return tx.event.update({
        where: { id },
        data: {
          ...(input.eventCode !== undefined ? { eventCode: input.eventCode.trim() } : {}),
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description.trim() } : {}),
          ...(input.venue !== undefined ? { venue: input.venue.trim() } : {}),
          ...(input.category !== undefined ? { category: input.category.trim() } : {}),
          ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
          ...(input.ticketPrice !== undefined
            ? { ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)) }
            : {}),
          ...(input.totalSeats !== undefined ? { totalSeats: input.totalSeats } : {}),
          ...(nextAvailableSeats !== undefined ? { availableSeats: nextAvailableSeats } : {}),
        },
      });
    });
  }

  async addSeatsAtomic(id: string, seats: number): Promise<Event> {
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      return tx.event.update({
        where: { id },
        data: {
          totalSeats: { increment: seats },
          availableSeats: { increment: seats },
        },
      });
    });
  }

  async deleteSafely(id: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      const bookingCount = await tx.booking.count({
        where: { eventId: id },
      });

      if (bookingCount > 0) {
        throw new ConflictError(
          'Cannot delete an event that has existing booking records',
          'EVENT_HAS_BOOKINGS',
        );
      }

      await tx.event.delete({ where: { id } });
    });
  }

  async getStats(): Promise<AdminStatsResult> {
    const now = new Date();
    const [totalEvents, upcomingEvents, totalConfirmedBookings, seatTotals] = await Promise.all([
      prisma.event.count(),
      prisma.event.count({ where: { dateTime: { gt: now } } }),
      prisma.booking.count({ where: { status: 'CONFIRMED' } }),
      prisma.event.aggregate({
        _sum: {
          totalSeats: true,
          availableSeats: true,
        },
      }),
    ]);

    const totalSeats = seatTotals._sum.totalSeats ?? 0;
    const availableSeats = seatTotals._sum.availableSeats ?? 0;

    return {
      totalEvents,
      upcomingEvents,
      totalConfirmedBookings,
      totalSeats,
      availableSeats,
      bookedSeats: totalSeats - availableSeats,
    };
  }
}

export const eventRepository = new EventRepository();
