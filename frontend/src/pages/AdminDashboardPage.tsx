import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, Calendar, Edit3, Plus, Search, TicketCheck, Trash2, Users } from 'lucide-react';
import { EventMutationPayload, eventsApi } from '../api/eventsApi';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { AdminEventModal } from '../components/AdminEventModal';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, LoadingScreen, Pagination } from '../components/ui/Feedback';
import { Select } from '../components/ui/Select';
import { EventItem } from '../types/api';
import { getCategoryVisual } from '../utils/categoryTheme';
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDateTime,
  isEventPast,
} from '../utils/format';

const CATEGORY_FILTER_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Concert', value: 'concert' },
  { label: 'Conference', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
  { label: 'Workshop', value: 'workshop' },
  { label: 'Comedy', value: 'comedy' },
];

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [includePast, setIncludePast] = useState(true);
  const [page, setPage] = useState(1);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);

  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      limit: 10,
      sortBy: 'dateTime' as const,
      sortOrder: 'asc' as const,
      q: search.trim() || undefined,
      category: category || undefined,
      includePast,
    }),
    [page, search, category, includePast],
  );

  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => eventsApi.getStats(),
  });

  const eventsQuery = useQuery({
    queryKey: ['admin-events', queryParams],
    queryFn: () => eventsApi.list(queryParams),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-events'] });
    void queryClient.invalidateQueries({ queryKey: ['events'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    void queryClient.invalidateQueries({ queryKey: ['event'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: EventMutationPayload) => eventsApi.create(payload),
    onSuccess: (res) => {
      setEventModalOpen(false);
      setModalError(null);
      setBannerError(null);
      setBannerSuccess(`Created event "${res.event.name}" (${res.event.eventCode}).`);
      invalidateAll();
    },
    onError: (err) => {
      setModalError(extractErrorMessage(err, 'Failed to create event.'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<EventMutationPayload> }) =>
      eventsApi.update(id, payload),
    onSuccess: (res) => {
      setEventModalOpen(false);
      setEditingEvent(null);
      setModalError(null);
      setBannerError(null);
      setBannerSuccess(`Updated event "${res.event.name}".`);
      invalidateAll();
    },
    onError: (err) => {
      setModalError(extractErrorMessage(err, 'Failed to update event.'));
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => eventsApi.addSeats(id, seats),
    onSuccess: (res) => {
      setSeatsEvent(null);
      setModalError(null);
      setBannerError(null);
      setBannerSuccess(
        `Updated capacity for "${res.event.name}" to ${res.event.availableSeats} / ${res.event.totalSeats} seats.`,
      );
      invalidateAll();
    },
    onError: (err) => {
      setModalError(extractErrorMessage(err, 'Failed to add seats.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eventsApi.remove(id),
    onSuccess: () => {
      const name = deletingEvent?.name ?? 'Event';
      setDeletingEvent(null);
      setBannerError(null);
      setBannerSuccess(`Deleted "${name}" permanently.`);
      invalidateAll();
    },
    onError: (err) => {
      setDeletingEvent(null);
      setBannerSuccess(null);
      setBannerError(extractErrorMessage(err, 'Could not delete event.'));
    },
  });

  const stats = statsQuery.data?.stats;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-6 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Control Center
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage event catalog, monitor seat inventory, and adjust capacities safely.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            setEditingEvent(null);
            setModalError(null);
            setEventModalOpen(true);
          }}
        >
          Create Event
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-indigo-500 to-blue-500" aria-hidden="true" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Events
              </span>
              <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats ? stats.totalEvents : '—'}
            </p>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" aria-hidden="true" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Upcoming Events
              </span>
              <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats ? stats.upcomingEvents : '—'}
            </p>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div
            className="h-1.5 bg-gradient-to-r from-violet-500 to-fuchsia-500"
            aria-hidden="true"
          />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Confirmed Bookings
              </span>
              <TicketCheck className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats ? stats.totalConfirmedBookings : '—'}
            </p>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-amber-500 to-orange-500" aria-hidden="true" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Available Seats
              </span>
              <Armchair className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats ? `${stats.availableSeats} / ${stats.totalSeats}` : '—'}
            </p>
          </div>
        </Card>
      </div>

      {bannerSuccess && (
        <Alert tone="success" className="mt-6">
          {bannerSuccess}
        </Alert>
      )}
      {bannerError && (
        <Alert tone="error" className="mt-6">
          {bannerError}
        </Alert>
      )}

      {/* Search & Filter Toolbar */}
      <Card className="mt-6 p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="admin-event-search"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Search Events
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-event-search"
                  type="search"
                  placeholder="Filter by name, code, or venue..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white/95 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="w-full sm:w-48">
              <Select
                label="Category"
                options={CATEGORY_FILTER_OPTIONS}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includePast}
              onChange={(e) => {
                setIncludePast(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600"
            />
            Include past events
          </label>
        </div>
      </Card>

      {/* Events Management Table */}
      <div className="mt-6">
        {eventsQuery.isLoading ? (
          <LoadingScreen label="Loading event catalog..." />
        ) : eventsQuery.isError ? (
          <Alert tone="error">
            {extractErrorMessage(eventsQuery.error, 'Could not load events.')}
          </Alert>
        ) : !eventsQuery.data || eventsQuery.data.events.length === 0 ? (
          <EmptyState
            title="No events found"
            description="Create your first event or clear your search filters."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  setEditingEvent(null);
                  setModalError(null);
                  setEventModalOpen(true);
                }}
              >
                Create Event
              </Button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
                <thead className="bg-slate-50/90 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900/90 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Schedule</th>
                    <th className="px-5 py-3.5">Price</th>
                    <th className="px-5 py-3.5">Seats</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white/80 dark:divide-slate-800/70 dark:bg-slate-900/50">
                  {eventsQuery.data.events.map((evt) => {
                    const past = isEventPast(evt.dateTime);
                    const visual = getCategoryVisual(evt.category);
                    return (
                      <tr
                        key={evt.id}
                        className="hover:bg-indigo-50/35 dark:hover:bg-indigo-500/10 transition-colors"
                      >
                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {evt.name}
                          </div>
                          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {evt.eventCode} • {evt.venue}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${visual.badgeClass}`}
                          >
                            {evt.category}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          <div>{formatEventDateTime(evt.dateTime)}</div>
                          {past && (
                            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                              Past event
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(evt.ticketPrice)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {evt.availableSeats}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">
                            {' '}
                            / {evt.totalSeats}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setModalError(null);
                                setSeatsEvent(evt);
                              }}
                              leftIcon={<Plus className="h-3.5 w-3.5" />}
                            >
                              Seats
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setModalError(null);
                                setEditingEvent(evt);
                                setEventModalOpen(true);
                              }}
                              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                              onClick={() => setDeletingEvent(evt)}
                              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 pb-4">
              <Pagination pagination={eventsQuery.data.pagination} onPageChange={setPage} />
            </div>
          </Card>
        )}
      </div>

      <AdminEventModal
        isOpen={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
          setModalError(null);
        }}
        initialEvent={editingEvent}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        errorMessage={modalError}
        onSubmit={async (payload) => {
          if (editingEvent) {
            await updateMutation.mutateAsync({ id: editingEvent.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
        }}
      />

      <AddSeatsModal
        isOpen={Boolean(seatsEvent)}
        onClose={() => {
          setSeatsEvent(null);
          setModalError(null);
        }}
        event={seatsEvent}
        isSubmitting={addSeatsMutation.isPending}
        errorMessage={modalError}
        onSubmit={async (id, seats) => {
          await addSeatsMutation.mutateAsync({ id, seats });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        onConfirm={() => {
          if (deletingEvent) {
            deleteMutation.mutate(deletingEvent.id);
          }
        }}
        title="Delete Event"
        description={
          deletingEvent
            ? `Are you sure you want to delete "${deletingEvent.name}" (${deletingEvent.eventCode})? Events with existing bookings cannot be deleted to preserve booking history.`
            : ''
        }
        confirmLabel="Delete Event"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
