import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/authApi';
import { bookingsApi } from '../api/bookingsApi';
import { TOKEN_STORAGE_KEY } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { EventItem } from '../types/api';
import { renderWithProviders } from './testUtils';

vi.mock('../api/authApi', () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    me: vi.fn(),
  },
}));

vi.mock('../api/eventsApi', () => ({
  eventsApi: {
    getById: vi.fn(),
  },
}));

vi.mock('../api/bookingsApi', () => ({
  bookingsApi: {
    book: vi.fn(),
    myBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

const upcomingEvent: EventItem = {
  id: '11111111-1111-1111-1111-111111111111',
  eventCode: 'CONF-26',
  name: 'Distributed Systems Conf',
  description: 'Deep dive into PostgreSQL locks.',
  venue: 'Metro Convention Hall',
  category: 'conference',
  dateTime: new Date(Date.now() + 5 * 86400_000).toISOString(),
  ticketPrice: 120,
  totalSeats: 100,
  availableSeats: 10,
};

describe('EventDetailsPage & MyBookingsPage Interactions', () => {
  it('disables booking when unauthenticated on EventDetailsPage', async () => {
    vi.mocked(eventsApi.getById).mockResolvedValueOnce({ event: upcomingEvent });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      { route: `/events/${upcomingEvent.id}` },
    );

    expect(await screen.findByText('Distributed Systems Conf')).toBeInTheDocument();
    expect(screen.getByText(/to book tickets for this event/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in to book/i })).toBeDisabled();
  });

  it('disables booking when event is sold out even for authenticated users', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-jwt');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' },
    });
    vi.mocked(eventsApi.getById).mockResolvedValueOnce({
      event: { ...upcomingEvent, availableSeats: 0 },
    });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      { route: `/events/${upcomingEvent.id}` },
    );

    expect(await screen.findByText(/currently sold out/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('opens booking confirmation dialog and completes booking for authenticated user', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-jwt');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' },
    });
    vi.mocked(eventsApi.getById).mockResolvedValue({ event: upcomingEvent });
    vi.mocked(bookingsApi.book).mockResolvedValueOnce({
      booking: {
        id: 'b1',
        userId: 'u1',
        eventId: upcomingEvent.id,
        tickets: 2,
        totalPrice: 240,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: upcomingEvent,
      },
    });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      { route: `/events/${upcomingEvent.id}` },
    );

    await screen.findByText('Distributed Systems Conf');
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    expect(await screen.findByText(/confirm ticket booking/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingsApi.book).toHaveBeenCalledWith(upcomingEvent.id, 2);
    });
    expect(await screen.findByText(/booking confirmed!/i)).toBeInTheDocument();
  });

  it('renders booking history and executes cancellation confirmation dialog', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-jwt');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'USER' },
    });
    vi.mocked(bookingsApi.myBookings).mockResolvedValue({
      bookings: [
        {
          id: 'bk-101',
          userId: 'u1',
          eventId: upcomingEvent.id,
          tickets: 2,
          totalPrice: 240,
          status: 'CONFIRMED',
          bookedAt: new Date().toISOString(),
          cancelledAt: null,
          event: upcomingEvent,
        },
        {
          id: 'bk-102',
          userId: 'u1',
          eventId: upcomingEvent.id,
          tickets: 1,
          totalPrice: 120,
          status: 'CANCELLED',
          bookedAt: new Date().toISOString(),
          cancelledAt: new Date().toISOString(),
          event: upcomingEvent,
        },
      ],
    });
    vi.mocked(bookingsApi.cancel).mockResolvedValueOnce({
      booking: {
        id: 'bk-101',
        userId: 'u1',
        eventId: upcomingEvent.id,
        tickets: 2,
        totalPrice: 240,
        status: 'CANCELLED',
        bookedAt: new Date().toISOString(),
        cancelledAt: new Date().toISOString(),
        event: upcomingEvent,
      },
    });

    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByText(/ID: bk-101/i)).toBeInTheDocument();
    expect(screen.getByText(/ID: bk-102/i)).toBeInTheDocument();
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(await screen.findByText(/are you sure you want to cancel/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith('bk-101');
    });
  });
});
