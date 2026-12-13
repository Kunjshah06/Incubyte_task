import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Crown,
  MapPin,
  Sparkles,
  Ticket,
  Trash2,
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
import { buildVenueSections, saveBookingSeatLabels, SeatNode } from '../utils/seatLayout';

export function SeatSelectionPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);
  const [confirmedSeats, setConfirmedSeats] = useState<string[]>([]);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id!),
    enabled: Boolean(id),
  });

  const event = data?.event;

  const sections = useMemo(() => {
    if (!event) return [];
    return buildVenueSections(event.id, event.totalSeats, event.availableSeats);
  }, [event]);

  const seatLookup = useMemo(() => {
    const map = new Map<string, SeatNode>();
    for (const section of sections) {
      for (const row of section.rows) {
        for (const seat of row.seats) {
          map.set(seat.id, seat);
        }
      }
    }
    return map;
  }, [sections]);

  useEffect(() => {
    setSelectedIds((prev) =>
      prev.filter((seatId) => seatLookup.get(seatId)?.status === 'AVAILABLE'),
    );
  }, [seatLookup]);

  const bookMutation = useMutation({
    mutationFn: (tickets: number) => bookingsApi.book(id!, tickets),
    onSuccess: (result) => {
      const bookedSeats = [...selectedIds];
      saveBookingSeatLabels(result.booking.id, bookedSeats);
      setConfirmedBooking(result.booking);
      setConfirmedSeats(bookedSeats);
      setSelectedIds([]);
      setConfirmOpen(false);
      setBookingError(null);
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
    return <LoadingScreen label="Loading interactive seat map..." />;
  }

  if (isError || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Alert tone="error" title="Seat map unavailable">
          {extractErrorMessage(error, 'We could not load this event seat layout.')}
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

  const visual = getCategoryVisual(event.category);
  const soldOut = event.availableSeats <= 0;
  const past = isEventPast(event.dateTime);
  const bookingClosed = soldOut || past;
  const activeSection = sections[activeSectionIndex] ?? sections[0];
  const totalAmount = selectedIds.length * event.ticketPrice;
  const canSubmitBooking = isAuthenticated && !bookingClosed && selectedIds.length > 0;

  const toggleSeat = (seat: SeatNode) => {
    if (seat.status === 'OCCUPIED' || bookingClosed) return;
    setSelectedIds((prev) =>
      prev.includes(seat.id) ? prev.filter((item) => item !== seat.id) : [...prev, seat.id],
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to={`/events/${event.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to event details
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand" className="font-mono">
            {event.eventCode}
          </Badge>
          {past ? (
            <Badge tone="neutral">Event Started</Badge>
          ) : soldOut ? (
            <Badge tone="danger">Sold Out</Badge>
          ) : (
            <Badge tone="success" className="tabular-nums">
              {event.availableSeats} / {event.totalSeats} seats open
            </Badge>
          )}
        </div>
      </div>

      {/* Hero Event Strip */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-indigo-100/90 hero-surface p-6 text-slate-900 shadow-lg dark:border-white/15 dark:text-white">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/80 px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-700 dark:border-white/15 dark:bg-white/10 dark:text-indigo-200">
              <Sparkles className="h-3 w-3 text-fuchsia-600 dark:text-fuchsia-300" />
              Interactive Seat Selection
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {event.name}
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600 dark:text-indigo-100/90">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-indigo-600 dark:text-cyan-300" />
                {formatEventDateTime(event.dateTime)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-300" />
                {event.venue}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200/80 bg-white/85 px-4 py-3 text-left shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-white/10 md:text-right">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:text-indigo-200">
              Ticket Price
            </span>
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>
        </div>
      </div>

      {confirmedBooking && (
        <Alert tone="success" title="Booking confirmed!" className="mt-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Confirmed <strong>{confirmedBooking.tickets}</strong>{' '}
              {confirmedBooking.tickets === 1 ? 'seat' : 'seats'} (
              <span className="font-mono font-semibold">{confirmedSeats.join(', ')}</span>) for{' '}
              <strong>{formatCurrency(confirmedBooking.totalPrice)}</strong> — Booking ID:{' '}
              <code className="font-mono text-xs">{confirmedBooking.id}</code>.
            </span>
            <Link
              to="/my-bookings"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              <CheckCircle2 className="h-4 w-4" />
              View My Bookings
            </Link>
          </div>
        </Alert>
      )}

      {past && (
        <Alert tone="error" className="mt-6">
          This event has already started. Seat selection and booking are closed.
        </Alert>
      )}
      {!past && soldOut && (
        <Alert tone="error" className="mt-6">
          All seats for this event are currently occupied.
        </Alert>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Interactive Seat Map Canvas */}
        <div className="lg:col-span-2">
          <Card className="p-5 sm:p-7">
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-slate-800"
              aria-label="Seat status legend"
            >
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-md border-2 border-emerald-500 bg-emerald-500/15 dark:bg-emerald-500/25" />
                  Available
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-md border-2 border-amber-500 bg-amber-400/25" />
                  Premium / VIP
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-md bg-gradient-to-br from-indigo-600 to-purple-600 shadow-sm" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-md border border-rose-300 bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/20" />
                  Occupied
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                Click available seats to select
              </span>
            </div>

            {sections.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Venue sections">
                {sections.map((section, idx) => {
                  const active = idx === activeSectionIndex;
                  return (
                    <button
                      key={section.name}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveSectionIndex(idx)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {section.name}{' '}
                      <span className="ml-1 font-mono opacity-80">
                        ({section.availableCount}/{section.totalCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Stage / Screen Indicator */}
            <div className="mt-6 flex flex-col items-center">
              <div className="h-2.5 w-4/5 max-w-md rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-cyan-400 shadow-[0_6px_20px_rgba(99,102,241,0.35)]" />
              <div className="mt-2 rounded-b-xl border border-t-0 border-indigo-100 bg-indigo-50/60 px-6 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                {visual.stageLabel}
              </div>
            </div>

            {/* Responsive Seat Rows */}
            {activeSection && (
              <div className="mt-7 overflow-x-auto pb-2">
                <div className="mx-auto flex min-w-max flex-col gap-2.5 px-2">
                  {activeSection.rows.map((row) => {
                    const midpoint = Math.ceil(row.seats.length / 2);
                    const leftSeats = row.seats.slice(0, midpoint);
                    const rightSeats = row.seats.slice(midpoint);

                    const renderSeatButton = (seat: SeatNode) => {
                      const isOccupied = seat.status === 'OCCUPIED';
                      const isSelected = selectedIds.includes(seat.id);
                      const isVip = seat.tier === 'VIP';

                      let seatStyle =
                        'border-emerald-400 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 hover:scale-105 dark:border-emerald-500/70 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500 dark:hover:text-white';

                      if (isOccupied) {
                        seatStyle =
                          'border-rose-200 bg-rose-100/80 text-rose-400 cursor-not-allowed opacity-75 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-400/60';
                      } else if (isSelected) {
                        seatStyle = `bg-gradient-to-br from-indigo-600 to-purple-600 border-indigo-600 text-white shadow-md shadow-indigo-500/30 scale-105 ${
                          isVip
                            ? 'ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-slate-900'
                            : ''
                        }`;
                      } else if (isVip) {
                        seatStyle =
                          'border-amber-400 bg-amber-400/20 text-amber-900 hover:bg-amber-500 hover:text-white hover:border-amber-500 hover:scale-105 dark:border-amber-400/70 dark:bg-amber-400/20 dark:text-amber-300 dark:hover:bg-amber-500 dark:hover:text-slate-950';
                      }

                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={isOccupied || bookingClosed}
                          aria-pressed={isSelected}
                          aria-label={`Seat ${seat.id}${isVip ? ' Premium VIP' : ''} ${
                            isOccupied ? 'Occupied' : isSelected ? 'Selected' : 'Available'
                          }`}
                          onClick={() => toggleSeat(seat)}
                          className={`relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-2 font-mono text-xs font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${seatStyle}`}
                        >
                          {seat.id}
                          {isVip && !isOccupied && !isSelected && (
                            <Crown
                              className="absolute -right-1 -top-1.5 h-3 w-3 text-amber-500 dark:text-amber-300"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    };

                    return (
                      <div key={row.rowLabel} className="flex items-center justify-center gap-2">
                        <span className="w-7 text-right font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                          {row.rowLabel}
                        </span>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {leftSeats.map(renderSeatButton)}
                        </div>
                        <div className="w-5 sm:w-8" aria-hidden="true" />
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {rightSeats.map(renderSeatButton)}
                        </div>
                        <span className="w-7 text-left font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                          {row.rowLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
              Seat map reflects live PostgreSQL availability ({event.availableSeats} open of{' '}
              {event.totalSeats} total). Front rows marked with a crown indicate prime stage-front
              VIP seating.
            </p>
          </Card>
        </div>

        {/* Sticky Booking Summary Panel */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24 overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-4 text-white">
              <p className="font-mono text-[10px] uppercase tracking-widest text-indigo-100">
                Booking Summary
              </p>
              <div className="mt-1 flex items-baseline justify-between">
                <h2 className="font-display text-xl font-bold">Your Selected Seats</h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums">
                  {selectedIds.length} selected
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {selectedIds.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
                  <Ticket className="mx-auto h-7 w-7 text-indigo-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No seats selected yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Tap any green or gold seat on the map to build your reservation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Seat Breakdown
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear all
                    </button>
                  </div>

                  <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {selectedIds.map((seatId) => {
                      const seat = seatLookup.get(seatId);
                      const isVip = seat?.tier === 'VIP';
                      return (
                        <li
                          key={seatId}
                          className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-sm dark:border-indigo-500/25 dark:bg-indigo-500/10"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
                              {seatId}
                            </span>
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                              {isVip ? 'VIP Front Row' : 'Standard Seat'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                              {formatCurrency(event.ticketPrice)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove seat ${seatId}`}
                              onClick={() =>
                                setSelectedIds((prev) => prev.filter((item) => item !== seatId))
                              }
                              className="rounded p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              ×
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Selected seats</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {selectedIds.length}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Price per ticket</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(event.ticketPrice)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                  <span>Total Amount</span>
                  <span className="font-display text-xl text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>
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
                  to confirm and lock your selected seats.
                </Alert>
              )}

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={!canSubmitBooking}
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
                      ? 'Log in to Confirm Booking'
                      : selectedIds.length === 0
                        ? 'Select Seats to Continue'
                        : `Confirm Booking (${selectedIds.length})`}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <BookingConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => bookMutation.mutate(selectedIds.length)}
        event={event}
        tickets={selectedIds.length}
        selectedSeats={selectedIds}
        isLoading={bookMutation.isPending}
        errorMessage={bookingError}
      />
    </div>
  );
}
