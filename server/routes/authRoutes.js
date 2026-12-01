const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const serializeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  usn: user.usn,
  role: user.role,
  branch: user.branch,
  sem: user.sem,
  cluster: user.cluster,
  section: user.section,
  dept: user.dept,
  title: user.title,
  isActive: user.isActive !== false,
});

// ==========================================
// STUDENT REGISTRATION
// POST /api/auth/register
// ==========================================
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, usn, branch, sem, cluster, section } = req.body;

    if (!name?.trim() || !email?.trim() || !password || !usn?.trim()) {
      return res.status(400).json({
        message: 'Please fill all required fields.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUSN = usn.trim().toUpperCase();

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { usn: normalizedUSN },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'Email or USN is already registered.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      usn: normalizedUSN,
      branch,
      sem,
      cluster: cluster?.trim(),
      section: section?.trim(),
      role: 'student',
      isActive: true,
    });

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.status(201).json({
      message: 'Registration successful!',
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      message: 'Registration failed.',
    });
  }
});

// ==========================================
// LOGIN
// POST /api/auth/login
// ==========================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required.',
      });
    }

    const identifier = email.trim().toLowerCase();

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { usn: identifier.toUpperCase() },
      ],
    });

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been deactivated. Please contact the administrator.',
      });
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.json({
      message: 'Login successful!',
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      message: 'Login failed.',
    });
  }
});

// ==========================================
// CURRENT AUTHENTICATED SESSION
// GET /api/auth/me
// ==========================================
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }
    return res.json({ user: serializeUser(user) });
  } catch (error) {
    console.error('Fetch current user error:', error);
    return res.status(500).json({ message: 'Unable to fetch user session.' });
  }
});

// ==========================================
// UPDATE PROFILE
// PATCH /api/auth/profile
// ==========================================
router.patch('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, cluster, section, title } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      updates.name = name.trim();
    }

    if (req.user.role === 'student') {
      if (cluster !== undefined) {
        if (typeof cluster !== 'string' || cluster.trim().length > 50) {
          return res.status(400).json({ message: 'Cluster must be 50 characters or fewer.' });
        }
        updates.cluster = cluster.trim();
      }
      if (section !== undefined) {
        if (typeof section !== 'string' || section.trim().length > 50) {
          return res.status(400).json({ message: 'Section must be 50 characters or fewer.' });
        }
        updates.section = section.trim();
      }
    } else {
      if (cluster !== undefined || section !== undefined) {
        if (cluster !== undefined && typeof cluster === 'string') updates.cluster = cluster.trim();
        if (section !== undefined && typeof section === 'string') updates.section = section.trim();
      }
      if (title !== undefined) {
        if (typeof title !== 'string' || title.trim().length > 80) {
          return res.status(400).json({ message: 'Title must be 80 characters or fewer.' });
        }
        updates.title = title.trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Provide at least one field to update.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    ).select('-password');

    if (!user) return res.status(404).json({ message: 'User account not found.' });
    return res.json({
      message: 'Profile updated successfully.',
      user: serializeUser(user),
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ message: 'Unable to update profile.' });
  }
});

// ==========================================
// CHANGE OWN PASSWORD
// PATCH /api/auth/password
// ==========================================
router.patch('/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must contain at least 8 characters.' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Unable to update password.' });
  }
});

module.exports = router;
