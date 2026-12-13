import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EventMutationPayload } from '../api/eventsApi';
import { EventItem } from '../types/api';
import { toDateTimeLocalValue } from '../utils/format';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Modal } from './ui/Modal';
import { Select, TextArea } from './ui/Select';

const eventFormSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code must be at least 2 characters').max(40),
  name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(160),
  description: z.string().trim().max(5000).optional(),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  category: z.string().trim().min(2, 'Category is required'),
  dateTime: z.string().min(1, 'Date and time is required'),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Ticket price must be a valid number' })
    .min(0, 'Ticket price cannot be negative'),
  totalSeats: z.coerce
    .number({ invalid_type_error: 'Total seats must be a number' })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1'),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

const CATEGORY_OPTIONS = [
  { label: 'Concert', value: 'concert' },
  { label: 'Conference', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
  { label: 'Workshop', value: 'workshop' },
  { label: 'Comedy', value: 'comedy' },
];

interface AdminEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: EventMutationPayload) => Promise<void>;
  initialEvent?: EventItem | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
}

export function AdminEventModal({
  isOpen,
  onClose,
  onSubmit,
  initialEvent,
  isSubmitting,
  errorMessage,
}: AdminEventModalProps) {
  const isEditing = Boolean(initialEvent);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventCode: '',
      name: '',
      description: '',
      venue: '',
      category: 'concert',
      dateTime: '',
      ticketPrice: 50,
      totalSeats: 100,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    if (initialEvent) {
      reset({
        eventCode: initialEvent.eventCode,
        name: initialEvent.name,
        description: initialEvent.description,
        venue: initialEvent.venue,
        category: initialEvent.category.toLowerCase(),
        dateTime: toDateTimeLocalValue(initialEvent.dateTime),
        ticketPrice: initialEvent.ticketPrice,
        totalSeats: initialEvent.totalSeats,
      });
    } else {
      reset({
        eventCode: '',
        name: '',
        description: '',
        venue: '',
        category: 'concert',
        dateTime: '',
        ticketPrice: 50,
        totalSeats: 100,
      });
    }
  }, [isOpen, initialEvent, reset]);

  const handleFormSubmit = async (values: EventFormValues) => {
    await onSubmit({
      eventCode: values.eventCode,
      name: values.name,
      description: values.description ?? '',
      venue: values.venue,
      category: values.category,
      dateTime: new Date(values.dateTime).toISOString(),
      ticketPrice: values.ticketPrice,
      totalSeats: values.totalSeats,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Event' : 'Create New Event'}
      description={
        isEditing
          ? 'Update event metadata, pricing, or capacity.'
          : 'Publish a new event with unique event code and capacity.'
      }
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        {errorMessage && <Alert tone="error">{errorMessage}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Event Code"
            placeholder="e.g. CONF-2026"
            error={errors.eventCode?.message}
            {...register('eventCode')}
          />
          <Select
            label="Category"
            options={CATEGORY_OPTIONS}
            error={errors.category?.message}
            {...register('category')}
          />
        </div>

        <Input
          label="Event Name"
          placeholder="e.g. React Engineering Summit"
          error={errors.name?.message}
          {...register('name')}
        />

        <TextArea
          label="Description"
          rows={3}
          placeholder="Describe what attendees can expect..."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Venue"
            placeholder="e.g. Grand Convention Hall"
            error={errors.venue?.message}
            {...register('venue')}
          />
          <Input
            label="Date & Time"
            type="datetime-local"
            error={errors.dateTime?.message}
            {...register('dateTime')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Ticket Price (USD)"
            type="number"
            step="0.01"
            min="0"
            error={errors.ticketPrice?.message}
            {...register('ticketPrice')}
          />
          <Input
            label="Total Seats"
            type="number"
            step="1"
            min="1"
            error={errors.totalSeats?.message}
            {...register('totalSeats')}
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
