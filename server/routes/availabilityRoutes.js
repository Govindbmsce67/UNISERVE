const express = require('express');
const Availability = require('../models/Availability');
const Appointment = require('../models/Appointment');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// SIX DEFAULT OFFICE RECORDS
const DEFAULT_OFFICES = [
  {
    officeId: 'av1',
    name: 'Principal',
    place: 'Administrative Block',
    status: 'Unavailable',
    note: 'In a board meeting',
    next: 'Today, 3:30 PM',
    dept: null,
    updatedAt: new Date(Date.now() - 25 * 60 * 1000),
  },
  {
    officeId: 'av2',
    name: 'Dean – Academics',
    place: 'Main Block',
    status: 'Available',
    note: 'Open for walk-ins',
    next: null,
    dept: 'academics',
    updatedAt: new Date(Date.now() - 10 * 60 * 1000),
  },
  {
    officeId: 'av3',
    name: 'Dean – Student Affairs',
    place: 'Main Block',
    status: 'Tentative',
    note: 'May be called to a meeting',
    next: 'Today, 2:00 PM',
    dept: 'students',
    updatedAt: new Date(Date.now() - 50 * 60 * 1000),
  },
  {
    officeId: 'av4',
    name: 'HOD, CSE',
    place: 'CSE Block',
    status: 'Available',
    note: '',
    next: null,
    dept: 'hod-cse',
    updatedAt: new Date(Date.now() - 5 * 60 * 1000),
  },
  {
    officeId: 'av5',
    name: 'Examination Section',
    place: 'Main Block',
    status: 'Available',
    note: 'Counter open 10 AM – 4 PM',
    next: null,
    dept: 'exam',
    updatedAt: new Date(Date.now() - 90 * 60 * 1000),
  },
  {
    officeId: 'av6',
    name: 'Accounts Section',
    place: 'Main Block',
    status: 'Unavailable',
    note: 'Closed for audit',
    next: 'Tomorrow, 10:00 AM',
    dept: 'accounts',
    updatedAt: new Date(Date.now() - 120 * 60 * 1000),
  },
];

async function initializeAvailability() {
  const count = await Availability.countDocuments();
  if (count === 0) {
    await Availability.insertMany(DEFAULT_OFFICES);
  }
}

const formatOffice = (office, userId) => ({
  id: office.officeId,
  name: office.name,
  place: office.place,
  status: office.status,
  note: office.note,
  updatedAt: office.updatedAt,
  next: office.next,
  dept: office.dept || null,
  watchersCount: Array.isArray(office.watchers) ? office.watchers.length : 0,
  watching: userId
    ? Array.isArray(office.watchers) && office.watchers.some((w) => w.toString() === String(userId))
    : false,
});

// GET ALL OFFICE AVAILABILITY
router.get('/', authMiddleware, async (req, res) => {
  try {
    await initializeAvailability();
    const offices = await Availability.find().sort({ officeId: 1 });
    return res.json(offices.map((o) => formatOffice(o, req.user.id)));
  } catch (error) {
    console.error('Fetch availability error:', error);
    return res.status(500).json({ message: 'Could not load office availability.' });
  }
});

// CREATE NEW OFFICE (ADMIN ONLY)
router.post('/', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  try {
    await initializeAvailability();
    const { name, place, status = 'Available', note = '', next = null, dept = null } = req.body;
    if (!name?.trim() || !place?.trim()) {
      return res.status(400).json({ message: 'Office name and location are required.' });
    }
    if (!['Available', 'Unavailable', 'Tentative'].includes(status)) {
      return res.status(400).json({ message: 'Invalid availability status.' });
    }

    const existing = await Availability.find().select('officeId').lean();
    let maxIdx = 6;
    for (const o of existing) {
      const m = /^av(\d+)$/.exec(o.officeId || '');
      if (m && Number(m[1]) > maxIdx) maxIdx = Number(m[1]);
    }

    const office = await Availability.create({
      officeId: `av${maxIdx + 1}`,
      name: name.trim(),
      place: place.trim(),
      status,
      note: String(note).trim(),
      next: next ? String(next).trim() : null,
      dept: dept ? String(dept).trim() : null,
    });

    return res.status(201).json({
      message: 'Office added to availability.',
      office: formatOffice(office, req.user.id),
    });
  } catch (error) {
    console.error('Create availability office error:', error);
    return res.status(500).json({ message: 'Could not create office availability record.' });
  }
});

// TOGGLE WATCH SUBSCRIPTION FOR AN OFFICE
router.patch('/:id/watch', authMiddleware, async (req, res) => {
  try {
    await initializeAvailability();
    const office = await Availability.findOne({ officeId: req.params.id });
    if (!office) {
      return res.status(404).json({ message: 'Office not found.' });
    }

    const alreadyWatching = office.watchers.some((w) => w.toString() === req.user.id);
    if (alreadyWatching) {
      office.watchers.pull(req.user.id);
    } else {
      office.watchers.addToSet(req.user.id);
    }

    await office.save();

    return res.json({
      subscribed: !alreadyWatching,
      office: formatOffice(office, req.user.id),
    });
  } catch (error) {
    console.error('Watch office error:', error);
    return res.status(500).json({ message: 'Could not update office subscription.' });
  }
});

// UPDATE OFFICE AVAILABILITY (supports both PATCH and PUT)
const handleUpdateAvailability = async (req, res) => {
  try {
    if (!['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'Only staff and admins can update availability.',
      });
    }

    await initializeAvailability();

    const { status, note, next, place } = req.body;
    const updates = {};

    if (status !== undefined) {
      if (!['Available', 'Unavailable', 'Tentative'].includes(status)) {
        return res.status(400).json({ message: 'Invalid availability status.' });
      }
      updates.status = status;
    }

    if (note !== undefined) updates.note = String(note);
    if (next !== undefined) updates.next = next === '' ? null : next;
    if (place !== undefined) updates.place = String(place);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid updates provided.' });
    }

    const existing = await Availability.findOne({ officeId: req.params.id });
    if (!existing) {
      return res.status(404).json({ message: 'Office not found.' });
    }

    const statusChanged = updates.status && updates.status !== existing.status;

    Object.assign(existing, updates);
    await existing.save();

    // Notify watchers and students with upcoming appointments when status/note changes
    if (statusChanged || updates.note !== undefined || updates.next !== undefined) {
      const recipientIds = new Set(existing.watchers.map((w) => w.toString()));
      const activeAppointments = await Appointment.find({
        officeId: existing.officeId,
        status: { $in: ['Pending', 'Confirmed'] },
      }).select('studentId');
      activeAppointments.forEach((a) => recipientIds.add(a.studentId.toString()));
      recipientIds.delete(req.user.id);

      if (recipientIds.size > 0) {
        const detailText = existing.note ? ` (${existing.note})` : '';
        const text = `${existing.name} is now ${existing.status}${detailText}.`;
        await Notification.insertMany(
          [...recipientIds].map((userId) => ({
            userId,
            text,
            type: 'availability',
            link: '/availability',
          }))
        );
      }
    }

    return res.json({
      message: 'Office availability updated successfully.',
      office: formatOffice(existing, req.user.id),
    });
  } catch (error) {
    console.error('Update availability error:', error);
    return res.status(500).json({ message: 'Could not update office availability.' });
  }
};

router.patch('/:id', authMiddleware, handleUpdateAvailability);
router.put('/:id', authMiddleware, handleUpdateAvailability);

module.exports = router;
module.exports.initializeAvailability = initializeAvailability;
