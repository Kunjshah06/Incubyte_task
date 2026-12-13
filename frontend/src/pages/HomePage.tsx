import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarX2, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { eventsApi } from '../api/eventsApi';
import { EventCard } from '../components/EventCard';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { EmptyState, Pagination } from '../components/ui/Feedback';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { EventQueryParams } from '../types/api';
import { extractErrorMessage } from '../utils/format';

const CATEGORIES = [
  { label: 'All Events', value: '' },
  { label: 'Concert', value: 'concert' },
  { label: 'Conference', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
  { label: 'Workshop', value: 'workshop' },
  { label: 'Comedy', value: 'comedy' },
];

const SORT_OPTIONS = [
  { label: 'Soonest First', value: 'dateTime:asc' },
  { label: 'Latest First', value: 'dateTime:desc' },
  { label: 'Price: Low to High', value: 'ticketPrice:asc' },
  { label: 'Price: High to Low', value: 'ticketPrice:desc' },
  { label: 'Name: A to Z', value: 'name:asc' },
];

export function HomePage() {
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [venue, setVenue] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortOption, setSortOption] = useState('dateTime:asc');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const queryParams = useMemo<EventQueryParams>(() => {
    const [sortBy, sortOrder] = sortOption.split(':') as [
      EventQueryParams['sortBy'],
      EventQueryParams['sortOrder'],
    ];
    return {
      page,
      limit: 9,
      sortBy,
      sortOrder,
      q: submittedSearch || undefined,
      category: category || undefined,
      venue: venue.trim() || undefined,
      minPrice: minPrice !== '' ? Number(minPrice) : undefined,
      maxPrice: maxPrice !== '' ? Number(maxPrice) : undefined,
      startDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
      endDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : undefined,
    };
  }, [page, sortOption, submittedSearch, category, venue, minPrice, maxPrice, startDate, endDate]);

  const hasFilters = Boolean(
    submittedSearch || category || venue || minPrice || maxPrice || startDate || endDate,
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['events', queryParams],
    queryFn: () => (hasFilters ? eventsApi.search(queryParams) : eventsApi.list(queryParams)),
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedSearch(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSubmittedSearch('');
    setCategory('');
    setVenue('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    setSortOption('dateTime:asc');
    setPage(1);
  };

  return (
    <div>
      {/* Editorial Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">
              Live Experiences & Instant Reservations
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              Discover upcoming events and book verified seats in seconds.
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Browse concerts, tech summits, theatre premieres, and sporting finals with real-time
              seat inventory and guaranteed atomic reservations.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (e.target.value === '') {
                    setSubmittedSearch('');
                    setPage(1);
                  }
                }}
                placeholder="Search by event name, venue, or event code..."
                aria-label="Search events"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="lg">
                Search
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setShowFilters((prev) => !prev)}
                leftIcon={<SlidersHorizontal className="h-4 w-4" />}
              >
                Filters
              </Button>
            </div>
          </form>

          {/* Category Filter Pills */}
          <div
            className="mt-6 flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Categories"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat.value;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setCategory(cat.value);
                    setPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {showFilters && (
            <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <Input
                label="Venue"
                placeholder="e.g. Arena, Hall..."
                value={venue}
                onChange={(e) => {
                  setVenue(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="Min Price ($)"
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="Max Price ($)"
                type="number"
                min="0"
                step="1"
                placeholder="500"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="From Date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="To Date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Events Listing */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {hasFilters ? 'Filtered Upcoming Events' : 'Upcoming Events'}
            </h2>
            {data && (
              <p className="text-sm text-slate-500 tabular-nums">
                Showing {data.events.length} of {data.pagination.total} upcoming events
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset
              </Button>
            )}
            <div className="w-48">
              <Select
                label="Sort by"
                aria-label="Sort events"
                options={SORT_OPTIONS}
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {isError && (
          <Alert tone="error" title="Could not load events">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{extractErrorMessage(error, 'Failed to fetch upcoming events.')}</span>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          </Alert>
        )}

        {isLoading ? (
          <div
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            aria-label="Loading events"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="h-10 w-24 rounded-lg bg-slate-200" />
                <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
                <div className="mt-2 h-4 w-full rounded bg-slate-100" />
                <div className="mt-6 h-4 w-1/2 rounded bg-slate-100" />
                <div className="mt-10 h-9 w-full rounded-lg bg-slate-200" />
              </div>
            ))}
          </div>
        ) : data && data.events.length === 0 ? (
          <EmptyState
            icon={<CalendarX2 className="h-6 w-6" />}
            title="No matching upcoming events"
            description="Try adjusting your search keywords, category, or price and date range filters."
            action={
              hasFilters ? (
                <Button variant="outline" onClick={handleResetFilters}>
                  Clear all filters
                </Button>
              ) : undefined
            }
          />
        ) : data ? (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <div className="mt-8">
              <Pagination pagination={data.pagination} onPageChange={setPage} />
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
