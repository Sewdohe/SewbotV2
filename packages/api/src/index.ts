import express from 'express';
import session from 'express-session';
import { PrismaSessionStore } from '@rabithua/prisma-session-store';
import cors from 'cors';
import dotenv from 'dotenv';
import { prisma } from './prisma';

// Load environment variables from package directory
// When running from dist/index.js, __dirname is dist/, so we need to go up one level
import path from 'path';
dotenv.config({ path: path.join(__dirname, '../.env') });

// Import routes
import authRoutes from './routes/auth';
import guildsRoutes from './routes/guilds';
import pluginsRoutes from './routes/plugins';
import botRoutes from './routes/bot';

// Import services
import { cleanupOldEvents } from './services/events';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    credentials: true,
  })
);

app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'your-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      sameSite: 'lax',
    },
    store: new PrismaSessionStore({
      prisma: prisma,
      checkPeriod: 2 * 60 * 1000, // 2 minutes
    }),
  })
);

// Extend session type
declare module 'express-session' {
  interface SessionData {
    userId: string;
    sessionId: string;
  }
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/auth', authRoutes);
app.use('/guilds', guildsRoutes);
app.use('/plugins', pluginsRoutes);
app.use('/bot', botRoutes);

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Cleanup old events every hour
setInterval(() => {
  cleanupOldEvents().catch(console.error);
}, 60 * 60 * 1000);

// Start server
app.listen(PORT, () => {
  console.log(`API server listening on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});
