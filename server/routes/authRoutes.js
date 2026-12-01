
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// ==========================================
// STUDENT REGISTRATION
// POST /api/auth/register
// ==========================================

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, usn, branch, sem, cluster, section } = req.body;

    if (!name || !email || !password || !usn) {
      return res.status(400).json({
        message: 'Please fill all required fields.'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUSN = usn.trim().toUpperCase();

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { usn: normalizedUSN }
      ]
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'Email or USN is already registered.'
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
      isActive: true
    });

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    res.status(201).json({
      message: 'Registration successful!',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        usn: user.usn,
        role: user.role,
        branch: user.branch,
        sem: user.sem,
        cluster: user.cluster,
        section: user.section
      }
    });

  } catch (error) {
    console.error('Registration error:', error);

    res.status(500).json({
      message: 'Registration failed.'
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
        message: 'Email and password are required.'
      });
    }

    const identifier = email.trim().toLowerCase();

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { usn: identifier.toUpperCase() }
      ]
    });

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    // Check whether account is active
    if (user.isActive === false) {
      return res.status(403).json({
        message: 'Your account has been deactivated. Please contact the administrator.'
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    res.json({
      message: 'Login successful!',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        usn: user.usn,
        role: user.role,
        branch: user.branch,
        sem: user.sem,
        cluster: user.cluster,
        section: user.section,
        dept: user.dept,
        title: user.title
      }
    });

  } catch (error) {
    console.error('Login error:', error);

    res.status(500).json({
      message: 'Login failed.'
    });
  }
});

// ==========================================
// UPDATE STUDENT PROFILE
// PATCH /api/auth/profile
// ==========================================
router.patch('/profile', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Only students can update these profile fields.' });
    }

    const { cluster, section } = req.body;
    if (typeof cluster !== 'string' || typeof section !== 'string') {
      return res.status(400).json({ message: 'Cluster and section must be provided as text.' });
    }

    const normalizedCluster = cluster.trim();
    const normalizedSection = section.trim();
    if (normalizedCluster.length > 50 || normalizedSection.length > 50) {
      return res.status(400).json({ message: 'Cluster and section must be 50 characters or fewer.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { cluster: normalizedCluster, section: normalizedSection } },
      { new: true, runValidators: true, select: 'name email usn role branch sem cluster section' }
    );

    if (!user) return res.status(404).json({ message: 'User account not found.' });
    return res.json({
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        usn: user.usn,
        role: user.role,
        branch: user.branch,
        sem: user.sem,
        cluster: user.cluster,
        section: user.section,
      },
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ message: 'Unable to update profile.' });
  }
});

module.exports = router;
