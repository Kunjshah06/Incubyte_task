import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth';
import { validateParams } from '../middleware/validate';
import { bookingIdParamSchema } from '../validators/booking.validator';

const router = Router();

router.get('/me', authenticate, bookingController.myBookings);
router.post(
  '/:id/cancel',
  authenticate,
  validateParams(bookingIdParamSchema),
  bookingController.cancel,
);

export default router;
