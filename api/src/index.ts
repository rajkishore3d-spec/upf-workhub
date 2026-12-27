// UPF WorkHub API. Author: Raj Kishore, Corvus Studio.
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';

// Routes
import authRoutes from './routes/auth';
import agentRoutes from './routes/agent';
import taskRoutes from './routes/tasks';
import employeeRoutes from './routes/employees';
import ownerRoutes from './routes/owner';
import settingsRoutes from './routes/settings';
import screenshotRoutes from './routes/screenshots';
import reportRoutes from './routes/reports';
import attendanceRoutes from './routes/attendance';
import eventsRoutes from './routes/events';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ─── MIDDLEWARE ──────────────────────────────────────────────────────────────

app.use(cors({
  origin: true,
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files from both root cwd and __dirname
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Rate limit auth endpoints
const authLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  max: 100,
  message: { error: 'Too many authentication attempts, please wait.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── ROUTES ─────────────────────────────────────────────────────────────────

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/screenshots', screenshotRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/events', eventsRoutes);

// ─── HEALTH ─────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (_req, res) => {
  res.json({ service: 'HRC WorkHub API', version: '1.2.1', author: 'Raj Kishore, Corvus Studio' });
});

// ─── 404 ─────────────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ─── ERROR HANDLER ───────────────────────────────────────────────────────────

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── START ──────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`HRC WorkHub API running on port ${PORT}`);
});

export default app;
