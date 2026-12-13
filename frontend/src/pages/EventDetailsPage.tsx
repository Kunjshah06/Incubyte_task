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
import { getCategoryVisual } from '../utils/categoryTheme';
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
  const visual = getCategoryVisual(event.category);
  const CategoryIcon = visual.Icon;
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-ink"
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
          <Card className="overflow-hidden">
            <div className={`h-2 w-full ${visual.accentBar}`} aria-hidden="true" />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium capitalize ${visual.badgeClass}`}
                >
                  <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  {event.category}
                </span>
                <Badge tone="neutral" className="font-mono">
                  {event.eventCode}
                </Badge>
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

              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                {event.name}
              </h1>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-stone-200/80 bg-canvas p-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-5 w-5 text-brand-600" aria-hidden="true" />
                  <div>
                    <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-stone-400">
                      Date & Time
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">
                      {formatEventDateTime(event.dateTime)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 text-brand-600" aria-hidden="true" />
                  <div>
                    <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-stone-400">
                      Venue
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">{event.venue}</dd>
                  </div>
                </div>
              </dl>

              <div className="mt-6 space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
                  About this event
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">
                  {event.description || 'No additional description provided for this event.'}
                </p>
              </div>

              <div className="mt-8 rounded-2xl border border-stone-200/80 bg-canvas p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-stone-700">
                    <Users className="h-4 w-4 text-stone-500" />
                    Seat Capacity
                  </span>
                  <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                    {event.availableSeats} / {event.totalSeats} available
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className={`h-full rounded-full transition-all ${visual.accentBar}`}
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Sticky Physical Pass Checkout Panel */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-[0_8px_24px_rgba(20,20,19,0.08)]">
            <div className="box-office-pattern px-6 py-5 text-[#FAF8F5]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-brand-500">
                  Admit One • Verified Pass
                </span>
                <span className="font-mono text-[11px] text-stone-400">{event.eventCode}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="text-3xl font-bold tracking-tight tabular-nums">
                  {formatCurrency(event.ticketPrice)}
                </p>
                <span className="text-xs text-stone-300">per seat</span>
              </div>
            </div>

            {/* Perforated divider */}
            <div className="relative flex items-center bg-white" aria-hidden="true">
              <span className="-ml-2.5 h-5 w-5 rounded-full border border-stone-300 bg-canvas" />
              <div className="flex-1 border-t-2 border-dashed border-stone-200" />
              <span className="-mr-2.5 h-5 w-5 rounded-full border border-stone-300 bg-canvas" />
            </div>

            <div className="space-y-4 p-6">
              <div>
                <label
                  htmlFor="ticket-quantity"
                  className="block text-sm font-medium text-stone-700"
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
                    className="w-20 rounded-xl border border-stone-300 px-3 py-1.5 text-center font-mono text-sm font-semibold text-ink tabular-nums focus:border-brand-600 focus:outline-none disabled:bg-stone-100"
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

              <div className="flex items-center justify-between rounded-xl border border-stone-200/80 bg-canvas px-4 py-3 text-sm">
                <span className="font-medium text-stone-600">Total Amount</span>
                <span className="text-lg font-bold text-ink tabular-nums">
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
          </div>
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
