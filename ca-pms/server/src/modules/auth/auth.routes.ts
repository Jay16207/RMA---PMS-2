import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { loginRateLimiter } from '../../middleware/rateLimit.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import {
  changePasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
} from './auth.controller';
import { changePasswordBodySchema, loginBodySchema } from './auth.schema';

const authRouter = Router();

authRouter.post(
  '/login',
  loginRateLimiter,
  validateRequest({ body: loginBodySchema }),
  loginController,
);
authRouter.post('/refresh', refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', requireAuth, meController);
authRouter.post(
  '/change-password',
  requireAuth,
  validateRequest({ body: changePasswordBodySchema }),
  changePasswordController,
);

export { authRouter };
