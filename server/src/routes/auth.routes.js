/**
 * Auth Routes
 * POST /api/auth/register
 * POST /api/auth/login
 * POST /api/auth/refresh
 * POST /api/auth/logout
 * GET  /api/auth/google
 * GET  /api/auth/google/callback
 * GET  /api/auth/me
 */

const express = require('express');
const { body } = require('express-validator');
const passport = require('../config/passport');
const {
  register,
  login,
  refresh,
  logout,
  me,
  googleCallback,
} = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// Validation rules
const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password')
    .isLength({ min: 4 })
    .withMessage('Password must be at least 4 characters'),
];

const loginValidation = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

// Routes
router.post('/register', authLimiter, registerValidation, register);
router.post('/login', authLimiter, loginValidation, login);
router.post('/refresh', refresh);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

// Google OAuth — only register if credentials are configured (matches passport.js guard)
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  router.get(
    '/google',
    passport.authenticate('google', {
      scope: ['profile', 'email'],
      session: false,
    })
  );
  router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: '/api/auth/google/failure' }),
    googleCallback
  );
  router.get('/google/failure', (req, res) => {
    res.status(401).json({ success: false, message: 'Google authentication failed' });
  });
} else {
  // Stub routes — return 501 instead of crashing on missing strategy
  router.get('/google', (req, res) => {
    res.status(501).json({ success: false, message: 'Google OAuth not configured on this server.' });
  });
  router.get('/google/callback', (req, res) => {
    res.status(501).json({ success: false, message: 'Google OAuth not configured on this server.' });
  });
  router.get('/google/failure', (req, res) => {
    res.status(401).json({ success: false, message: 'Google authentication failed' });
  });
}

module.exports = router;

