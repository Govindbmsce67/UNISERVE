require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');
const Request = require('./models/Request');
const Post = require('./models/Post');
const Notification = require('./models/Notification');
const { ensureDefaultDepartments } = require('./routes/departmentRoutes');
const { initializeAvailability } = require('./routes/availabilityRoutes');

const d = (daysAgo) => new Date(Date.now() - daysAgo * 864e5);

async function ensureReferenceData() {
  await Promise.all([ensureDefaultDepartments(), initializeAvailability()]);
}

async function seedDemoData() {
  await ensureReferenceData();

  const existingCount = await User.countDocuments();
  if (existingCount > 0) {
    return { seeded: false, reason: 'Users already exist' };
  }

  const demoPasswordHash = await bcrypt.hash('demo123', 10);

  const [student, staff, admin, student2] = await User.create([
    {
      name: 'Aarav Rao',
      email: 'aarav.cs24@bmsce.ac.in',
      password: demoPasswordHash,
      role: 'student',
      usn: '1BM24CS001',
      branch: 'CS',
      sem: 3,
      cluster: 'CSE-A',
      section: 'A',
      isActive: true,
    },
    {
      name: 'Mrs. Kavitha S',
      email: 'kavitha@bmsce.ac.in',
      password: demoPasswordHash,
      role: 'staff',
      dept: 'academics',
      title: 'Office Superintendent',
      isActive: true,
    },
    {
      name: 'Admin',
      email: 'admin@bmsce.ac.in',
      password: demoPasswordHash,
      role: 'admin',
      title: 'System Administrator',
      isActive: true,
    },
    {
      name: 'Meera Nair',
      email: 'meera.is24@bmsce.ac.in',
      password: demoPasswordHash,
      role: 'student',
      usn: '1BM24IS014',
      branch: 'IS',
      sem: 3,
      cluster: 'ISE-A',
      section: 'A',
      isActive: true,
    },
  ]);

  await Request.create([
    {
      requestId: 'UNI-1042',
      type: 'document',
      item: 'bonafide',
      title: 'Bonafide certificate',
      dept: 'academics',
      studentId: student._id,
      details: 'Needed for a scholarship application.',
      status: 'In review',
      assignee: staff._id,
      createdAt: d(2),
      comments: [{ by: 'Mrs. Kavitha S', text: 'Verifying details with the admissions record.', at: d(1) }],
      timeline: [
        { status: 'Submitted', at: d(2), by: 'Student', note: 'Request submitted successfully.' },
        { status: 'Assigned', at: d(2), by: 'UniServe', note: 'Request sent to the department.' },
        { status: 'In review', at: d(1), by: 'Mrs. Kavitha S', note: 'Verifying details.' },
      ],
    },
    {
      requestId: 'UNI-1043',
      type: 'maintenance',
      item: 'classroom',
      title: 'Classroom / lab fault',
      dept: 'estate',
      studentId: student._id,
      details: 'Projector in CSE room 302 does not power on.',
      location: 'CSE Block',
      status: 'Assigned',
      createdAt: d(4),
      timeline: [
        { status: 'Submitted', at: d(4), by: 'Student', note: 'Request submitted successfully.' },
        { status: 'Assigned', at: d(3), by: 'UniServe', note: 'Request sent to the department.' },
      ],
    },
    {
      requestId: 'UNI-1044',
      type: 'service',
      item: 'nodues',
      title: 'Library no-dues',
      dept: 'library',
      studentId: student._id,
      details: 'Semester end clearance.',
      status: 'Resolved',
      createdAt: d(12),
      comments: [{ by: 'Library', text: 'No dues pending. Certificate issued.', at: d(10) }],
      timeline: [
        { status: 'Submitted', at: d(12), by: 'Student' },
        { status: 'Assigned', at: d(12), by: 'UniServe' },
        { status: 'In review', at: d(11), by: 'Library' },
        { status: 'Resolved', at: d(10), by: 'Library', note: 'Certificate issued.' },
      ],
    },
    {
      requestId: 'UNI-1045',
      type: 'document',
      item: 'marks',
      title: 'Marks card copy',
      dept: 'exam',
      studentId: student2._id,
      details: 'Second semester marks card copy.',
      status: 'Submitted',
      createdAt: d(1),
      timeline: [{ status: 'Submitted', at: d(1), by: 'Student' }],
    },
  ]);

  const post1 = await Post.create({
    title: 'How long does a bonafide certificate usually take?',
    body: 'I need one for a bank education loan. Is the request portal faster than visiting the office?',
    category: 'Documents',
    suggest: 'bonafide',
    authorId: student2._id,
    author: student2.name,
    role: 'student',
    voters: [student._id, staff._id],
    answers: [
      {
        authorId: student._id,
        author: student.name,
        role: 'student',
        text: 'Took me two working days through the portal. Carry the printed copy to the office for the stamp.',
        voters: [student2._id],
      },
      {
        authorId: staff._id,
        author: staff.name,
        role: 'staff',
        text: 'Standard processing is two working days. Mention the purpose in the request so we can word it correctly.',
        voters: [student._id, student2._id],
      },
    ],
  });
  post1.accepted = post1.answers[1]._id;
  await post1.save();

  await Post.create({
    title: 'Campus Wi-Fi keeps disconnecting in the library',
    body: 'Anyone else facing this? It drops every few minutes on the second floor.',
    category: 'Technical',
    suggest: 'wifi',
    authorId: student._id,
    author: student.name,
    role: 'student',
    voters: [student2._id],
    answers: [],
  });

  await Notification.create([
    { userId: student._id, text: 'UNI-1042 is now in review.', type: 'request', read: false, createdAt: d(1) },
    { userId: student._id, text: 'UNI-1044 was resolved. Your no-dues certificate is ready.', type: 'request', read: true, createdAt: d(10) },
    { userId: staff._id, text: 'UNI-1042 is assigned to you for review.', type: 'request', read: false, createdAt: d(1) },
    { userId: admin._id, text: 'UniServe backend seed completed.', type: 'system', read: false, createdAt: d(0) },
  ]);

  return { seeded: true };
}

if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(process.env.MONGO_URI);
      const result = await seedDemoData();
      console.log(result.seeded ? 'Demo data seeded successfully!' : `Skipped seed: ${result.reason}`);
    } catch (error) {
      console.error('Seed error:', error);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = { ensureReferenceData, seedDemoData };
