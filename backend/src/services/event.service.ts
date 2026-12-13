import { Event, Prisma } from '@prisma/client';
import { AdminStatsResult, eventRepository, EventRepository } from '../repositories/event.repository';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  CreateEventInput,
  EventQueryInput,
  UpdateEventInput,
} from '../validators/event.validator';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: Number(event.ticketPrice.toFixed(2)),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export class EventService {
  constructor(private readonly events: EventRepository = eventRepository) {}

  async createEvent(input: CreateEventInput): Promise<{ event: EventDto }> {
    const existing = await this.events.findByCodeInsensitive(input.eventCode);
    if (existing) {
      throw new ConflictError(
        'An event with this event code already exists',
        'DUPLICATE_EVENT_CODE',
      );
    }

    try {
      const created = await this.events.create(input);
      return { event: toEventDto(created) };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError(
          'An event with this event code already exists',
          'DUPLICATE_EVENT_CODE',
        );
      }
      throw err;
    }
  }

  async listEvents(
    query: EventQueryInput,
    isAdmin: boolean,
  ): Promise<{ events: EventDto[]; pagination: PaginationMeta }> {
    const { events, total } = await this.events.list(query, isAdmin);
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      events: events.map(toEventDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
        hasNext: query.page < totalPages,
        hasPrev: query.page > 1,
      },
    };
  }

  async getEventById(id: string): Promise<{ event: EventDto }> {
    const event = await this.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return { event: toEventDto(event) };
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<{ event: EventDto }> {
    const updated = await this.events.updateAtomic(id, input);
    return { event: toEventDto(updated) };
  }

  async addSeats(id: string, seats: number): Promise<{ event: EventDto }> {
    const updated = await this.events.addSeatsAtomic(id, seats);
    return { event: toEventDto(updated) };
  }

  async deleteEvent(id: string): Promise<void> {
    await this.events.deleteSafely(id);
  }

  async getAdminStats(): Promise<AdminStatsResult> {
    return this.events.getStats();
  }
}

export const eventService = new EventService();
