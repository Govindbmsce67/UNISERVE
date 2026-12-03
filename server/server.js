
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { ensureReferenceData } = require('./seed');

const app = express();

app.use(cors());
app.use(express.json());

const authRoutes = require('./routes/authRoutes');
const requestRoutes = require('./routes/requestRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const postRoutes = require('./routes/postRoutes');
const availabilityRoutes = require('./routes/availabilityRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/appointments', appointmentRoutes);

// Health route
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    status: 'up',
    db: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected',
  });
});

// Root route
app.get('/', (req, res) => {
  res.json({
    message: 'UniServe backend is running!',
    db: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected',
  });
});

// JSON 404 for unknown API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Central JSON error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'Invalid JSON request body.',
    });
  }

  console.error('Unhandled server error:', err);

  if (res.headersSent) {
    return next(err);
  }

  return res.status(err.status || 500).json({
    message: err.message || 'Internal server error.',
  });
});

// Start server
const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error(
      'JWT_SECRET is missing. Check your server/.env file.'
    );
  }

  await connectDB();

  await ensureReferenceData();

  const PORT = process.env.PORT || 5000;

  return new Promise((resolve) => {
    const server = app.listen(PORT, () => {
      console.log(`UniServe server running on port ${PORT}`);
      resolve(server);
    });
  });
};

// Run server directly
if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start UniServe server:', error.message);
    process.exit(1);
  });
}

module.exports = { app, startServer };
