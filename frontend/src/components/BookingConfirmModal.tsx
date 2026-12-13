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
  isLoading: boolean;
  errorMessage?: string | null;
}

export function BookingConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  event,
  tickets,
  isLoading,
  errorMessage,
}: BookingConfirmModalProps) {
  const total = event.ticketPrice * tickets;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Ticket Booking"
      description="Please review your ticket summary before confirming."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm">
          <div>
            <p className="font-semibold text-slate-900">{event.name}</p>
            <p className="text-xs text-slate-500">
              {formatEventDateTime(event.dateTime)} • {event.venue}
            </p>
          </div>
          <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>Ticket price</span>
              <span className="tabular-nums">{formatCurrency(event.ticketPrice)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Quantity</span>
              <span className="tabular-nums">{tickets}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total payable</span>
              <span className="text-base tabular-nums">{formatCurrency(total)}</span>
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
