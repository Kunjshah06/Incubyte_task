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
    <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-[0_2px_8px_rgba(20,20,19,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_12px_28px_rgba(20,20,19,0.08)]">
      {/* Category Accent Strip */}
      <div className={`h-1.5 w-full ${visual.accentBar}`} aria-hidden="true" />

      {/* Main Ticket Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Calendar Stub */}
            <div className="flex h-13 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-stone-200 bg-canvas px-2 py-1.5 text-center">
              <span className="font-mono text-[10px] font-semibold tracking-wider text-brand-600">
                {month}
              </span>
              <span className="text-lg font-bold leading-none text-ink tabular-nums">{day}</span>
            </div>

            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${visual.badgeClass}`}
              >
                <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                {event.category}
              </span>
              <p className="font-mono text-[11px] font-medium text-stone-400">{event.eventCode}</p>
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
          <h3 className="font-display text-xl font-semibold leading-snug text-ink transition-colors group-hover:text-brand-600">
            {event.name}
          </h3>
        </Link>

        {event.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-stone-600">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-xs font-medium text-stone-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
            <dd>{formatEventDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
            <dd className="truncate">{event.venue}</dd>
          </div>
        </dl>

        {/* Availability Meter */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between text-[11px] text-stone-500">
            <span>Availability</span>
            <span className="font-mono tabular-nums">
              {event.availableSeats}/{event.totalSeats}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full transition-all ${
                soldOut
                  ? 'bg-rose-400'
                  : event.availableSeats <= 10
                    ? 'bg-amber-500'
                    : visual.accentBar
              }`}
              style={{ width: `${remainingRatio}%` }}
            />
          </div>
        </div>
      </div>

      {/* Perforated Ticket Stub Divider with Side Notches */}
      <div className="relative flex items-center" aria-hidden="true">
        <span className=" -ml-2.5 h-5 w-5 rounded-full border border-stone-200/90 bg-canvas" />
        <div className="flex-1 border-t-2 border-dashed border-stone-200" />
        <span className="-mr-2.5 h-5 w-5 rounded-full border border-stone-200/90 bg-canvas" />
      </div>

      {/* Ticket Stub Footer */}
      <div className="flex items-center justify-between bg-[#FCFBF8] px-5 py-3.5">
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-wider text-stone-400">
            Admit One
          </span>
          <p className="text-lg font-bold text-ink tabular-nums">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <Button
          variant={bookingDisabled ? 'outline' : 'secondary'}
          size="sm"
          disabled={bookingDisabled}
          onClick={() => navigate(`/events/${event.id}`)}
          leftIcon={<Ticket className="h-4 w-4" />}
        >
          {past ? 'Event Ended' : soldOut ? 'Sold Out' : 'Book'}
        </Button>
      </div>
    </article>
  );
}
