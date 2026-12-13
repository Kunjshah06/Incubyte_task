import { Link, useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types/api';
import { getCategoryVisual } from '../utils/categoryTheme';
import { formatCurrency, formatEventDateTime, formatMonthDay, isEventPast } from '../utils/format';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';

export function EventCard({ event }: { event: EventItem }) {
  const navigate = useNavigate();
  const soldOut = event.availableSeats <= 0;
  const past = isEventPast(event.dateTime);
  const bookingDisabled = soldOut || past;
  const { month, day } = formatMonthDay(event.dateTime);
  const visual = getCategoryVisual(event.category);
  const CategoryIcon = visual.Icon;

  const remainingRatio =
    event.totalSeats > 0
      ? Math.max(0, Math.min(100, Math.round((event.availableSeats / event.totalSeats) * 100)))
      : 0;

  return (
    <article
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/80 bg-white/85 backdrop-blur-md shadow-[0_8px_24px_rgba(15,23,42,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200/80 hover:shadow-xl dark:border-white/10 dark:bg-slate-900/75 dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] dark:hover:border-indigo-400/40 ${visual.glowTint}`}
    >
      {/* Multi-stop Category Gradient Accent */}
      <div className={`h-1.5 w-full ${visual.gradientBar}`} aria-hidden="true" />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Calendar Stub */}
            <div className="flex h-13 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-indigo-100 bg-gradient-to-b from-indigo-50/90 to-white px-2 py-1.5 text-center shadow-sm dark:border-indigo-400/20 dark:from-indigo-500/20 dark:to-slate-900">
              <span className="font-mono text-[10px] font-bold tracking-wider text-indigo-600 dark:text-indigo-300">
                {month}
              </span>
              <span className="font-display text-lg font-bold leading-none text-slate-900 dark:text-white tabular-nums">
                {day}
              </span>
            </div>

            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${visual.badgeClass}`}
              >
                <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                {event.category}
              </span>
              <p className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {event.eventCode}
              </p>
            </div>
          </div>

          {past ? (
            <Badge tone="neutral">Started</Badge>
          ) : soldOut ? (
            <Badge tone="danger">Sold Out</Badge>
          ) : event.availableSeats <= 10 ? (
            <Badge tone="warning" className="tabular-nums">
              Only {event.availableSeats} left
            </Badge>
          ) : (
            <Badge tone="success" className="tabular-nums">
              {event.availableSeats} seats left
            </Badge>
          )}
        </div>

        <Link to={`/events/${event.id}`} className="mt-4 block">
          <h3 className="font-display text-xl font-bold leading-snug text-slate-900 dark:text-white transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
            {event.name}
          </h3>
        </Link>

        {event.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Calendar
              className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400"
              aria-hidden="true"
            />
            <dd>{formatEventDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-fuchsia-500 dark:text-fuchsia-400"
              aria-hidden="true"
            />
            <dd className="truncate">{event.venue}</dd>
          </div>
        </dl>

        {/* Availability Meter */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Availability</span>
            <span className="font-mono tabular-nums">
              {event.availableSeats}/{event.totalSeats}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                soldOut
                  ? 'bg-rose-400'
                  : event.availableSeats <= 10
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : visual.gradientBar
              }`}
              style={{ width: `${remainingRatio}%` }}
            />
          </div>
        </div>
      </div>

      {/* Subtle Perforated Ticket Divider */}
      <div className="relative flex items-center" aria-hidden="true">
        <span className="-ml-2.5 h-5 w-5 rounded-full border border-slate-200/70 bg-canvas dark:border-white/10 dark:bg-[#070B19]" />
        <div className="flex-1 border-t border-dashed border-slate-200 dark:border-slate-700/80" />
        <span className="-mr-2.5 h-5 w-5 rounded-full border border-slate-200/70 bg-canvas dark:border-white/10 dark:bg-[#070B19]" />
      </div>

      {/* Footer CTA */}
      <div className="flex items-center justify-between bg-gradient-to-r from-slate-50/70 to-indigo-50/40 px-5 py-3.5 dark:from-slate-900/90 dark:to-indigo-950/50">
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Per Ticket
          </span>
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <Button
          variant={bookingDisabled ? 'outline' : 'primary'}
          size="sm"
          disabled={bookingDisabled}
          onClick={() => navigate(`/events/${event.id}/seats`)}
          leftIcon={<Ticket className="h-4 w-4" />}
        >
          {past ? 'Event Ended' : soldOut ? 'Sold Out' : 'Book Now'}
        </Button>
      </div>
    </article>
  );
}
