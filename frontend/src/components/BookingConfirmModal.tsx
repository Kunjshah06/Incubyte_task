import { EventItem } from '../types/api';
import { formatCurrency, formatEventDateTime } from '../utils/format';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

interface BookingConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  event: EventItem;
  tickets: number;
  selectedSeats?: string[];
  isLoading: boolean;
  errorMessage?: string | null;
}

export function BookingConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  event,
  tickets,
  selectedSeats,
  isLoading,
  errorMessage,
}: BookingConfirmModalProps) {
  const total = event.ticketPrice * tickets;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Ticket Booking"
      description="Please review your seat summary before completing your reservation."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-4 space-y-2.5 text-sm dark:border-indigo-500/20 dark:from-slate-800/70 dark:to-indigo-950/50">
          <div>
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">
              {event.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatEventDateTime(event.dateTime)} • {event.venue}
            </p>
          </div>
          {selectedSeats && selectedSeats.length > 0 && (
            <div className="border-t border-indigo-100/80 pt-2.5 dark:border-slate-700">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Selected Seats
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {selectedSeats.map((seat) => (
                  <span
                    key={seat}
                    className="rounded-lg bg-indigo-600/10 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                  >
                    {seat}
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="border-t border-indigo-100/80 pt-2.5 space-y-1.5 dark:border-slate-700">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Ticket price</span>
              <span className="tabular-nums">{formatCurrency(event.ticketPrice)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Quantity</span>
              <span className="tabular-nums">{tickets}</span>
            </div>
            <div className="flex justify-between border-t border-indigo-100/80 pt-2 font-bold text-slate-900 dark:border-slate-700 dark:text-white">
              <span>Total payable</span>
              <span className="text-base text-indigo-700 dark:text-indigo-300 tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} isLoading={isLoading}>
            Confirm Booking
          </Button>
        </div>
      </div>
    </Modal>
  );
}
