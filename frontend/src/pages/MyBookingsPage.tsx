import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, LoadingScreen } from '../components/ui/Feedback';
import { BookingItem } from '../types/api';
import { getCategoryVisual } from '../utils/categoryTheme';
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';
import { loadBookingSeatLabels } from '../utils/seatLayout';

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [selectedToCancel, setSelectedToCancel] = useState<BookingItem | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => bookingsApi.myBookings(),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: (res) => {
      setSelectedToCancel(null);
      setActionError(null);
      setActionSuccess(
        `Booking for "${res.booking.event.name}" has been cancelled and ${res.booking.tickets} ${res.booking.tickets === 1 ? 'seat' : 'seats'} restored.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['event', res.booking.eventId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => {
      setSelectedToCancel(null);
      setActionError(extractErrorMessage(err, 'Could not cancel booking.'));
    },
  });

  if (isLoading) {
    return <LoadingScreen label="Loading your bookings..." />;
  }

  const bookings = data?.bookings ?? [];
  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-6 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Reservation Passbook
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Review your confirmed passes, historical totals, and cancellation status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="success" className="tabular-nums">
            {confirmedCount} Confirmed
          </Badge>
          <Badge tone="neutral" className="tabular-nums">
            {cancelledCount} Cancelled
          </Badge>
        </div>
      </div>

      {actionSuccess && (
        <Alert tone="success" className="mt-6">
          {actionSuccess}
        </Alert>
      )}
      {actionError && (
        <Alert tone="error" className="mt-6">
          {actionError}
        </Alert>
      )}

      {isError && (
        <Alert tone="error" title="Could not load bookings" className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <span>{extractErrorMessage(error, 'Failed to fetch bookings.')}</span>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      <div className="mt-6 space-y-5">
        {bookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" />}
            title="No bookings yet"
            description="When you book seats for an upcoming event, your confirmation passes and receipts will appear here."
            action={
              <Link
                to="/"
                className="inline-flex items-center rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:from-indigo-500 hover:to-fuchsia-500"
              >
                Explore Upcoming Events
              </Link>
            }
          />
        ) : (
          bookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';
            const eventStarted = isEventPast(booking.event.dateTime);
            const canCancel = isConfirmed && !eventStarted;
            const visual = getCategoryVisual(booking.event.category);
            const seatLabels = loadBookingSeatLabels(booking.id);

            return (
              <div
                key={booking.id}
                className={`relative flex flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/85 backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.05)] dark:border-white/10 dark:bg-slate-900/75 dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] sm:flex-row ${
                  !isConfirmed ? 'opacity-80' : ''
                }`}
              >
                <div
                  className={`h-1.5 w-full sm:h-auto sm:w-2 ${
                    isConfirmed ? visual.gradientBar : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  aria-hidden="true"
                />

                <div className="flex-1 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={isConfirmed ? 'success' : 'danger'}>{booking.status}</Badge>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${visual.badgeClass}`}
                    >
                      {booking.event.category}
                    </span>
                    <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                      ID: {booking.id}
                    </span>
                  </div>

                  <Link
                    to={`/events/${booking.event.id}`}
                    className="mt-2.5 block font-display text-xl font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-300 transition-colors"
                  >
                    {booking.event.name}
                  </Link>

                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                      {formatEventDateTime(booking.event.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-fuchsia-500 dark:text-fuchsia-400" />
                      {booking.event.venue}
                    </span>
                  </div>

                  {seatLabels.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Seats:
                      </span>
                      {seatLabels.map((seat) => (
                        <span
                          key={seat}
                          className="rounded-lg bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 border border-indigo-200/70 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/30"
                        >
                          {seat}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 pt-3 font-mono text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span>Booked on {formatEventDateTime(booking.bookedAt)}</span>
                    {booking.cancelledAt && (
                      <span className="text-rose-700 dark:text-rose-400">
                        Cancelled on {formatEventDateTime(booking.cancelledAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="hidden w-0 border-l-2 border-dashed border-slate-200 dark:border-slate-700/80 sm:block"
                  aria-hidden="true"
                />

                <div className="flex flex-row items-center justify-between gap-3 border-t border-dashed border-slate-200 bg-gradient-to-br from-slate-50/80 to-indigo-50/40 px-5 py-4 dark:border-slate-700/80 dark:from-slate-900/90 dark:to-indigo-950/50 sm:w-52 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:px-6">
                  <div className="text-left sm:text-right">
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </p>
                    <p className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-800 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                      leftIcon={<XCircle className="h-4 w-4" />}
                      onClick={() => setSelectedToCancel(booking)}
                    >
                      Cancel Booking
                    </Button>
                  ) : isConfirmed && eventStarted ? (
                    <span className="text-right text-xs font-medium text-slate-400 dark:text-slate-500">
                      Event started — cancellation closed
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(selectedToCancel)}
        onClose={() => setSelectedToCancel(null)}
        onConfirm={() => {
          if (selectedToCancel) {
            cancelMutation.mutate(selectedToCancel.id);
          }
        }}
        title="Cancel Booking"
        description={
          selectedToCancel
            ? `Are you sure you want to cancel your ${selectedToCancel.tickets}-ticket reservation for "${selectedToCancel.event.name}"? Your seats will be released immediately.`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        variant="danger"
        isLoading={cancelMutation.isPending}
      />
    </div>
  );
}
