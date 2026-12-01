const express = require('express');
const Department = require('../models/Department');
const Request = require('../models/Request');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');
const { DEFAULT_DEPARTMENTS, SERVICE_ITEMS } = require('../config/constants');

const router = express.Router();

const ensureDefaultDepartments = async () => {
  const count = await Department.countDocuments();
  if (count === 0) {
    await Department.insertMany(DEFAULT_DEPARTMENTS);
  }
};

// GET /api/departments — list departments with live service & request counts
router.get('/', authMiddleware, async (req, res) => {
  try {
    await ensureDefaultDepartments();

    const [departments, openCounts, totalCounts, staffCounts] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      Request.aggregate([
        { $match: { status: { $nin: ['Resolved', 'Rejected'] } } },
        { $group: { _id: '$dept', count: { $sum: 1 } } },
      ]),
      Request.aggregate([
        { $group: { _id: '$dept', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { role: 'staff', isActive: { $ne: false } } },
        { $group: { _id: '$dept', count: { $sum: 1 } } },
      ]),
    ]);

    const openMap = new Map(openCounts.map((entry) => [entry._id, entry.count]));
    const totalMap = new Map(totalCounts.map((entry) => [entry._id, entry.count]));
    const staffMap = new Map(staffCounts.map((entry) => [entry._id, entry.count]));
    const allServices = Object.values(SERVICE_ITEMS).flatMap((group) => Object.values(group));

    const payload = departments.map((dept) => ({
      id: dept.code,
      _id: dept._id.toString(),
      code: dept.code,
      name: dept.name,
      head: dept.head,
      description: dept.description,
      isActive: dept.isActive !== false,
      servicesCount: allServices.filter((svc) => svc.dept === dept.code).length,
      openRequests: openMap.get(dept.code) || 0,
      totalRequests: totalMap.get(dept.code) || 0,
      staffCount: staffMap.get(dept.code) || 0,
    }));

    return res.json(payload);
  } catch (error) {
    console.error('Fetch departments error:', error);
    return res.status(500).json({ message: 'Unable to fetch departments.' });
  }
});

// POST /api/departments — admin creates a new department
router.post('/', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  try {
    await ensureDefaultDepartments();
    const { code, name, head, description } = req.body;

    if (!code?.trim() || !name?.trim()) {
      return res.status(400).json({ message: 'Department code and name are required.' });
    }

    const normalizedCode = code.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const existing = await Department.findOne({
      $or: [{ code: normalizedCode }, { name: name.trim() }],
    });

    if (existing) {
      return res.status(409).json({ message: 'A department with this code or name already exists.' });
    }

    const dept = await Department.create({
      code: normalizedCode,
      name: name.trim(),
      head: head?.trim() || '',
      description: description?.trim() || '',
      isActive: true,
    });

    return res.status(201).json({
      message: 'Department created successfully.',
      department: {
        id: dept.code,
        _id: dept._id.toString(),
        code: dept.code,
        name: dept.name,
        head: dept.head,
        description: dept.description,
        isActive: dept.isActive,
        servicesCount: 0,
        openRequests: 0,
        totalRequests: 0,
        staffCount: 0,
      },
    });
  } catch (error) {
    console.error('Create department error:', error);
    return res.status(500).json({ message: 'Unable to create department.' });
  }
});

// PATCH /api/departments/:id — admin updates a department by code or _id
router.patch('/:id', authMiddleware, authMiddleware.requireRole('admin'), async (req, res) => {
  try {
    await ensureDefaultDepartments();
    const { name, head, description, isActive } = req.body;
    const filter = /^[0-9a-fA-F]{24}$/.test(req.params.id)
      ? { $or: [{ _id: req.params.id }, { code: req.params.id.toLowerCase() }] }
      : { code: req.params.id.toLowerCase() };

    const dept = await Department.findOne(filter);
    if (!dept) {
      return res.status(404).json({ message: 'Department not found.' });
    }

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Department name cannot be empty.' });
      }
      dept.name = name.trim();
    }
    if (head !== undefined) dept.head = String(head).trim();
    if (description !== undefined) dept.description = String(description).trim();
    if (typeof isActive === 'boolean') dept.isActive = isActive;

    await dept.save();

    return res.json({
      message: 'Department updated successfully.',
      department: {
        id: dept.code,
        _id: dept._id.toString(),
        code: dept.code,
        name: dept.name,
        head: dept.head,
        description: dept.description,
        isActive: dept.isActive,
      },
    });
  } catch (error) {
    console.error('Update department error:', error);
    return res.status(500).json({ message: 'Unable to update department.' });
  }
});

module.exports = router;
module.exports.ensureDefaultDepartments = ensureDefaultDepartments;
