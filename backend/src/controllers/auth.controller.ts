import { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { sendSuccess } from '../utils/apiResponse';
import { UnauthorizedError } from '../utils/errors';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export class AuthController {
  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await authService.register(req.body as RegisterInput);
      sendSuccess(res, 201, 'User registered successfully', result);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await authService.login(req.body as LoginInput);
      sendSuccess(res, 200, 'Login successful', result);
    } catch (err) {
      next(err);
    }
  };

  me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const result = await authService.getCurrentUser(req.user.id);
      sendSuccess(res, 200, 'Authenticated user retrieved', result);
    } catch (err) {
      next(err);
    }
  };
}

export const authController = new AuthController();
