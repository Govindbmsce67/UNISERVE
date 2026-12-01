const express = require('express');
const mongoose = require('mongoose');

const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// GET NOTIFICATIONS FOR THE LOGGED-IN USER
router.get('/', authMiddleware, async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.user.id,
    }).sort({ createdAt: -1 });

    return res.json(notifications);
  } catch (error) {
    console.error('Fetch notifications error:', error);
    return res.status(500).json({ message: 'Failed to fetch notifications.' });
  }
});

// MARK ALL NOTIFICATIONS AS READ
router.patch('/read-all', authMiddleware, async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, read: false },
      { $set: { read: true } }
    );

    return res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    console.error('Mark notifications read error:', error);
    return res.status(500).json({ message: 'Failed to update notifications.' });
  }
});

// MARK SINGLE NOTIFICATION AS READ
router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID.' });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: { read: true } },
      { returnDocument: 'after' }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.json({ message: 'Notification marked as read.', notification });
  } catch (error) {
    console.error('Mark notification read error:', error);
    return res.status(500).json({ message: 'Failed to update notification.' });
  }
});

// CLEAR ALL READ NOTIFICATIONS
router.delete('/', authMiddleware, async (req, res) => {
  try {
    const result = await Notification.deleteMany({ userId: req.user.id, read: true });
    return res.json({
      message: 'Cleared read notifications.',
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    console.error('Clear notifications error:', error);
    return res.status(500).json({ message: 'Failed to clear notifications.' });
  }
});

// DELETE SINGLE NOTIFICATION
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID.' });
    }

    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.json({ message: 'Notification deleted.' });
  } catch (error) {
    console.error('Delete notification error:', error);
    return res.status(500).json({ message: 'Failed to delete notification.' });
  }
});

module.exports = router;
