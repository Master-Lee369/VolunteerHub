import express, {type Request, type Response} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {env} from './config/env.ts';
import {connectDB} from './config/db.ts';
import {seedDatabase} from './seed.ts';
import healthRouter from './routes/health.ts';
import authRouter from './routes/auth.ts';
import metaRouter from './routes/meta.ts';
import profileRouter from './routes/profile.ts';
import eventsRouter from './routes/events.ts';
import savedRouter from './routes/saved.ts';
import applicationsRouter from './routes/applications.ts';
import coordinatorRouter from './routes/coordinator.ts';
import notificationsRouter from './routes/notifications.ts';
import {
  applicationMessagesRouter,
  coordinatorMessagesRouter,
  volunteerMessagesRouter,
} from './routes/messages.ts';
import settingsRouter from './routes/settings.ts';
import {errorHandler} from './middleware/errorHandler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    `http://localhost:${env.PORT}`,
    `http://127.0.0.1:${env.PORT}`,
  ]);
  if (env.APP_URL) {
    origins.add(env.APP_URL.replace(/\/$/, ''));
  }
  return origins;
}

async function startServer(): Promise<void> {
  const app = express();

  // Trust reverse proxy headers (AI Studio / Cloud Run) for rate limiting & IP detection
  app.set('trust proxy', 1);

  // Security headers configured to remain compatible with the AI Studio preview iframe
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    }),
  );

  // Scoped CORS (no wildcard origin reflection on authenticated API endpoints)
  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin.replace(/\/$/, ''))) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(express.json({limit: '1mb'}));
  app.use(express.urlencoded({extended: false, limit: '1mb'}));

  // REST API routes
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/meta', metaRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/saved', savedRouter);
  app.use('/api/applications', applicationMessagesRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/coordinator/messages', coordinatorMessagesRouter);
  app.use('/api/coordinator', coordinatorRouter);
  app.use('/api/messages', volunteerMessagesRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/settings', settingsRouter);

  // Consistent JSON 404 for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({message: 'API endpoint not found.'});
  });

  // Frontend serving: Vite middleware in development, static built dist in production
  if (!env.IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(ROOT_DIR, 'vite.config.ts'),
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    const indexPath = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).json({message: 'Client build not found.'});
      }
    });
  }

  // Central error handler (always returns { message })
  app.use(errorHandler);

  // Start HTTP listener immediately so the preview stays responsive while MongoDB connects
  app.listen(env.PORT, env.HOST, () => {
    console.log(`[VolunteerHub] Server running on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });

  // Connect to MongoDB Atlas asynchronously; optionally run idempotent seed
  void (async () => {
    const connected = await connectDB();
    if (connected && env.SEED_ON_START) {
      try {
        await seedDatabase();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown seed error';
        console.error(`[VolunteerHub] Seed on start failed: ${msg}`);
      }
    }
  })();
}

startServer().catch((err) => {
  console.error('[VolunteerHub] Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
