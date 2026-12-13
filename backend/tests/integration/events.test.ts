import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser } from '../helpers/auth';

const app = createApp();

function futureDate(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Event Management APIs (TDD)', () => {
  describe('POST /api/events', () => {
    it('allows ADMIN to create an event', async () => {
      const { token } = await createTestUser({ role: 'ADMIN', email: 'admin@events.test' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'CONF-2026',
          name: 'TypeScript Global Summit',
          description: 'Annual conference for TS engineers.',
          venue: 'Grand Hall, Bengaluru',
          category: 'conference',
          dateTime: futureDate(10),
          ticketPrice: 99.5,
          totalSeats: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'CONF-2026',
        name: 'TypeScript Global Summit',
        venue: 'Grand Hall, Bengaluru',
        category: 'conference',
        ticketPrice: 99.5,
        totalSeats: 200,
        availableSeats: 200,
      });
    });

    it('rejects event creation by a regular USER with 403', async () => {
      const { token } = await createTestUser({ role: 'USER', email: 'user@events.test' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'USER-TRY',
          name: 'Unauthorized Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 50,
          totalSeats: 100,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('rejects duplicate event code (case-insensitive) with 409', async () => {
      const { token } = await createTestUser({ role: 'ADMIN', email: 'admin@events.test' });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'ROCK-01',
          name: 'Rock Night',
          venue: 'Stadium',
          category: 'concert',
          dateTime: futureDate(7),
          ticketPrice: 75,
          totalSeats: 500,
        });

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'rock-01',
          name: 'Another Rock Night',
          venue: 'Club',
          category: 'concert',
          dateTime: futureDate(8),
          ticketPrice: 40,
          totalSeats: 100,
        });

      expect(dup.status).toBe(409);
      expect(dup.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    });

    it('rejects invalid event data with 400', async () => {
      const { token } = await createTestUser({ role: 'ADMIN', email: 'admin@events.test' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: '',
          name: 'A',
          venue: '',
          category: '',
          dateTime: 'not-a-date',
          ticketPrice: -10,
          totalSeats: 0,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events & GET /api/events/search', () => {
    async function seedSampleEvents() {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'CON-1',
            name: 'Indie Music Festival',
            description: 'Live indie bands',
            venue: 'Sunset Amphitheatre',
            category: 'concert',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 45.0,
            totalSeats: 150,
            availableSeats: 150,
          },
          {
            eventCode: 'TEC-1',
            name: 'Cloud Architecture Conf',
            description: 'Distributed systems track',
            venue: 'Metro Convention Center',
            category: 'conference',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 199.0,
            totalSeats: 300,
            availableSeats: 300,
          },
          {
            eventCode: 'SPT-1',
            name: 'City Marathon Finals',
            description: 'Championship race',
            venue: 'National Stadium',
            category: 'sports',
            dateTime: new Date(futureDate(25)),
            ticketPrice: 25.0,
            totalSeats: 1000,
            availableSeats: 1000,
          },
          {
            eventCode: 'PAST-1',
            name: 'Past Symphony Night',
            description: 'Already finished',
            venue: 'Old Opera House',
            category: 'concert',
            dateTime: new Date(pastDate(3)),
            ticketPrice: 60.0,
            totalSeats: 100,
            availableSeats: 20,
          },
        ],
      });
    }

    it('returns upcoming events by default and excludes past events', async () => {
      await seedSampleEvents();

      const res = await request(app).get('/api/events');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.events).toHaveLength(3);
      const codes = res.body.data.events.map((e: { eventCode: string }) => e.eventCode);
      expect(codes).not.toContain('PAST-1');
    });

    it('supports pagination on GET /api/events', async () => {
      await seedSampleEvents();

      const page1 = await request(app).get(
        '/api/events?page=1&limit=2&sortBy=dateTime&sortOrder=asc',
      );
      expect(page1.status).toBe(200);
      expect(page1.body.data.events).toHaveLength(2);
      expect(page1.body.data.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
        hasNext: true,
        hasPrev: false,
      });

      const page2 = await request(app).get(
        '/api/events?page=2&limit=2&sortBy=dateTime&sortOrder=asc',
      );
      expect(page2.status).toBe(200);
      expect(page2.body.data.events).toHaveLength(1);
    });

    it('searches events by name, venue, category, date range, and price range', async () => {
      await seedSampleEvents();

      const byName = await request(app).get('/api/events/search?name=Indie');
      expect(byName.status).toBe(200);
      expect(byName.body.data.events).toHaveLength(1);
      expect(byName.body.data.events[0].eventCode).toBe('CON-1');

      const byVenue = await request(app).get('/api/events/search?venue=Convention');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.data.events).toHaveLength(1);
      expect(byVenue.body.data.events[0].eventCode).toBe('TEC-1');

      const byCategory = await request(app).get('/api/events/search?category=sports');
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.data.events).toHaveLength(1);
      expect(byCategory.body.data.events[0].eventCode).toBe('SPT-1');

      const byPriceRange = await request(app).get('/api/events/search?minPrice=30&maxPrice=100');
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.data.events).toHaveLength(1);
      expect(byPriceRange.body.data.events[0].eventCode).toBe('CON-1');

      const byDateRange = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(futureDate(10))}&endDate=${encodeURIComponent(futureDate(20))}`,
      );
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.data.events).toHaveLength(1);
      expect(byDateRange.body.data.events[0].eventCode).toBe('TEC-1');
    });

    it('rejects invalid query parameters with 400', async () => {
      const res = await request(app).get('/api/events/search?minPrice=200&maxPrice=50');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/events/:id, POST /api/events/:id/add-seats, DELETE /api/events/:id', () => {
    it('allows ADMIN to update event details and rejects reducing seats below confirmed bookings', async () => {
      const { user, token: adminToken } = await createTestUser({
        role: 'ADMIN',
        email: 'admin@update.test',
      });

      const event = await prisma.event.create({
        data: {
          eventCode: 'UPD-1',
          name: 'Original Name',
          description: 'Desc',
          venue: 'Venue A',
          category: 'theatre',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 50,
          totalSeats: 100,
          availableSeats: 60,
        },
      });

      // 40 confirmed seats booked
      await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 40,
          totalPrice: 2000,
          status: 'CONFIRMED',
        },
      });

      const invalidReduce = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 30 });

      expect(invalidReduce.status).toBe(409);
      expect(invalidReduce.body.error.code).toBe('CAPACITY_BELOW_BOOKINGS');

      const validUpdate = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Play', ticketPrice: 75, totalSeats: 80 });

      expect(validUpdate.status).toBe(200);
      expect(validUpdate.body.data.event).toMatchObject({
        name: 'Updated Play',
        ticketPrice: 75,
        totalSeats: 80,
        availableSeats: 40,
      });

      // Existing booking historical totalPrice must remain 2000
      const existingBooking = await prisma.booking.findFirst({ where: { eventId: event.id } });
      expect(Number(existingBooking?.totalPrice)).toBe(2000);
    });

    it('allows ADMIN to add seats consistently and rejects invalid counts', async () => {
      const { token: adminToken } = await createTestUser({
        role: 'ADMIN',
        email: 'admin@seats.test',
      });

      const event = await prisma.event.create({
        data: {
          eventCode: 'SEAT-1',
          name: 'Seat Expansion Event',
          venue: 'Hall B',
          category: 'concert',
          dateTime: new Date(futureDate(12)),
          ticketPrice: 40,
          totalSeats: 100,
          availableSeats: 20,
        },
      });

      const badAdd = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: -5 });
      expect(badAdd.status).toBe(400);

      const goodAdd = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(goodAdd.status).toBe(200);
      expect(goodAdd.body.data.event).toMatchObject({
        totalSeats: 150,
        availableSeats: 70,
      });
    });

    it('allows ADMIN to delete an eligible event without bookings and blocks deleting event with bookings', async () => {
      const { user, token: adminToken } = await createTestUser({
        role: 'ADMIN',
        email: 'admin@delete.test',
      });

      const eligibleEvent = await prisma.event.create({
        data: {
          eventCode: 'DEL-OK',
          name: 'Deletable Event',
          venue: 'Room 1',
          category: 'conference',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 20,
          totalSeats: 50,
          availableSeats: 50,
        },
      });

      const delOk = await request(app)
        .delete(`/api/events/${eligibleEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delOk.status).toBe(200);

      const bookedEvent = await prisma.event.create({
        data: {
          eventCode: 'DEL-NO',
          name: 'Booked Event',
          venue: 'Room 2',
          category: 'conference',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 20,
          totalSeats: 50,
          availableSeats: 48,
        },
      });
      await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: bookedEvent.id,
          tickets: 2,
          totalPrice: 40,
          status: 'CONFIRMED',
        },
      });

      const delBlocked = await request(app)
        .delete(`/api/events/${bookedEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delBlocked.status).toBe(409);
      expect(delBlocked.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    });

    it('retrieves single event by ID, enforces admin-only stats and includePast access, and rejects invalid UUIDs', async () => {
      const { token: adminToken } = await createTestUser({
        role: 'ADMIN',
        email: 'admin@stats.test',
      });
      const { token: userToken } = await createTestUser({
        role: 'USER',
        email: 'user@stats.test',
      });

      const futureEvt = await prisma.event.create({
        data: {
          eventCode: 'STAT-1',
          name: 'Stats Future Event',
          venue: 'Main Hall',
          category: 'conference',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 50,
          totalSeats: 100,
          availableSeats: 80,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: 'STAT-PAST',
          name: 'Stats Past Event',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: new Date(pastDate(2)),
          ticketPrice: 30,
          totalSeats: 50,
          availableSeats: 10,
        },
      });

      const detailRes = await request(app).get(`/api/events/${futureEvt.id}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.event.eventCode).toBe('STAT-1');

      const badIdRes = await request(app).get('/api/events/not-a-uuid');
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

      const missingRes = await request(app).get('/api/events/00000000-0000-0000-0000-000000000000');
      expect(missingRes.status).toBe(404);

      const userIncludePast = await request(app)
        .get('/api/events?includePast=true')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userIncludePast.status).toBe(200);
      expect(userIncludePast.body.data.events).toHaveLength(1);

      const adminIncludePast = await request(app)
        .get('/api/events?includePast=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminIncludePast.status).toBe(200);
      expect(adminIncludePast.body.data.events).toHaveLength(2);

      const userStats = await request(app)
        .get('/api/events/stats')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userStats.status).toBe(403);

      const adminStats = await request(app)
        .get('/api/events/stats')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminStats.status).toBe(200);
      expect(adminStats.body.data.stats).toMatchObject({
        totalEvents: 2,
        upcomingEvents: 1,
        totalSeats: 150,
        availableSeats: 90,
        bookedSeats: 60,
      });
    });
  });
});
