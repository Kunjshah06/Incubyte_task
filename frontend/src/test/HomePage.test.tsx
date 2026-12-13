import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../api/eventsApi';
import { HomePage } from '../pages/HomePage';
import { EventItem } from '../types/api';
import { renderWithProviders } from './testUtils';

vi.mock('../api/eventsApi', () => ({
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
  },
}));

const sampleEvents: EventItem[] = [
  {
    id: 'e1',
    eventCode: 'CON-1',
    name: 'Aurora Synthwave Live',
    description: 'Electronic music tour',
    venue: 'Royal Arena',
    category: 'concert',
    dateTime: new Date(Date.now() + 7 * 86400_000).toISOString(),
    ticketPrice: 79,
    totalSeats: 200,
    availableSeats: 45,
  },
  {
    id: 'e2',
    eventCode: 'CON-SOLD',
    name: 'Sold Out Acoustic',
    description: 'Intimate show',
    venue: 'Small Lounge',
    category: 'concert',
    dateTime: new Date(Date.now() + 10 * 86400_000).toISOString(),
    ticketPrice: 40,
    totalSeats: 50,
    availableSeats: 0,
  },
];

describe('HomePage Discovery, Search, Loading & Error States', () => {
  it('renders loading skeletons then upcoming events with sold-out disabled Book button', async () => {
    vi.mocked(eventsApi.list).mockResolvedValueOnce({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 2, totalPages: 1, hasNext: false, hasPrev: false },
    });

    renderWithProviders(<HomePage />);
    expect(screen.getByLabelText(/loading events/i)).toBeInTheDocument();

    expect(await screen.findByText('Aurora Synthwave Live')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Acoustic')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
  });

  it('triggers search and category filters through eventsApi.search', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.list).mockResolvedValueOnce({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 2, totalPages: 1, hasNext: false, hasPrev: false },
    });
    vi.mocked(eventsApi.search).mockResolvedValue({
      events: [sampleEvents[0]],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
    });

    renderWithProviders(<HomePage />);
    await screen.findByText('Aurora Synthwave Live');

    await user.type(screen.getByLabelText(/search events/i), 'Aurora');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'Aurora', page: 1 }),
      );
    });

    await user.click(screen.getByRole('button', { name: 'Conference' }));
    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'conference' }),
      );
    });
  });

  it('shows API error alert when event fetching fails', async () => {
    vi.mocked(eventsApi.list).mockRejectedValueOnce(new Error('Database connection error'));

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/could not load events/i)).toBeInTheDocument();
    expect(screen.getByText(/database connection error/i)).toBeInTheDocument();
  });
});
