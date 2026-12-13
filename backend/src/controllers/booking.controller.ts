import { NextFunction, Request, Response } from 'express';
import { bookingService } from '../services/booking.service';
import { sendSuccess } from '../utils/apiResponse';
import { UnauthorizedError } from '../utils/errors';
import { BookTicketsInput } from '../validators/booking.validator';

export class BookingController {
  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { tickets } = req.body as BookTicketsInput;
      const result = await bookingService.bookTickets(req.user.id, req.params.id, tickets);
      sendSuccess(res, 201, 'Booking confirmed', result);
    } catch (err) {
      next(err);
    }
  };

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await bookingService.getMyBookings(req.user.id);
      sendSuccess(res, 200, 'Bookings retrieved successfully', result);
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await bookingService.cancelBooking(req.params.id, req.user.id);
      sendSuccess(res, 200, 'Booking cancelled successfully', result);
    } catch (err) {
      next(err);
    }
  };
}

export const bookingController = new BookingController();
