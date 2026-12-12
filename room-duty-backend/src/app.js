import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1);
const origins = env.clientOrigin
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(helmet());
app.use(cors({ origin: origins }));
app.use(express.json());
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

export default app;
