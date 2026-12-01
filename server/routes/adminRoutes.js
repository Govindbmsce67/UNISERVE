const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Request = require('../models/Request');
const Post = require('../models/Post');
const Appointment = require('../models/Appointment');
const Department = require('../models/Department');
const authMiddleware = require('../middleware/authMiddleware');
const {
  ALLOWED_DEPARTMENTS,
  ALLOWED_STATUSES,
  DEFAULT_DEPARTMENTS,
  SERVICE_ITEMS,
} = require('../config/constants');

const router = express.Router();

const adminOnly = authMiddleware.requireRole('admin');

const serializeAdminUser = (u) => ({
  id: u._id.toString(),
  _id: u._id.toString(),
  name: u.name,
  email: u.email,
  role: u.role,
  usn: u.usn,
  branch: u.branch,
  sem: u.sem,
  dept: u.dept,
  title: u.title,
  cluster: u.cluster,
  section: u.section,
  isActive: u.isActive !== false,
  createdAt: u.createdAt,
});

// ==========================================
// 1. GET ALL USERS (with optional filters)
// GET /api/admin/users
// ==========================================
router.get('/users', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { role, cluster, section, q } = req.query;
    const filter = {};
    if (role && role !== 'all') filter.role = role;
    if (cluster && cluster !== 'all') filter.cluster = cluster;
    if (section && section !== 'all') filter.section = section;
    if (q?.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { usn: regex }];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      users: users.map(serializeAdminUser),
    });
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ message: 'Unable to fetch users.' });
  }
});

// ==========================================
// 2. CREATE USER ACCOUNT (student, staff, or admin)
// POST /api/admin/users
// ==========================================
router.post('/users', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { role, name, email, password, usn, branch, sem, dept, title, cluster, section } = req.body;

    if (!['student', 'staff', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Select a valid account role.' });
    }
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    }
    if (role === 'student' && (!usn?.trim() || !branch || !Number.isInteger(Number(sem)) || Number(sem) < 1 || Number(sem) > 8)) {
      return res.status(400).json({ message: 'Student accounts require a USN, branch and semester from 1 to 8.' });
    }
    if (role === 'staff' && (!dept || !ALLOWED_DEPARTMENTS.includes(dept))) {
      const existsInDb = dept ? await Department.exists({ code: dept }) : false;
      if (!existsInDb) {
        return res.status(400).json({ message: 'Select a valid staff department.' });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const duplicateQuery = [{ email: normalizedEmail }];
    if (role === 'student') duplicateQuery.push({ usn: usn.trim().toUpperCase() });
    if (await User.findOne({ $or: duplicateQuery })) {
      return res.status(409).json({ message: 'An account with this email or USN already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      role,
      ...(role === 'student' ? { usn: usn.trim().toUpperCase(), branch, sem: Number(sem) } : {}),
      ...(role === 'staff' ? { dept } : {}),
      title: title?.trim() || (role === 'admin' ? 'System Administrator' : role === 'staff' ? 'Staff' : undefined),
      cluster: cluster?.trim(),
      section: section?.trim(),
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `${role[0].toUpperCase()}${role.slice(1)} account created successfully.`,
      user: serializeAdminUser(user),
    });
  } catch (error) {
    console.error('Create account error:', error);
    return res.status(500).json({ message: 'Unable to create account.' });
  }
});

// ==========================================
// 3. UPDATE USER DETAILS
// PATCH /api/admin/users/:id
// ==========================================
router.patch('/users/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const { name, email, role, usn, branch, sem, dept, title, cluster, section } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      user.name = name.trim();
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!normalizedEmail) {
        return res.status(400).json({ message: 'Email cannot be empty.' });
      }
      const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (existing) {
        return res.status(409).json({ message: 'Another account already uses this email.' });
      }
      user.email = normalizedEmail;
    }

    const nextRole = role !== undefined ? role : user.role;
    if (!['student', 'staff', 'admin'].includes(nextRole)) {
      return res.status(400).json({ message: 'Select a valid account role.' });
    }
    if (user._id.toString() === req.user.id && nextRole !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role.' });
    }
    user.role = nextRole;

    if (usn !== undefined && nextRole === 'student') {
      const normalizedUSN = String(usn).trim().toUpperCase();
      if (!normalizedUSN) {
        return res.status(400).json({ message: 'USN cannot be empty for a student.' });
      }
      const existingUSN = await User.findOne({ usn: normalizedUSN, _id: { $ne: user._id } });
      if (existingUSN) {
        return res.status(409).json({ message: 'Another account already uses this USN.' });
      }
      user.usn = normalizedUSN;
    }

    if (branch !== undefined) user.branch = branch;
    if (sem !== undefined && nextRole === 'student') {
      const semNum = Number(sem);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        return res.status(400).json({ message: 'Semester must be between 1 and 8.' });
      }
      user.sem = semNum;
    }

    if (dept !== undefined && nextRole === 'staff') {
      const deptAllowed = ALLOWED_DEPARTMENTS.includes(dept) || await Department.exists({ code: dept });
      if (!deptAllowed) {
        return res.status(400).json({ message: 'Please select a valid department.' });
      }
      user.dept = dept;
    }

    if (title !== undefined) user.title = String(title).trim();
    if (cluster !== undefined) user.cluster = String(cluster).trim();
    if (section !== undefined) user.section = String(section).trim();

    await user.save();

    return res.json({
      success: true,
      message: 'User account updated successfully.',
      user: serializeAdminUser(user),
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ message: 'Unable to update user account.' });
  }
});

// ==========================================
// 4. ACTIVATE OR DEACTIVATE ANY USER ACCOUNT
// PATCH /api/admin/users/:id/status
// ==========================================
router.patch('/users/:id/status', authMiddleware, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'Please provide a valid account status.' });
    }
    if (req.params.id === req.user.id && !isActive) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive } },
      { returnDocument: 'after' }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    return res.json({
      success: true,
      message: isActive ? 'Account reactivated successfully.' : 'Account deactivated successfully.',
      user: serializeAdminUser(user),
    });
  } catch (error) {
    console.error('Update user status error:', error);
    return res.status(500).json({ message: 'Unable to update account status.' });
  }
});

// ==========================================
// 5. ADMIN PASSWORD RESET FOR A USER
// PATCH /api/admin/users/:id/password
// ==========================================
router.patch('/users/:id/password', authMiddleware, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    const { newPassword } = req.body;
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must contain at least 8 characters.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.json({
      success: true,
      message: `Password reset successfully for ${user.name}.`,
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ message: 'Unable to reset user password.' });
  }
});

// ==========================================
// 6. ANALYTICS & SLA REPORTS
// GET /api/admin/reports
// ==========================================
router.get('/reports', authMiddleware, adminOnly, async (req, res) => {
  try {
    const [requests, users, posts, appointments, departments] = await Promise.all([
      Request.find().lean(),
      User.find().select('role isActive').lean(),
      Post.find().select('accepted answers reports').lean(),
      Appointment.find().select('status').lean(),
      Department.find().lean(),
    ]);

    const deptList = departments.length ? departments : DEFAULT_DEPARTMENTS;
    const now = Date.now();

    const slaDaysMap = new Map();
    Object.entries(SERVICE_ITEMS).forEach(([type, items]) => {
      Object.entries(items).forEach(([itemId, meta]) => {
        slaDaysMap.set(`${type}:${itemId}`, meta.days || 3);
      });
    });

    let overdueCount = 0;
    let totalResolutionMs = 0;
    let resolvedWithDuration = 0;

    requests.forEach((r) => {
      if (!['Resolved', 'Rejected'].includes(r.status)) {
        const slaDays = slaDaysMap.get(`${r.type}:${r.item}`) ?? 3;
        if ((now - new Date(r.createdAt).getTime()) / 864e5 > slaDays) {
          overdueCount += 1;
        }
      } else if (r.status === 'Resolved') {
        const resolvedStep = [...(r.timeline || [])].reverse().find((t) => t.status === 'Resolved');
        const end = resolvedStep?.at ? new Date(resolvedStep.at).getTime() : new Date(r.updatedAt).getTime();
        const start = new Date(r.createdAt).getTime();
        if (end >= start) {
          totalResolutionMs += end - start;
          resolvedWithDuration += 1;
        }
      }
    });

    const totalRequests = requests.length;
    const resolvedCount = requests.filter((r) => r.status === 'Resolved').length;
    const openCount = requests.filter((r) => !['Resolved', 'Rejected'].includes(r.status)).length;
    const resolutionRate = totalRequests ? Math.round((resolvedCount / totalRequests) * 100) : 100;
    const avgResolutionHours = resolvedWithDuration
      ? Math.round((totalResolutionMs / resolvedWithDuration / 36e5) * 10) / 10
      : 0;

    const byStatus = ALLOWED_STATUSES.map((status) => ({
      label: status,
      n: requests.filter((r) => r.status === status).length,
    }));

    const typeLabels = {
      document: 'Document verification',
      service: 'Student service',
      complaint: 'Complaint',
      maintenance: 'Maintenance',
    };
    const byType = Object.entries(typeLabels).map(([key, label]) => ({
      key,
      label,
      n: requests.filter((r) => r.type === key).length,
    }));

    const byDept = deptList
      .map((d) => ({
        code: d.code,
        label: d.name,
        n: requests.filter((r) => r.dept === d.code).length,
        open: requests.filter((r) => r.dept === d.code && !['Resolved', 'Rejected'].includes(r.status)).length,
      }))
      .filter((entry) => entry.n > 0);

    return res.json({
      summary: {
        totalRequests,
        openCount,
        resolvedCount,
        overdueCount,
        resolutionRate,
        avgResolutionHours,
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.isActive !== false).length,
        students: users.filter((u) => u.role === 'student').length,
        staff: users.filter((u) => u.role === 'staff').length,
        admins: users.filter((u) => u.role === 'admin').length,
        postsCount: posts.length,
        solvedPostsCount: posts.filter((p) => Boolean(p.accepted)).length,
        reportedPostsCount: posts.filter((p) => (p.reports?.length || 0) > 0).length,
        appointmentsCount: appointments.length,
        pendingAppointmentsCount: appointments.filter((a) => a.status === 'Pending').length,
      },
      byStatus,
      byType,
      byDept,
    });
  } catch (error) {
    console.error('Admin reports error:', error);
    return res.status(500).json({ message: 'Unable to generate reports.' });
  }
});

// ==========================================
// LEGACY STAFF ENDPOINTS (kept for compatibility)
// ==========================================
router.post('/staff', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { name, email, password, dept, title, cluster, section } = req.body;

    if (!name?.trim() || !email?.trim() || !password || !dept) {
      return res.status(400).json({
        message: 'Please provide name, email, password and department.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      });
    }

    if (!ALLOWED_DEPARTMENTS.includes(dept)) {
      return res.status(400).json({
        message: 'Please select a valid department.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const staff = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: 'staff',
      dept,
      title: title?.trim() || 'Staff',
      cluster: cluster?.trim(),
      section: section?.trim(),
      isActive: true,
    });

    res.status(201).json({
      success: true,
      message: 'Staff account created successfully.',
      user: serializeAdminUser(staff),
    });
  } catch (error) {
    console.error('Create staff error:', error);
    res.status(500).json({ message: 'Unable to create staff account.' });
  }
});

router.patch('/staff/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { name, dept, title } = req.body;
    const staff = await User.findOne({ _id: req.params.id, role: 'staff' });

    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Staff name cannot be empty.' });
      }
      staff.name = name.trim();
    }

    if (dept !== undefined) {
      if (!ALLOWED_DEPARTMENTS.includes(dept)) {
        return res.status(400).json({ message: 'Please select a valid department.' });
      }
      staff.dept = dept;
    }

    if (title !== undefined) {
      if (typeof title !== 'string') {
        return res.status(400).json({ message: 'Invalid job title.' });
      }
      staff.title = title.trim();
    }

    await staff.save();

    res.json({
      success: true,
      message: 'Staff details updated successfully.',
      user: serializeAdminUser(staff),
    });
  } catch (error) {
    console.error('Update staff error:', error);
    res.status(500).json({ message: 'Unable to update staff details.' });
  }
});

router.patch('/staff/:id/status', authMiddleware, adminOnly, async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ message: 'Please provide a valid account status.' });
    }

    const staff = await User.findOne({ _id: req.params.id, role: 'staff' });
    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }

    staff.isActive = isActive;
    await staff.save();

    res.json({
      success: true,
      message: isActive ? 'Staff account reactivated successfully.' : 'Staff account deactivated successfully.',
      user: serializeAdminUser(staff),
    });
  } catch (error) {
    console.error('Staff status update error:', error);
    res.status(500).json({ message: 'Unable to update staff account status.' });
  }
});

module.exports = router;
