import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarX2, RotateCcw, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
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
      {/* Adaptive Light / Dark Gradient Hero */}
      <section className="hero-surface border-b border-indigo-100/90 dark:border-indigo-950/60 transition-colors duration-300">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/80 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-indigo-700 shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-white/10 dark:text-cyan-200">
              <Sparkles
                className="h-3.5 w-3.5 text-fuchsia-600 dark:text-fuchsia-300"
                aria-hidden="true"
              />
              Live Season • Interactive Seat Selection
            </span>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
              Discover upcoming events and reserve your seats{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 dark:from-cyan-300 dark:via-indigo-200 dark:to-fuchsia-300 bg-clip-text text-transparent">
                in seconds.
              </span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-indigo-100/85 sm:text-base">
              Browse concerts, tech summits, theatre premieres, and sporting finals with interactive
              venue seat maps and atomic PostgreSQL reservations.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-indigo-300"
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
                className="w-full rounded-xl border border-slate-200/90 bg-white/95 py-2.5 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-white/20 dark:bg-white/10 dark:text-white dark:placeholder:text-indigo-200/75 dark:backdrop-blur-md dark:focus:border-cyan-300 dark:focus:bg-white/15 dark:focus:ring-cyan-300/30 transition-all"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="md" className="px-6 py-2.5">
                Search
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                className="px-4 py-2.5"
                onClick={() => setShowFilters((prev) => !prev)}
                leftIcon={<SlidersHorizontal className="h-4 w-4" />}
              >
                Filters
              </Button>
            </div>
          </form>

          {/* Category Filter Pills */}
          <div
            className="mt-4 flex flex-wrap items-center gap-2"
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
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all duration-150 ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-indigo-500/25'
                      : 'border border-slate-200/90 bg-white/80 text-slate-700 hover:border-indigo-300 hover:bg-white hover:text-indigo-700 dark:border-white/15 dark:bg-white/10 dark:text-indigo-100 dark:hover:bg-white/20 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {showFilters && (
            <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-slate-900/85 sm:grid-cols-2 lg:grid-cols-5">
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
      <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-3 border-b border-slate-200/70 pb-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {hasFilters ? 'Filtered Upcoming Events' : 'Upcoming Events'}
            </h2>
            {data && (
              <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Showing {data.events.length} of {data.pagination.total} upcoming events
              </p>
            )}
          </div>

          <div className="flex items-end gap-3">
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
                className="h-80 animate-pulse rounded-2xl border border-white/80 bg-white/75 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/75"
              >
                <div className="h-10 w-24 rounded-xl bg-indigo-100/70 dark:bg-slate-800" />
                <div className="mt-4 h-6 w-3/4 rounded-lg bg-slate-200/80 dark:bg-slate-800" />
                <div className="mt-2 h-4 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="mt-6 h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="mt-14 h-9 w-full rounded-xl bg-indigo-100/70 dark:bg-slate-800" />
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
