import { Link, useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types/api';
import { formatCurrency, formatEventDateTime, formatMonthDay, isEventPast } from '../utils/format';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

export function EventCard({ event }: { event: EventItem }) {
  const navigate = useNavigate();
  const soldOut = event.availableSeats <= 0;
  const past = isEventPast(event.dateTime);
  const bookingDisabled = soldOut || past;
  const { month, day } = formatMonthDay(event.dateTime);

  return (
    <Card className="flex h-full flex-col justify-between p-5 transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-center">
              <span className="text-[10px] font-bold tracking-wider text-brand-600">{month}</span>
              <span className="text-base font-bold leading-tight text-slate-900 tabular-nums">
                {day}
              </span>
            </div>
            <div className="space-y-1">
              <Badge tone="brand" className="capitalize">
                {event.category}
              </Badge>
              <p className="text-xs font-medium text-slate-400">{event.eventCode}</p>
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

        <Link to={`/events/${event.id}`} className="mt-4 block group">
          <h3 className="text-lg font-semibold leading-snug text-slate-900 group-hover:text-brand-600 transition-colors">
            {event.name}
          </h3>
        </Link>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{event.description}</p>
        )}

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{formatEventDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd className="truncate">{event.venue}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="text-xs text-slate-500">From</span>
          <p className="text-lg font-bold text-slate-900 tabular-nums">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <Button
          variant={bookingDisabled ? 'outline' : 'primary'}
          size="sm"
          disabled={bookingDisabled}
          onClick={() => navigate(`/events/${event.id}`)}
          leftIcon={<Ticket className="h-4 w-4" />}
        >
          {past ? 'Event Ended' : soldOut ? 'Sold Out' : 'Book'}
        </Button>
      </div>
    </Card>
  );
}
