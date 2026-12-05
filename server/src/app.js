import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

// Needed behind nginx / a load balancer so req.ip and secure cookies work.
if (env.isProd) app.set('trust proxy', 1);

app.use(
  helmet({
    // Images are served from this API but displayed on the storefront/admin origins.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin(origin, cb) {
      // Allow non-browser clients (mobile app, curl, webhooks) that send no Origin.
      if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
      cb(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

if (!env.isProd) app.use(morgan('dev'));

// Uploaded images have unique file names, so they can be cached for a long time.
app.use(
  '/uploads',
  express.static(path.resolve(env.UPLOAD_DIR), { maxAge: '30d', immutable: true, index: false })
);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

export default app;
