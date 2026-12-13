import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, LayoutGrid, MapPin, Ticket, Users } from 'lucide-react';
import { eventsApi } from '../api/eventsApi';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { LoadingScreen } from '../components/ui/Feedback';
import { useAuth } from '../contexts/AuthContext';
import { getCategoryVisual } from '../utils/categoryTheme';
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id!),
    enabled: Boolean(id),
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
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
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
  const occupancyPct =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to events
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main Event Details */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className={`h-2 w-full ${visual.gradientBar}`} aria-hidden="true" />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold capitalize ${visual.badgeClass}`}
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

              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {event.name}
              </h1>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-indigo-100/80 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-4 dark:border-white/10 dark:from-slate-800/70 dark:to-indigo-950/40 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Calendar
                    className="mt-0.5 h-5 w-5 text-indigo-600 dark:text-indigo-400"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Date & Time
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {formatEventDateTime(event.dateTime)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-5 w-5 text-fuchsia-600 dark:text-fuchsia-400"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Venue
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {event.venue}
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="mt-6 space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  About this event
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {event.description || 'No additional description provided for this event.'}
                </p>
              </div>

              <div className="mt-8 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <Users className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                    Seat Capacity
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    {event.availableSeats} / {event.totalSeats} available
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${visual.gradientBar}`}
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Sticky Seat-Selection Launch Pass */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md shadow-[0_12px_32px_rgba(79,70,229,0.1)] dark:border-white/10 dark:bg-slate-900/85 dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
            <div className={`h-1.5 w-full ${visual.gradientBar}`} aria-hidden="true" />
            <div className="px-6 py-5 text-slate-900 dark:text-white">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
                  Admit One • Live Seats
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {event.eventCode}
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="font-display text-3xl font-bold tracking-tight tabular-nums">
                  {formatCurrency(event.ticketPrice)}
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400">per ticket</span>
              </div>
            </div>

            <div
              className="relative flex items-center bg-white dark:bg-slate-900"
              aria-hidden="true"
            >
              <span className="-ml-2.5 h-5 w-5 rounded-full border border-slate-200 bg-canvas dark:border-white/10 dark:bg-[#070B19]" />
              <div className="flex-1 border-t-2 border-dashed border-slate-200 dark:border-slate-700" />
              <span className="-mr-2.5 h-5 w-5 rounded-full border border-slate-200 bg-canvas dark:border-white/10 dark:bg-[#070B19]" />
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs text-slate-600 space-y-1 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-slate-300">
                <p className="font-semibold text-indigo-950 dark:text-indigo-200">
                  Interactive Seat Map Available
                </p>
                <p>
                  Choose your exact seats across available rows and VIP sections before confirming.
                </p>
              </div>

              {!isAuthenticated && (
                <Alert tone="info">
                  Please{' '}
                  <Link
                    to="/login"
                    state={{ from: `/events/${event.id}/seats` }}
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
                onClick={() => navigate(`/events/${event.id}/seats`)}
              >
                {past
                  ? 'Event Already Started'
                  : soldOut
                    ? 'Sold Out'
                    : !isAuthenticated
                      ? 'Log in to Book'
                      : 'Book Now — Select Seats'}
              </Button>

              {!isAuthenticated && !past && !soldOut && (
                <Button
                  variant="outline"
                  size="md"
                  className="w-full"
                  leftIcon={<LayoutGrid className="h-4 w-4" />}
                  onClick={() => navigate(`/events/${event.id}/seats`)}
                >
                  Preview Seat Layout
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
