import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
} from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { eventsApi } from '../api/eventsApi';
import { BookingConfirmModal } from '../components/BookingConfirmModal';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { LoadingScreen } from '../components/ui/Feedback';
import { useAuth } from '../contexts/AuthContext';
import { BookingItem } from '../types/api';
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [tickets, setTickets] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id!),
    enabled: Boolean(id),
  });

  const bookMutation = useMutation({
    mutationFn: (qty: number) => bookingsApi.book(id!, qty),
    onSuccess: (result) => {
      setConfirmedBooking(result.booking);
      setConfirmOpen(false);
      setBookingError(null);
      setTickets(1);
      void queryClient.invalidateQueries({ queryKey: ['event', id] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => {
      setBookingError(extractErrorMessage(err, 'Unable to complete booking.'));
    },
  });

  if (isLoading) {
    return <LoadingScreen label="Loading event details..." />;
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Alert tone="error" title="Event unavailable">
          {extractErrorMessage(error, 'We could not find this event.')}
        </Alert>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to upcoming events
        </Link>
      </div>
    );
  }

  const event = data.event;
  const soldOut = event.availableSeats <= 0;
  const past = isEventPast(event.dateTime);
  const canBook = isAuthenticated && !soldOut && !past;
  const clampedTickets = Math.max(1, Math.min(tickets, Math.max(1, event.availableSeats)));
  const totalAmount = event.ticketPrice * clampedTickets;
  const occupancyPct =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to events
      </Link>

      {confirmedBooking && (
        <Alert tone="success" title="Booking confirmed!" className="mt-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Reserved <strong>{confirmedBooking.tickets}</strong>{' '}
              {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
              <strong>{formatCurrency(confirmedBooking.totalPrice)}</strong> (Booking ID:{' '}
              <code className="font-mono text-xs">{confirmedBooking.id}</code>).
            </span>
            <Link
              to="/my-bookings"
              className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
            >
              <CheckCircle2 className="h-4 w-4" />
              View My Bookings
            </Link>
          </div>
        </Alert>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main Event Details */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="brand" className="capitalize">
                {event.category}
              </Badge>
              <Badge tone="neutral">{event.eventCode}</Badge>
              {past ? (
                <Badge tone="neutral">Already Started</Badge>
              ) : soldOut ? (
                <Badge tone="danger">Sold Out</Badge>
              ) : (
                <Badge tone="success" className="tabular-nums">
                  {event.availableSeats} seats remaining
                </Badge>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {event.name}
            </h1>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-slate-100 py-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-5 w-5 text-brand-600" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Date & Time
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {formatEventDateTime(event.dateTime)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-brand-600" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Venue
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">{event.venue}</dd>
                </div>
              </div>
            </dl>

            <div className="mt-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">About this event</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {event.description || 'No additional description provided for this event.'}
              </p>
            </div>

            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Users className="h-4 w-4 text-slate-500" />
                  Seat Capacity
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {event.availableSeats} / {event.totalSeats} available
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Sticky Booking Panel */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24 p-6">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Ticket Price
                </span>
                <p className="text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(event.ticketPrice)}
                </p>
              </div>
              <span className="text-xs text-slate-500">per seat</span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="ticket-quantity"
                  className="block text-sm font-medium text-slate-700"
                >
                  Number of Tickets
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Decrease tickets"
                    disabled={!canBook || clampedTickets <= 1}
                    onClick={() => setTickets((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <input
                    id="ticket-quantity"
                    type="number"
                    min={1}
                    max={Math.max(1, event.availableSeats)}
                    step={1}
                    disabled={!canBook}
                    value={clampedTickets}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (Number.isNaN(val)) {
                        setTickets(1);
                      } else {
                        setTickets(Math.max(1, Math.min(val, Math.max(1, event.availableSeats))));
                      }
                    }}
                    className="w-20 rounded-lg border border-slate-300 px-3 py-1.5 text-center text-sm font-semibold text-slate-900 tabular-nums focus:border-brand-600 focus:outline-none disabled:bg-slate-100"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Increase tickets"
                    disabled={!canBook || clampedTickets >= event.availableSeats}
                    onClick={() => setTickets((q) => Math.min(event.availableSeats, q + 1))}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
                <span className="font-medium text-slate-600">Total Amount</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {formatCurrency(totalAmount)}
                </span>
              </div>

              {!isAuthenticated && (
                <Alert tone="info">
                  Please{' '}
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="font-semibold underline"
                  >
                    log in
                  </Link>{' '}
                  to book tickets for this event.
                </Alert>
              )}

              {past && (
                <Alert tone="error">
                  This event has already started and can no longer be booked.
                </Alert>
              )}

              {!past && soldOut && <Alert tone="error">This event is currently sold out.</Alert>}

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={!canBook}
                leftIcon={<Ticket className="h-4 w-4" />}
                onClick={() => {
                  setBookingError(null);
                  setConfirmOpen(true);
                }}
              >
                {past
                  ? 'Event Already Started'
                  : soldOut
                    ? 'Sold Out'
                    : !isAuthenticated
                      ? 'Log in to Book'
                      : 'Book Tickets'}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <BookingConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => bookMutation.mutate(clampedTickets)}
        event={event}
        tickets={clampedTickets}
        isLoading={bookMutation.isPending}
        errorMessage={bookingError}
      />
    </div>
  );
}
