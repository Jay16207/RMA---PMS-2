import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/apiResponse';
import { listActiveTeamMembers } from './users.service';

const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/team', async (_req, res, next) => {
  try {
    const members = await listActiveTeamMembers();
    sendSuccess(res, { members });
  } catch (err) {
    next(err);
  }
});

export { usersRouter };
