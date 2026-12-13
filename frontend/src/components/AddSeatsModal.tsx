import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EventItem } from '../types/api';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';

const addSeatsFormSchema = z.object({
  seats: z.coerce
    .number({ invalid_type_error: 'Please enter a valid number of seats' })
    .int('Seats must be a whole number')
    .min(1, 'Add at least 1 seat')
    .max(100000, 'Cannot add more than 100,000 seats at once'),
});

type AddSeatsFormValues = z.infer<typeof addSeatsFormSchema>;

interface AddSeatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: EventItem | null;
  onSubmit: (eventId: string, seats: number) => Promise<void>;
  isSubmitting: boolean;
  errorMessage?: string | null;
}

export function AddSeatsModal({
  isOpen,
  onClose,
  event,
  onSubmit,
  isSubmitting,
  errorMessage,
}: AddSeatsModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<AddSeatsFormValues>({
    resolver: zodResolver(addSeatsFormSchema),
    defaultValues: { seats: 25 },
  });

  useEffect(() => {
    if (isOpen) {
      reset({ seats: 25 });
    }
  }, [isOpen, reset]);

  if (!event) return null;

  const additionalSeats = Number(watch('seats')) || 0;

  const handleFormSubmit = async (values: AddSeatsFormValues) => {
    await onSubmit(event.id, values.seats);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Event Seats"
      description={`Increase total and available seat capacity for "${event.name}".`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>Current available / total</span>
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              {event.availableSeats} / {event.totalSeats}
            </span>
          </div>
          {additionalSeats > 0 && Number.isInteger(additionalSeats) && (
            <div className="flex justify-between text-indigo-700 dark:text-indigo-300">
              <span>After adding {additionalSeats} seats</span>
              <span className="font-semibold tabular-nums">
                {event.availableSeats + additionalSeats} / {event.totalSeats + additionalSeats}
              </span>
            </div>
          )}
        </div>

        <Input
          label="Seats to Add"
          type="number"
          step="1"
          min="1"
          error={errors.seats?.message}
          {...register('seats')}
        />

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Add Seats
          </Button>
        </div>
      </form>
    </Modal>
  );
}
