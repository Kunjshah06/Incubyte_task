import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { eventController } from '../controllers/event.controller';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { bookTicketsSchema } from '../validators/booking.validator';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  eventQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

const router = Router();

router.get('/search', optionalAuthenticate, validateQuery(eventQuerySchema), eventController.list);
router.get('/stats', authenticate, authorize('ADMIN'), eventController.stats);
router.get('/', optionalAuthenticate, validateQuery(eventQuerySchema), eventController.list);
router.get('/:id', validateParams(eventIdParamSchema), eventController.getById);

router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validateBody(createEventSchema),
  eventController.create,
);
router.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(updateEventSchema),
  eventController.update,
);
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  eventController.remove,
);
router.post(
  '/:id/add-seats',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(addSeatsSchema),
  eventController.addSeats,
);
router.post(
  '/:id/book',
  authenticate,
  validateParams(eventIdParamSchema),
  validateBody(bookTicketsSchema),
  bookingController.book,
);

export default router;
