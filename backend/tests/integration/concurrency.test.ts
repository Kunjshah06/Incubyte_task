import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser } from '../helpers/auth';

const app = createApp();

function futureDate(daysAhead: number): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('PostgreSQL Concurrency & Race Condition Protection (TDD)', () => {
  it('prevents overbooking when 5 seats remain and two users concurrently book 4 and 3 seats', async () => {
    const userA = await createTestUser({ email: 'conca@test.local' });
    const userB = await createTestUser({ email: 'concb@test.local' });

    const event = await prisma.event.create({
      data: {
        eventCode: 'RACE-5',
        name: 'Limited Seats Concert',
        venue: 'Intimate Club',
        category: 'concert',
        dateTime: futureDate(10),
        ticketPrice: 100,
        totalSeats: 5,
        availableSeats: 5,
      },
    });

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ tickets: 4 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ tickets: 3 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const failedRes = resA.status === 409 ? resA : resB;
    expect(failedRes.body.error.code).toBe('INSUFFICIENT_SEATS');

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBeGreaterThanOrEqual(0);

    const confirmedBookings = await prisma.booking.findMany({
      where: { eventId: event.id, status: 'CONFIRMED' },
    });
    expect(confirmedBookings).toHaveLength(1);
    const totalBooked = confirmedBookings.reduce((sum, b) => sum + b.tickets, 0);
    expect(totalBooked).toBeLessThanOrEqual(5);
    expect(dbEvent?.availableSeats).toBe(5 - totalBooked);
  });

  it('allows exactly N successful bookings out of 10 simultaneous requests when 3 seats remain', async () => {
    const users = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createTestUser({ email: `burst-${idx}@test.local` }),
      ),
    );

    const event = await prisma.event.create({
      data: {
        eventCode: 'RACE-10',
        name: 'Flash Drop Event',
        venue: 'Main Arena',
        category: 'sports',
        dateTime: futureDate(10),
        ticketPrice: 50,
        totalSeats: 3,
        availableSeats: 3,
      },
    });

    const responses = await Promise.all(
      users.map((u) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u.token}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(conflicts).toHaveLength(7);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(0);

    const confirmedCount = await prisma.booking.count({
      where: { eventId: event.id, status: 'CONFIRMED' },
    });
    expect(confirmedCount).toBe(3);
  });

  it('prevents restoring seats twice under simultaneous cancellation attempts', async () => {
    const user = await createTestUser({ email: 'doublecancel@test.local' });

    const event = await prisma.event.create({
      data: {
        eventCode: 'CAN-RACE',
        name: 'Concurrent Cancel Test',
        venue: 'Theatre',
        category: 'theatre',
        dateTime: futureDate(10),
        ticketPrice: 80,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id as string;

    const cancelResponses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${user.token}`),
      ),
    );

    const okCancels = cancelResponses.filter((r) => r.status === 200);
    const rejectedCancels = cancelResponses.filter((r) => r.status === 409);

    expect(okCancels).toHaveLength(1);
    expect(rejectedCancels).toHaveLength(4);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(10);
    expect(dbEvent?.availableSeats).toBeLessThanOrEqual(dbEvent?.totalSeats ?? 0);
  });
});
