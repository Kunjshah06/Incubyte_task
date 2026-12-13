import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/authApi';
import { TOKEN_STORAGE_KEY } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminRoute } from '../routes/RouteGuards';
import { renderWithProviders } from './testUtils';

vi.mock('../api/authApi', () => ({
  authApi: {
    me: vi.fn(),
  },
}));

vi.mock('../api/eventsApi', () => ({
  eventsApi: {
    getStats: vi.fn(),
    list: vi.fn(),
  },
}));

describe('Admin Route Protection & Dashboard', () => {
  it('redirects unauthenticated visitors to login', async () => {
    renderWithProviders(
      <Routes>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      { route: '/admin' },
    );

    expect(await screen.findByText('Login Screen')).toBeInTheDocument();
  });

  it('blocks regular USER accounts from accessing AdminDashboardPage', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'user-jwt');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: { id: 'u1', name: 'Regular User', email: 'user@test.com', role: 'USER' },
    });

    renderWithProviders(
      <Routes>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>
      </Routes>,
      { route: '/admin' },
    );

    expect(await screen.findByText(/access restricted/i)).toBeInTheDocument();
    expect(eventsApi.getStats).not.toHaveBeenCalled();
  });

  it('renders admin dashboard overview stats and events table for ADMIN users', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: { id: 'a1', name: 'Admin', email: 'admin@test.com', role: 'ADMIN' },
    });
    vi.mocked(eventsApi.getStats).mockResolvedValueOnce({
      stats: {
        totalEvents: 4,
        upcomingEvents: 3,
        totalConfirmedBookings: 12,
        totalSeats: 400,
        availableSeats: 320,
        bookedSeats: 80,
      },
    });
    vi.mocked(eventsApi.list).mockResolvedValueOnce({
      events: [
        {
          id: 'e1',
          eventCode: 'ADM-01',
          name: 'Admin Managed Event',
          description: '',
          venue: 'Main Arena',
          category: 'conference',
          dateTime: new Date(Date.now() + 86400_000).toISOString(),
          ticketPrice: 95,
          totalSeats: 100,
          availableSeats: 80,
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });

    renderWithProviders(
      <Routes>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>
      </Routes>,
      { route: '/admin' },
    );

    expect(await screen.findByText('Admin Dashboard')).toBeInTheDocument();
    expect(await screen.findByText('Admin Managed Event')).toBeInTheDocument();
    expect(screen.getByText('320 / 400')).toBeInTheDocument();
  });
});
