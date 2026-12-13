import { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { sendSuccess } from '../utils/apiResponse';
import { RegisterInput } from '../validators/auth.validator';

export class AuthController {
  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await authService.register(req.body as RegisterInput);
      sendSuccess(res, 201, 'User registered successfully', result);
    } catch (err) {
      next(err);
    }
  };
}

export const authController = new AuthController();
