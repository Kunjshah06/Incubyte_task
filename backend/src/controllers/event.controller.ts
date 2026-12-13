import { NextFunction, Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { sendSuccess } from '../utils/apiResponse';
import {
  AddSeatsInput,
  CreateEventInput,
  EventQueryInput,
  UpdateEventInput,
} from '../validators/event.validator';

export class EventController {
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await eventService.createEvent(req.body as CreateEventInput);
      sendSuccess(res, 201, 'Event created successfully', result);
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const isAdmin = req.user?.role === 'ADMIN';
      const result = await eventService.listEvents(
        req.query as unknown as EventQueryInput,
        isAdmin,
      );
      sendSuccess(res, 200, 'Events retrieved successfully', result);
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await eventService.getEventById(req.params.id);
      sendSuccess(res, 200, 'Event retrieved successfully', result);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await eventService.updateEvent(req.params.id, req.body as UpdateEventInput);
      sendSuccess(res, 200, 'Event updated successfully', result);
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = req.body as AddSeatsInput;
      const result = await eventService.addSeats(req.params.id, seats);
      sendSuccess(res, 200, 'Seats added successfully', result);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await eventService.deleteEvent(req.params.id);
      sendSuccess(res, 200, 'Event deleted successfully', null);
    } catch (err) {
      next(err);
    }
  };

  stats = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await eventService.getAdminStats();
      sendSuccess(res, 200, 'Event statistics retrieved', { stats });
    } catch (err) {
      next(err);
    }
  };
}

export const eventController = new EventController();
