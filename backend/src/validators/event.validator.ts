import { z } from 'zod';

const isoDateString = z
  .string({ required_error: 'Date and time is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Please provide a valid date and time',
  })
  .transform((val) => new Date(val));

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

const baseEventFields = {
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(40, 'Event code must be at most 40 characters'),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(160, 'Event name must be at most 160 characters'),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must be at most 5000 characters')
    .optional()
    .default(''),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(200, 'Venue must be at most 200 characters'),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(60, 'Category must be at most 60 characters'),
  dateTime: isoDateString,
  ticketPrice: z
    .number({
      required_error: 'Ticket price is required',
      invalid_type_error: 'Ticket price must be a valid number',
    })
    .finite('Ticket price must be a finite number')
    .min(0, 'Ticket price cannot be negative')
    .max(1000000, 'Ticket price exceeds maximum limit')
    .transform((val) => Math.round(val * 100) / 100),
  totalSeats: z
    .number({
      required_error: 'Total seats is required',
      invalid_type_error: 'Total seats must be an integer',
    })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1')
    .max(1000000, 'Total seats exceeds maximum limit'),
  availableSeats: z
    .number({ invalid_type_error: 'Available seats must be an integer' })
    .int('Available seats must be a whole number')
    .min(0, 'Available seats cannot be negative')
    .optional(),
};

export const createEventSchema = z.object(baseEventFields).superRefine((data, ctx) => {
  if (data.availableSeats !== undefined && data.availableSeats > data.totalSeats) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['availableSeats'],
      message: 'Available seats cannot exceed total seats',
    });
  }
});

export const updateEventSchema = z
  .object({
    eventCode: baseEventFields.eventCode.optional(),
    name: baseEventFields.name.optional(),
    description: z.string().trim().max(5000).optional(),
    venue: baseEventFields.venue.optional(),
    category: baseEventFields.category.optional(),
    dateTime: isoDateString.optional(),
    ticketPrice: baseEventFields.ticketPrice.optional(),
    totalSeats: baseEventFields.totalSeats.optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided for update',
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Seat count is required',
      invalid_type_error: 'Seats must be an integer',
    })
    .int('Seats must be a whole number')
    .min(1, 'Seats to add must be at least 1')
    .max(100000, 'Cannot add more than 100,000 seats at once'),
});

const optionalDateParam = z
  .string()
  .optional()
  .refine((val) => val === undefined || !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date filter format',
  })
  .transform((val) => (val === undefined ? undefined : new Date(val)));

const optionalPriceParam = z
  .string()
  .optional()
  .transform((val) => (val === undefined || val === '' ? undefined : Number(val)))
  .refine((val) => val === undefined || (Number.isFinite(val) && val >= 0), {
    message: 'Price filter must be a non-negative number',
  });

export const eventQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
    sortBy: z
      .enum(['dateTime', 'ticketPrice', 'name', 'availableSeats', 'createdAt'])
      .default('dateTime'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
    q: z.string().trim().max(200).optional(),
    search: z.string().trim().max(200).optional(),
    name: z.string().trim().max(200).optional(),
    venue: z.string().trim().max(200).optional(),
    category: z.string().trim().max(60).optional(),
    startDate: optionalDateParam,
    endDate: optionalDateParam,
    minPrice: optionalPriceParam,
    maxPrice: optionalPriceParam,
    includePast: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;
