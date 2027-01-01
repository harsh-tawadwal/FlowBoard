import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { isAllowedOrigin } from './config/env.ts';
import authRoutes from './modules/auth/routes.ts';
import organizationRoutes from './modules/organizations/routes.ts';
import projectRoutes from './modules/projects/routes.ts';
import taskRoutes from './modules/tasks/routes.ts';
import { errorHandler, notFoundHandler } from './middleware/error.ts';
import { sendSuccess } from './utils/http.ts';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      maxAge: 86400,
    })
  );

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Light structured request logger for API routes
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      if (process.env.NODE_ENV !== 'test') {
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
      }
    });
    next();
  });

  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.method === 'OPTIONS',
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again shortly.',
      },
    },
  });

  // Health check endpoint (Milestone 2)
  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, {
      status: 'ok',
      service: 'flowboard-api',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Modular v1 REST routes matching FlowBoard roadmap
  app.use('/api/v1/auth', authLimiter, authRoutes);
  app.use('/api/v1/organizations', organizationRoutes);
  app.use('/api/v1', projectRoutes);
  app.use('/api/v1', taskRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
