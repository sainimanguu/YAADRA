import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import patientRoutes from './routes/patients.js';
import aiInsightsRoutes from './routes/aiInsights.js';
import authRoutes from './routes/auth.js';
import { attachSession, requireSession, requireCaregiverOrAdmin } from './middleware/auth.js';
import { authorizeAIInsightsPatient, authorizePatientRoutes } from './middleware/patientAccess.js';
import { startDailyArchiveScheduler } from './services/dailyProgressService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5001;

const allowedOrigins = (process.env.APP_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim());
app.use(cors({
  origin: (origin, callback) => {
    const localDevelopmentOrigin = process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || '');
    if (!origin || allowedOrigins.includes(origin) || localDevelopmentOrigin) return callback(null, true);
    return callback(new Error('This application origin is not allowed.'), false);
  },
  credentials: true
}));
app.use(express.json({ limit: '12mb' }));

const preventProtectedDataCaching = (_req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store, max-age=0', Pragma: 'no-cache' });
  res.vary('Cookie');
  next();
};
app.use('/api/auth', preventProtectedDataCaching);
app.use('/api/patients', preventProtectedDataCaching);

app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
    res.json({
      ok: true,
      dbState: mongoose.connection.readyState,
      dbName: mongoose.connection.name
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/api/auth', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);

app.use('/api/patients', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/patients', attachSession, requireSession, authorizePatientRoutes, patientRoutes);
app.use('/api/patients/:patientId/ai-insights', attachSession, requireSession, requireCaregiverOrAdmin, authorizeAIInsightsPatient, aiInsightsRoutes);

// Serve built frontend in production if dist exists
const distDir = path.resolve(__dirname, '../dist');
app.use(express.static(distDir));
app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next();
  });
});

app.use((err, req, res, _next) => {
  console.error('API Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(err.code ? { code: err.code } : {})
  });
});

connectDB()
  .then(() => {
    startDailyArchiveScheduler();
    app.listen(PORT, () => {
      console.log(`YAADRA API server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB on startup:', err.message);
    process.exit(1);
  });
