import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/apiResponse';
import {
  createMessageBodySchema,
  listMessagesQuerySchema,
  markMessageReadBodySchema,
  messageIdParamsSchema,
  replyMessageBodySchema,
} from './messages.schema';
import {
  addMessageReply,
  createMessage,
  listUserMessages,
  updateMessageReadState,
} from './messages.service';

const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.get(
  '/',
  validateRequest({ query: listMessagesQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = req.query as z.infer<typeof listMessagesQuerySchema>;
      const data = await listUserMessages({
        userId: req.user!.id,
        filter: query.filter,
        search: query.search,
      });
      sendSuccess(res, data);
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.post(
  '/',
  validateRequest({ body: createMessageBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof createMessageBodySchema>;
      const message = await createMessage({
        senderId: req.user!.id,
        recipientId: body.recipientId,
        subject: body.subject,
        body: body.body,
        ipAddress: req.ip,
      });
      sendSuccess(res, { message }, 201);
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.patch(
  '/:id/read',
  validateRequest({ params: messageIdParamsSchema, body: markMessageReadBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof messageIdParamsSchema>;
      const body = req.body as z.infer<typeof markMessageReadBodySchema>;
      const message = await updateMessageReadState({
        messageId: id,
        userId: req.user!.id,
        isRead: body.isRead,
      });
      sendSuccess(res, { message });
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.post(
  '/:id/replies',
  validateRequest({ params: messageIdParamsSchema, body: replyMessageBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof messageIdParamsSchema>;
      const body = req.body as z.infer<typeof replyMessageBodySchema>;
      const result = await addMessageReply({
        messageId: id,
        senderId: req.user!.id,
        body: body.body,
        ipAddress: req.ip,
      });
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  },
);

export { messagesRouter };
