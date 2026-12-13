import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, LoadingScreen } from '../components/ui/Feedback';
import { BookingItem } from '../types/api';
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your confirmed reservations, historical totals, and cancellation status.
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

      <div className="mt-6 space-y-4">
        {bookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" />}
            title="No bookings yet"
            description="When you book tickets for an upcoming event, your confirmation and receipts will appear here."
            action={
              <Link
                to="/"
                className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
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

            return (
              <Card
                key={booking.id}
                className={`p-5 sm:p-6 transition-opacity ${
                  !isConfirmed ? 'bg-slate-50/80 opacity-90' : ''
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isConfirmed ? 'success' : 'danger'}>{booking.status}</Badge>
                      <Badge tone="brand" className="capitalize">
                        {booking.event.category}
                      </Badge>
                      <span className="font-mono text-xs text-slate-400">ID: {booking.id}</span>
                    </div>

                    <Link
                      to={`/events/${booking.event.id}`}
                      className="block text-xl font-semibold text-slate-900 hover:text-brand-600"
                    >
                      {booking.event.name}
                    </Link>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {formatEventDateTime(booking.event.dateTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {booking.event.venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-500">
                        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                      <p className="text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>

                    {canCancel ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-rose-200 text-rose-700 hover:bg-rose-50"
                        leftIcon={<XCircle className="h-4 w-4" />}
                        onClick={() => setSelectedToCancel(booking)}
                      >
                        Cancel Booking
                      </Button>
                    ) : isConfirmed && eventStarted ? (
                      <span className="text-xs font-medium text-slate-400">
                        Event started — cancellation closed
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>Booked on {formatEventDateTime(booking.bookedAt)}</span>
                  {booking.cancelledAt && (
                    <span className="text-rose-700">
                      Cancelled on {formatEventDateTime(booking.cancelledAt)}
                    </span>
                  )}
                </div>
              </Card>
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
