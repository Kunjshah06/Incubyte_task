import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { createTestUser } from '../helpers/auth';

const app = createApp();

function futureDate(daysAhead: number): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

function pastDate(hoursAgo: number): Date {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
}

describe('Booking & Cancellation APIs (TDD)', () => {
  it('books one and multiple tickets, deducts availableSeats, and calculates exact totalPrice', async () => {
    const { token } = await createTestUser({ email: 'buyer@test.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'BOOK-01',
        name: 'Jazz Evening',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 49.5,
        totalSeats: 20,
        availableSeats: 20,
      },
    });

    const singleRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(singleRes.status).toBe(201);
    expect(singleRes.body.success).toBe(true);
    expect(singleRes.body.data.booking).toMatchObject({
      tickets: 1,
      totalPrice: 49.5,
      status: 'CONFIRMED',
      cancelledAt: null,
    });

    const multiRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(multiRes.status).toBe(201);
    expect(multiRes.body.data.booking).toMatchObject({
      tickets: 3,
      totalPrice: 148.5,
      status: 'CONFIRMED',
    });

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.availableSeats).toBe(16);
  });

  it('retains historical booking totalPrice when event ticketPrice changes later', async () => {
    const { token: adminToken } = await createTestUser({
      role: 'ADMIN',
      email: 'admin@price.local',
    });
    const { token: userToken } = await createTestUser({ role: 'USER', email: 'user@price.local' });

    const event = await prisma.event.create({
      data: {
        eventCode: 'HIST-01',
        name: 'Tech Expo',
        venue: 'Hall 1',
        category: 'conference',
        dateTime: futureDate(10),
        ticketPrice: 100,
        totalSeats: 50,
        availableSeats: 50,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.booking.totalPrice).toBe(200);

    // Admin increases event ticket price to 250
    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 250 });
    expect(updateRes.status).toBe(200);

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body.data.bookings).toHaveLength(1);
    expect(myBookingsRes.body.data.bookings[0].totalPrice).toBe(200);
  });

  it('rejects zero, negative, and decimal ticket quantities without modifying seats', async () => {
    const { token } = await createTestUser({ email: 'invalidqty@test.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'QTY-01',
        name: 'Theater Show',
        venue: 'Stage 2',
        category: 'theatre',
        dateTime: futureDate(4),
        ticketPrice: 30,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    for (const invalidPayload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(invalidPayload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(10);
  });

  it('rejects booking when requested tickets exceed availableSeats', async () => {
    const { token } = await createTestUser({ email: 'overbook@test.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'FULL-01',
        name: 'Small Workshop',
        venue: 'Studio A',
        category: 'conference',
        dateTime: futureDate(3),
        ticketPrice: 25,
        totalSeats: 5,
        availableSeats: 2,
      },
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_SEATS');

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(2);
    const bookingsCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingsCount).toBe(0);
  });

  it('rejects booking for past events and unauthenticated requests', async () => {
    const { token } = await createTestUser({ email: 'past@test.local' });
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'OLD-01',
        name: 'Past Concert',
        venue: 'Arena',
        category: 'concert',
        dateTime: pastDate(2),
        ticketPrice: 40,
        totalSeats: 50,
        availableSeats: 50,
      },
    });

    const unauth = await request(app).post(`/api/events/${pastEvent.id}/book`).send({ tickets: 1 });
    expect(unauth.status).toBe(401);

    const pastRes = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(409);
    expect(pastRes.body.error.code).toBe('PAST_EVENT');
  });

  it('returns only the authenticated user bookings on GET /api/bookings/me', async () => {
    const userA = await createTestUser({ email: 'usera@bookings.local' });
    const userB = await createTestUser({ email: 'userb@bookings.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'MY-01',
        name: 'Comedy Gala',
        venue: 'Laugh Club',
        category: 'theatre',
        dateTime: futureDate(6),
        ticketPrice: 35,
        totalSeats: 50,
        availableSeats: 50,
      },
    });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ tickets: 4 });

    const resA = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(resA.status).toBe(200);
    expect(resA.body.data.bookings).toHaveLength(1);
    expect(resA.body.data.bookings[0]).toMatchObject({
      tickets: 2,
      totalPrice: 70,
      status: 'CONFIRMED',
    });
    expect(resA.body.data.bookings[0].event.eventCode).toBe('MY-01');
  });

  it('allows booking owner to cancel before event start, restores seats, and rejects double or unauthorized cancellation', async () => {
    const owner = await createTestUser({ email: 'owner@cancel.local' });
    const otherUser = await createTestUser({ email: 'intruder@cancel.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'CAN-01',
        name: 'Symphony Gala',
        venue: 'Concert Hall',
        category: 'concert',
        dateTime: futureDate(8),
        ticketPrice: 60,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.data.booking.id as string;

    // Unauthorized user cannot cancel
    const intruderRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(intruderRes.status).toBe(403);

    // Owner cancels successfully
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.booking.status).toBe('CANCELLED');
    expect(cancelRes.body.data.booking.cancelledAt).not.toBeNull();

    const afterCancelEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(afterCancelEvent?.availableSeats).toBe(10);

    // Double cancellation rejected
    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(doubleCancel.status).toBe(409);
    expect(doubleCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const afterDoubleCancelEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(afterDoubleCancelEvent?.availableSeats).toBe(10);
  });

  it('rejects cancellation once the event has already started', async () => {
    const owner = await createTestUser({ email: 'started@cancel.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'STRT-01',
        name: 'Started Event',
        venue: 'Arena',
        category: 'sports',
        dateTime: pastDate(1),
        ticketPrice: 50,
        totalSeats: 20,
        availableSeats: 18,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        userId: owner.user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 100,
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.availableSeats).toBe(18);
  });

  it('rolls back entire booking transaction cleanly on unexpected failure', async () => {
    const { token } = await createTestUser({ email: 'rollback@test.local' });
    const event = await prisma.event.create({
      data: {
        eventCode: 'RBK-01',
        name: 'Atomic Rollback Test',
        venue: 'Lab',
        category: 'conference',
        dateTime: futureDate(5),
        ticketPrice: 50,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const spy = vi.spyOn(prisma, '$transaction').mockImplementationOnce(async () => {
      throw new Error('Simulated mid-transaction database failure');
    });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    spy.mockRestore();

    expect(res.status).toBe(500);
    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent?.availableSeats).toBe(10);
    const count = await prisma.booking.count({ where: { eventId: event.id } });
    expect(count).toBe(0);
  });
});
