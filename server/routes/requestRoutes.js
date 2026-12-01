const express = require('express');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { parseRequestUpload, verifyRequestUpload, uploadDirectory } = require('../middleware/uploadMiddleware');

const Request = require('../models/Request');
const User = require('../models/User');
const Notification = require('../models/Notification');
const authMiddleware = require('../middleware/authMiddleware');
const {
  SERVICE_ITEMS,
  ALLOWED_DEPARTMENTS,
  ALLOWED_LOCATIONS,
  ALLOWED_STATUSES,
} = require('../config/constants');

const router = express.Router();

const requireStudent = authMiddleware.requireRole('student');

// HELPER: FIND A REQUEST BY ITS UNISERVE ID OR OBJECT ID
const findRequest = (id, filter = {}) => {
  if (id.startsWith('UNI-')) {
    return Request.findOne({ requestId: id, ...filter });
  }
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return Promise.resolve(null);
  }
  return Request.findOne({ _id: id, ...filter });
};

// Generate next unique UNI-XXXX ID safely without countDocuments collisions
const generateNextRequestId = async () => {
  const latest = await Request.find({ requestId: /^UNI-\d+$/ })
    .select('requestId')
    .lean();
  let maxNum = 1045;
  for (const r of latest) {
    const n = parseInt(r.requestId.replace('UNI-', ''), 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }
  return `UNI-${maxNum + 1}`;
};

// Notify request stakeholders through the existing per-user notification model.
const notifyRequestStakeholders = async (request, {
  studentText,
  departmentText,
  adminText,
  assigneeText,
} = {}) => {
  try {
    const recipients = new Map();
    const add = (userId, text) => {
      if (userId && text) recipients.set(String(userId), { userId, text, type: 'request', link: `/requests/${request.requestId}` });
    };

    if (studentText) add(request.studentId, studentText);
    if (departmentText) {
      const staff = await User.find({
        role: 'staff', dept: request.dept, isActive: { $ne: false },
      }).select('_id');
      staff.forEach((user) => add(user._id, departmentText));
    }
    if (adminText) {
      const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
      admins.forEach((user) => add(user._id, adminText));
    }
    if (assigneeText) add(request.assignee, assigneeText);

    if (recipients.size) await Notification.insertMany([...recipients.values()]);
  } catch (error) {
    console.error('Request notification error:', error);
  }
};

// CREATE A NEW SERVICE REQUEST
router.post('/', authMiddleware, requireStudent, parseRequestUpload, verifyRequestUpload, async (req, res) => {
  try {
    const { type, item, details, location } = req.body || {};

    const selectedService = SERVICE_ITEMS[type]?.[item];
    const validDetails = typeof details === 'string' && details.trim().length >= 10;
    const validLocation = type !== 'maintenance' || ALLOWED_LOCATIONS.includes(location);

    if (
      !selectedService ||
      !ALLOWED_DEPARTMENTS.includes(selectedService.dept) ||
      !validDetails ||
      !validLocation ||
      (type === 'document' && !req.file) ||
      !mongoose.Types.ObjectId.isValid(req.user.id)
    ) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        message: 'Choose a valid service and department, provide at least 10 characters of detail, select a valid location for maintenance requests, and attach the required document.',
      });
    }

    let request;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const requestId = await generateNextRequestId();
      try {
        request = await Request.create({
          requestId,
          type,
          item,
          title: selectedService.title,
          dept: selectedService.dept,
          studentId: req.user.id,
          details: details.trim(),
          attachments: req.file ? [{
            originalName: path.basename(req.file.originalname),
            storageName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
          }] : [],
          location,
          status: 'Assigned',
          timeline: [
            {
              status: 'Submitted',
              by: 'Student',
              note: 'Request submitted successfully.',
            },
            {
              status: 'Assigned',
              by: 'UniServe',
              note: 'Request sent to the department.',
            },
          ],
        });
        break;
      } catch (err) {
        if (err?.code === 11000 && attempt < 4) continue;
        throw err;
      }
    }

    await notifyRequestStakeholders(request, {
      studentText: `${request.requestId} submitted and sent to the department.`,
      departmentText: `New request ${request.requestId} is waiting for review.`,
      adminText: `New service request ${request.requestId} was submitted.`,
    });

    const populated = await Request.findById(request._id)
      .populate('studentId', 'name email usn')
      .populate('assignee', 'name email');

    return res.status(201).json({
      message: 'Service request created successfully!',
      request: populated,
    });
  } catch (error) {
    if (req.file) fs.unlink(req.file.path, () => {});
    console.error('Create request error:', error);
    return res.status(500).json({
      message: 'Failed to create request.',
    });
  }
});

// GET ALL REQUESTS FOR STAFF AND ADMIN (with optional query filters)
router.get('/', authMiddleware, async (req, res) => {
  try {
    if (!['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'You are not authorized to view all requests.',
      });
    }

    const filter = {};
    if (req.user.role === 'staff') {
      const staff = await User.findById(req.user.id).select('dept');
      if (!staff || !staff.dept) {
        return res.status(403).json({
          message: 'No department is assigned to this staff account.',
        });
      }
      filter.dept = staff.dept;
    } else if (req.query.dept && req.query.dept !== 'all') {
      filter.dept = req.query.dept;
    }

    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;

    const requests = await Request.find(filter)
      .sort({ createdAt: -1 })
      .populate('studentId', 'name email usn')
      .populate('assignee', 'name email');

    return res.json(requests);
  } catch (error) {
    console.error('Fetch requests error:', error);
    return res.status(500).json({
      message: 'Failed to fetch requests.',
    });
  }
});

// GET LOGGED-IN STUDENT'S REQUESTS
router.get('/student/:studentId', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        message: 'Only students can access this route.',
      });
    }

    const requests = await Request.find({ studentId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('studentId', 'name email usn')
      .populate('assignee', 'name email');

    return res.json(requests);
  } catch (error) {
    console.error('Fetch student requests error:', error);
    return res.status(500).json({
      message: 'Failed to fetch requests.',
    });
  }
});

// GET A SINGLE REQUEST BY ID (UNI-XXXX or _id)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.studentId = req.user.id;
    } else if (req.user.role === 'staff') {
      const staff = await User.findById(req.user.id).select('dept');
      if (!staff?.dept) {
        return res.status(403).json({ message: 'No department is assigned to this staff account.' });
      }
      filter.dept = staff.dept;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You are not authorized to view this request.' });
    }

    const request = await findRequest(req.params.id, filter)
      .populate('studentId', 'name email usn')
      .populate('assignee', 'name email');

    if (!request) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    return res.json(request);
  } catch (error) {
    console.error('Fetch single request error:', error);
    return res.status(500).json({ message: 'Failed to fetch request.' });
  }
});

// DOWNLOAD A REQUEST ATTACHMENT WITH ROLE-BASED ACCESS CHECKS
router.get('/:id/attachment', authMiddleware, async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'student') filter.studentId = req.user.id;
    if (req.user.role === 'staff') {
      const staff = await User.findById(req.user.id).select('dept');
      if (!staff?.dept) return res.status(403).json({ message: 'No department is assigned to this staff account.' });
      filter.dept = staff.dept;
    }
    if (!['student', 'staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'You are not authorized to download this attachment.' });
    }

    const request = await findRequest(req.params.id, filter);
    const attachment = request?.attachments?.[0];
    if (!attachment) return res.status(404).json({ message: 'Attachment not found.' });

    const filePath = path.join(uploadDirectory, path.basename(attachment.storageName));
    return res.download(filePath, attachment.originalName, (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: 'Stored attachment is unavailable.' });
    });
  } catch (error) {
    console.error('Download request attachment error:', error);
    return res.status(500).json({ message: 'Unable to download attachment.' });
  }
});

// UPDATE REQUEST STATUS, COMMENTS, DEPARTMENT OR ASSIGNEE
router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    if (!['staff', 'admin'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'Only staff and admin can update requests.',
      });
    }

    const { status, comment, dept, assignee } = req.body;

    if (status && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Invalid request status.',
      });
    }

    if (req.user.role === 'staff' && (dept !== undefined || assignee !== undefined)) {
      return res.status(403).json({ message: 'Only admins can change request offices or staff assignments.' });
    }

    if (dept !== undefined && !ALLOWED_DEPARTMENTS.includes(dept)) {
      return res.status(400).json({ message: 'Invalid request department.' });
    }

    const filter = {};
    if (req.user.role === 'staff') {
      const staff = await User.findById(req.user.id).select('dept');
      if (!staff || !staff.dept) {
        return res.status(403).json({
          message: 'No department is assigned to this staff account.',
        });
      }
      filter.dept = staff.dept;
    }

    const request = await findRequest(req.params.id, filter);
    if (!request) {
      return res.status(404).json({
        message: 'Request not found or you are not authorized to update it.',
      });
    }

    const staffUser = await User.findById(req.user.id).select('name');
    const actorName = staffUser?.name || req.user.role;
    const now = new Date();
    const previousStatus = request.status;
    const previousDept = request.dept;
    const previousAssignee = String(request.assignee || '');
    const trimmedComment = typeof comment === 'string' ? comment.trim() : '';

    let notificationMessage = '';

    // CHANGE STATUS
    if (status && status !== request.status) {
      request.status = status;
      request.timeline.push({
        status,
        at: now,
        by: actorName,
        note: trimmedComment,
      });
      notificationMessage = `${request.requestId} is now ${status.toLowerCase()}.`;
    }

    // ADD COMMENT (even when status also changed!)
    if (trimmedComment) {
      request.comments.push({
        by: actorName,
        text: trimmedComment,
        at: now,
      });
      if (!notificationMessage) {
        notificationMessage = `New note on ${request.requestId}.`;
      }
    }

    // CHANGE DEPARTMENT
    if (dept && dept !== request.dept) {
      request.dept = dept;
      request.timeline.push({
        status: request.status,
        at: now,
        by: actorName,
        note: `Passed to ${dept}`,
      });

      if (request.assignee) {
        const currentAssignee = await User.findById(request.assignee).select('role dept');
        if (!currentAssignee || currentAssignee.role !== 'staff' || currentAssignee.dept !== dept) {
          request.assignee = null;
        }
      }
      notificationMessage = `${request.requestId} has been passed to another office.`;
    }

    // ASSIGN REQUEST TO AN ACTIVE STAFF MEMBER IN THE REQUEST DEPARTMENT
    if (assignee !== undefined) {
      if (assignee === null || assignee === '') {
        request.assignee = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(assignee)) {
          return res.status(400).json({ message: 'Invalid assignee.' });
        }
        const assignedStaff = await User.findOne({
          _id: assignee,
          role: 'staff',
          isActive: { $ne: false },
        }).select('dept');
        if (!assignedStaff || assignedStaff.dept !== request.dept) {
          return res.status(400).json({ message: 'Choose an active staff member from the request department.' });
        }
        request.assignee = assignedStaff._id;
      }
    }

    await request.save();

    const statusChanged = request.status !== previousStatus;
    const departmentChanged = request.dept !== previousDept;
    const assignmentChanged = String(request.assignee || '') !== previousAssignee;
    const hasComment = Boolean(trimmedComment);
    const requestChanged = statusChanged || departmentChanged || assignmentChanged || hasComment;
    const updateText = notificationMessage || `${request.requestId} was updated by ${actorName}.`;

    if (requestChanged) {
      await notifyRequestStakeholders(request, {
        studentText: updateText,
        departmentText: `${request.requestId} was updated in your department.`,
        adminText: `${request.requestId} was updated by ${actorName}.`,
        assigneeText: request.assignee ? `${request.requestId} was updated in your assigned queue.` : null,
      });
    }

    const updatedRequest = await Request.findById(request._id)
      .populate('studentId', 'name email usn')
      .populate('assignee', 'name email');

    return res.json({
      message: 'Request updated successfully!',
      request: updatedRequest,
    });
  } catch (error) {
    console.error('Update request error:', error);
    return res.status(500).json({
      message: 'Failed to update request.',
      error: error.message,
    });
  }
});

module.exports = router;
