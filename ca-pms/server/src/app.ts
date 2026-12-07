import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { verifyOriginCsrf } from './middleware/csrf.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { apiRateLimiter } from './middleware/rateLimit.middleware';
import { adminRouter } from './modules/admin/admin.routes';
import { approvalsRouter } from './modules/approvals/approvals.routes';
import { authRouter } from './modules/auth/auth.routes';
import { clientsRouter } from './modules/clients/clients.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { firmStatusRouter } from './modules/firm-status/firmStatus.routes';
import { messagesRouter } from './modules/messages/messages.routes';
import { notesRouter } from './modules/notes/notes.routes';
import { predefinedWorksRouter } from './modules/predefined-works/predefinedWorks.routes';
import { remindersRouter } from './modules/reminders/reminders.routes';
import { tasksRouter } from './modules/tasks/tasks.routes';
import { usersRouter } from './modules/users/users.routes';
import { sendSuccess } from './utils/apiResponse';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      frameguard: { action: 'deny' },
      hsts: env.isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalized = requestOrigin.replace(/\/+$/, '');
        callback(null, env.CLIENT_ORIGINS.includes(normalized));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );

  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, { status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api', verifyOriginCsrf);
  app.use('/api/v1', apiRateLimiter);

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/clients', clientsRouter);
  app.use('/api/v1/predefined-works', predefinedWorksRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/tasks', tasksRouter);
  app.use('/api/v1/firm-status', firmStatusRouter);
  app.use('/api/v1/approvals', approvalsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/reminders', remindersRouter);
  app.use('/api/v1/notes', notesRouter);
  app.use('/api/v1/messages', messagesRouter);

  if (env.isProduction) {
    const clientDistPath = path.resolve(__dirname, '../../client/dist');
    const indexHtmlPath = path.join(clientDistPath, 'index.html');
    if (fs.existsSync(indexHtmlPath)) {
      app.use(express.static(clientDistPath));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          return next();
        }
        res.sendFile(indexHtmlPath);
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
