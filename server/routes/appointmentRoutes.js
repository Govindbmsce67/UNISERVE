const express = require('express');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Availability = require('../models/Availability');
const Notification = require('../models/Notification');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');
const { initializeAvailability } = require('./availabilityRoutes');

const router = express.Router();

const serializeAppointment = (apt) => ({
  id: apt.appointmentId,
  _id: apt._id.toString(),
  appointmentId: apt.appointmentId,
  officeId: apt.officeId,
  officeName: apt.officeName,
  studentId: typeof apt.studentId === 'object' && apt.studentId !== null
    ? apt.studentId._id.toString()
    : apt.studentId?.toString(),
  studentName: typeof apt.studentId === 'object' && apt.studentId !== null ? apt.studentId.name : '',
  usn: typeof apt.studentId === 'object' && apt.studentId !== null ? apt.studentId.usn : '',
  slot: apt.slot,
  reason: apt.reason,
  status: apt.status,
  staffNote: apt.staffNote || '',
  createdAt: apt.createdAt,
  updatedAt: apt.updatedAt,
});

const generateNextAppointmentId = async () => {
  const existing = await Appointment.find({ appointmentId: /^APT-\d+$/ })
    .select('appointmentId')
    .lean();
  let maxNum = 1000;
  for (const a of existing) {
    const n = parseInt(a.appointmentId.replace('APT-', ''), 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return `APT-${maxNum + 1}`;
};

// GET /api/appointments
// Students see their own appointments; staff and admin see all (or filtered) appointments
router.get('/', authMiddleware, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.studentId = req.user.id;
    } else if (!['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'You are not authorized to view appointments.' });
    }

    if (req.query.officeId) filter.officeId = req.query.officeId;
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;

    const appointments = await Appointment.find(filter)
      .sort({ createdAt: -1 })
      .populate('studentId', 'name email usn');

    return res.json(appointments.map(serializeAppointment));
  } catch (error) {
    console.error('Fetch appointments error:', error);
    return res.status(500).json({ message: 'Unable to fetch appointments.' });
  }
});

// POST /api/appointments — student books an appointment with an office
router.post('/', authMiddleware, authMiddleware.requireRole('student'), async (req, res) => {
  try {
    await initializeAvailability();
    const { officeId, slot, reason } = req.body;

    if (!officeId || !slot?.trim() || typeof reason !== 'string' || reason.trim().length < 5) {
      return res.status(400).json({ message: 'Choose an office, preferred slot, and write a reason (at least 5 characters).' });
    }

    const office = await Availability.findOne({ officeId });
    if (!office) {
      return res.status(404).json({ message: 'Selected office not found.' });
    }

    let appointment;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const appointmentId = await generateNextAppointmentId();
      try {
        appointment = await Appointment.create({
          appointmentId,
          officeId: office.officeId,
          officeName: office.name,
          studentId: req.user.id,
          slot: slot.trim(),
          reason: reason.trim(),
          status: 'Pending',
        });
        break;
      } catch (err) {
        if (err?.code === 11000 && attempt < 4) continue;
        throw err;
      }
    }

    // Notify student and relevant staff/admin
    const staffFilter = office.dept
      ? { role: 'staff', dept: office.dept, isActive: { $ne: false } }
      : { role: 'staff', isActive: { $ne: false } };
    const [staffUsers, admins] = await Promise.all([
      User.find(staffFilter).select('_id'),
      User.find({ role: 'admin', isActive: { $ne: false } }).select('_id'),
    ]);

    const notifications = [
      {
        userId: req.user.id,
        text: `Appointment ${appointment.appointmentId} requested with ${office.name} (${appointment.slot}).`,
        type: 'appointment',
        link: '/student/availability',
      },
      ...[...staffUsers, ...admins].map((u) => ({
        userId: u._id,
        text: `New appointment request ${appointment.appointmentId} for ${office.name} (${appointment.slot}).`,
        type: 'appointment',
        link: '/staff/availability',
      })),
    ];
    await Notification.insertMany(notifications);

    const populated = await Appointment.findById(appointment._id)
      .populate('studentId', 'name email usn');

    return res.status(201).json({
      message: `Appointment ${appointment.appointmentId} requested.`,
      appointment: serializeAppointment(populated),
    });
  } catch (error) {
    console.error('Create appointment error:', error);
    return res.status(500).json({ message: 'Unable to book appointment.' });
  }
});

// PATCH /api/appointments/:id — staff/admin confirm/complete/cancel, student can cancel own
router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    const { status, staffNote } = req.body;
    const allowedStatuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid appointment status.' });
    }

    const query = req.params.id.startsWith('APT-')
      ? { appointmentId: req.params.id }
      : mongoose.Types.ObjectId.isValid(req.params.id)
        ? { _id: req.params.id }
        : null;

    if (!query) {
      return res.status(400).json({ message: 'Invalid appointment ID.' });
    }

    const appointment = await Appointment.findOne(query);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    if (req.user.role === 'student') {
      if (appointment.studentId.toString() !== req.user.id) {
        return res.status(403).json({ message: 'You can only cancel your own appointments.' });
      }
      if (status !== 'Cancelled') {
        return res.status(403).json({ message: 'Students can only cancel their own appointments.' });
      }
    } else if (!['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    if (status) appointment.status = status;
    if (staffNote !== undefined && ['staff', 'admin'].includes(req.user.role)) {
      appointment.staffNote = String(staffNote).trim();
    }
    appointment.updatedBy = req.user.id;
    await appointment.save();

    if (req.user.role !== 'student') {
      const noteSuffix = appointment.staffNote ? ` — Note: ${appointment.staffNote}` : '';
      await Notification.create({
        userId: appointment.studentId,
        text: `Appointment ${appointment.appointmentId} (${appointment.officeName}) is now ${appointment.status.toLowerCase()}${noteSuffix}.`,
        type: 'appointment',
        link: '/student/availability',
      });
    }

    const populated = await Appointment.findById(appointment._id)
      .populate('studentId', 'name email usn');

    return res.json({
      message: 'Appointment updated.',
      appointment: serializeAppointment(populated),
    });
  } catch (error) {
    console.error('Update appointment error:', error);
    return res.status(500).json({ message: 'Unable to update appointment.' });
  }
});

module.exports = router;
