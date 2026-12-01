const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_uniserve';

const { app } = require('../server');
const { seedDemoData } = require('../seed');
const { uploadDirectory } = require('../middleware/uploadMiddleware');

let mongod;
let server;
let baseUrl;
const uploadedFilesToClean = [];

const api = async (path, { method = 'GET', token, body, isFormData = false } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, ok: res.ok, data: json };
};

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('uniserve_test'));
  await seedDemoData();

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
  for (const storageName of uploadedFilesToClean) {
    fs.unlink(path.join(uploadDirectory, path.basename(storageName)), () => {});
  }
});

test('UniServe full API integration workflow', async (t) => {
  let studentToken;
  let staffToken;
  let adminToken;
  let createdRequestId;
  let createdPostId;
  let createdAnswerId;
  let createdAptId;

  await t.test('GET /api/health reports healthy and connected', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.db, 'connected');
  });

  await t.test('Auth: login seeded accounts and GET /api/auth/me', async () => {
    const s = await api('/api/auth/login', { method: 'POST', body: { email: '1BM24CS001', password: 'demo123' } });
    assert.equal(s.status, 200);
    assert.ok(s.data.token);
    studentToken = s.data.token;

    const st = await api('/api/auth/login', { method: 'POST', body: { email: 'kavitha@bmsce.ac.in', password: 'demo123' } });
    assert.equal(st.status, 200);
    staffToken = st.data.token;

    const ad = await api('/api/auth/login', { method: 'POST', body: { email: 'admin@bmsce.ac.in', password: 'demo123' } });
    assert.equal(ad.status, 200);
    adminToken = ad.data.token;

    const me = await api('/api/auth/me', { token: studentToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.usn, '1BM24CS001');
  });

  await t.test('Auth: register new student, update profile, change password', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Student',
        email: 'test.cs24@bmsce.ac.in',
        password: 'Password123',
        usn: '1BM24CS099',
        branch: 'CS',
        sem: 3,
      },
    });
    assert.equal(reg.status, 201);
    const tok = reg.data.token;

    const prof = await api('/api/auth/profile', {
      method: 'PATCH',
      token: tok,
      body: { cluster: 'CSE-B', section: 'B' },
    });
    assert.equal(prof.status, 200);
    assert.equal(prof.data.user.cluster, 'CSE-B');

    const pw = await api('/api/auth/password', {
      method: 'PATCH',
      token: tok,
      body: { currentPassword: 'Password123', newPassword: 'NewPassword123' },
    });
    assert.equal(pw.status, 200);

    const loginNew = await api('/api/auth/login', {
      method: 'POST',
      body: { email: '1BM24CS099', password: 'NewPassword123' },
    });
    assert.equal(loginNew.status, 200);
  });

  await t.test('Requests: create (with PDF upload), fetch single, update status + comment, download attachment', async () => {
    const form = new FormData();
    form.append('type', 'document');
    form.append('item', 'bonafide');
    form.append('details', 'Requesting bonafide certificate for passport verification.');
    const pdfBlob = new Blob(['%PDF-1.4\n%test\n'], { type: 'application/pdf' });
    form.append('attachment', pdfBlob, 'proof.pdf');

    const created = await api('/api/requests', {
      method: 'POST',
      token: studentToken,
      body: form,
      isFormData: true,
    });
    assert.equal(created.status, 201);
    createdRequestId = created.data.request.requestId;
    if (created.data.request.attachments?.[0]?.storageName) {
      uploadedFilesToClean.push(created.data.request.attachments[0].storageName);
    }
    assert.match(createdRequestId, /^UNI-\d+$/);

    const single = await api(`/api/requests/${createdRequestId}`, { token: studentToken });
    assert.equal(single.status, 200);
    assert.equal(single.data.requestId, createdRequestId);

    // Update both status and comment in one PATCH
    const updated = await api(`/api/requests/${createdRequestId}`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'In review', comment: 'Checking admissions record.' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.request.status, 'In review');
    assert.equal(updated.data.request.comments.length, 1);
    assert.equal(updated.data.request.comments[0].text, 'Checking admissions record.');

    const dlRes = await fetch(`${baseUrl}/api/requests/${createdRequestId}/attachment`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(dlRes.status, 200);
    const buf = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(buf.subarray(0, 5).toString(), '%PDF-');

    // Also verify legacy 'file' FormData field works without Multer LIMIT_UNEXPECTED_FILE
    const formWithFileField = new FormData();
    formWithFileField.append('type', 'document');
    formWithFileField.append('item', 'bonafide');
    formWithFileField.append('details', 'Requesting bonafide certificate using file field.');
    formWithFileField.append('file', new Blob(['%PDF-1.4\n%test2\n'], { type: 'application/pdf' }), 'proof2.pdf');

    const createdViaFile = await api('/api/requests', {
      method: 'POST',
      token: studentToken,
      body: formWithFileField,
      isFormData: true,
    });
    assert.equal(createdViaFile.status, 201);
    if (createdViaFile.data.request.attachments?.[0]?.storageName) {
      uploadedFilesToClean.push(createdViaFile.data.request.attachments[0].storageName);
    }
  });

  await t.test('Availability & Appointments: watch office, book appointment, update availability notifies student, confirm appointment', async () => {
    const watch = await api('/api/availability/av2/watch', {
      method: 'PATCH',
      token: studentToken,
    });
    assert.equal(watch.status, 200);
    assert.equal(watch.data.subscribed, true);

    const apt = await api('/api/appointments', {
      method: 'POST',
      token: studentToken,
      body: { officeId: 'av2', slot: 'Today, 3:30 PM', reason: 'Need signature on scholarship bonafide.' },
    });
    assert.equal(apt.status, 201);
    createdAptId = apt.data.appointment.id;
    assert.match(createdAptId, /^APT-\d+$/);

    // Staff updates availability via PATCH (and PUT also works)
    const availPatch = await api('/api/availability/av2', {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Tentative', note: 'Stepping out for 15 mins' },
    });
    assert.equal(availPatch.status, 200);
    assert.equal(availPatch.data.office.status, 'Tentative');

    const aptConfirm = await api(`/api/appointments/${createdAptId}`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Confirmed', staffNote: 'Come at 3:40 PM' },
    });
    assert.equal(aptConfirm.status, 200);
    assert.equal(aptConfirm.data.appointment.status, 'Confirmed');

    const notifs = await api('/api/notifications', { token: studentToken });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.data.some((n) => n.text.includes('Dean – Academics is now Tentative')));
    assert.ok(notifs.data.some((n) => n.text.includes(createdAptId)));
  });

  await t.test('UniHelp: create post, vote toggle, add answer, vote answer, accept answer (author check), report, delete', async () => {
    const post = await api('/api/posts', {
      method: 'POST',
      token: studentToken,
      body: {
        title: 'Where do I collect my attested marks card?',
        body: 'Is it collected at the exam counter or the department office?',
        category: 'Documents',
      },
    });
    assert.equal(post.status, 201);
    createdPostId = post.data.post.id;

    // Vote then unvote
    const v1 = await api(`/api/posts/${createdPostId}/vote`, { method: 'PATCH', token: staffToken });
    assert.equal(v1.status, 200);
    assert.equal(v1.data.votes, 1);
    assert.equal(v1.data.voted, true);

    const v2 = await api(`/api/posts/${createdPostId}/vote`, { method: 'PATCH', token: staffToken });
    assert.equal(v2.status, 200);
    assert.equal(v2.data.votes, 0);
    assert.equal(v2.data.voted, false);

    // Staff adds answer
    const ans = await api(`/api/posts/${createdPostId}/answers`, {
      method: 'POST',
      token: staffToken,
      body: { text: 'Collect it from the Examination Section counter in Main Block.' },
    });
    assert.equal(ans.status, 201);
    createdAnswerId = ans.data.answer.id;

    // Non-author cannot accept
    const badAccept = await api(`/api/posts/${createdPostId}/answers/${createdAnswerId}/accept`, {
      method: 'PATCH',
      token: staffToken,
    });
    assert.equal(badAccept.status, 403);

    // Author CAN accept (previously broken due to ObjectId vs string comparison!)
    const okAccept = await api(`/api/posts/${createdPostId}/answers/${createdAnswerId}/accept`, {
      method: 'PATCH',
      token: studentToken,
    });
    assert.equal(okAccept.status, 200);
    assert.equal(okAccept.data.accepted, createdAnswerId);

    // Report post
    const rep = await api(`/api/posts/${createdPostId}/report`, {
      method: 'POST',
      token: staffToken,
      body: { reason: 'Duplicate question' },
    });
    assert.equal(rep.status, 201);
    assert.equal(rep.data.reportsCount, 1);

    // Author deletes post
    const del = await api(`/api/posts/${createdPostId}`, { method: 'DELETE', token: studentToken });
    assert.equal(del.status, 200);
  });

  await t.test('Departments & Admin Users & Reports APIs', async () => {
    const depts = await api('/api/departments', { token: adminToken });
    assert.equal(depts.status, 200);
    assert.ok(depts.data.length >= 9);

    const newDept = await api('/api/departments', {
      method: 'POST',
      token: adminToken,
      body: { code: 'sports', name: 'Sports & Athletics', head: 'Sports Officer' },
    });
    assert.equal(newDept.status, 201);

    const updDept = await api('/api/departments/sports', {
      method: 'PATCH',
      token: adminToken,
      body: { head: 'Director of Physical Education' },
    });
    assert.equal(updDept.status, 200);
    assert.equal(updDept.data.department.head, 'Director of Physical Education');

    // Admin creates user, edits, resets password, toggles status
    const usersRes = await api('/api/admin/users', { token: adminToken });
    assert.equal(usersRes.status, 200);
    const targetUser = usersRes.data.users.find((u) => u.usn === '1BM24CS099');
    assert.ok(targetUser);

    const editUser = await api(`/api/admin/users/${targetUser.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { cluster: 'CSE-C', section: 'C' },
    });
    assert.equal(editUser.status, 200);
    assert.equal(editUser.data.user.cluster, 'CSE-C');

    const resetPw = await api(`/api/admin/users/${targetUser.id}/password`, {
      method: 'PATCH',
      token: adminToken,
      body: { newPassword: 'AdminReset99' },
    });
    assert.equal(resetPw.status, 200);

    const disableUser = await api(`/api/admin/users/${targetUser.id}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(disableUser.status, 200);
    assert.equal(disableUser.data.user.isActive, false);

    // Disabled user cannot log in
    const disabledLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: '1BM24CS099', password: 'AdminReset99' },
    });
    assert.equal(disabledLogin.status, 403);

    // Reports endpoint
    const reports = await api('/api/admin/reports', { token: adminToken });
    assert.equal(reports.status, 200);
    assert.ok(reports.data.summary.totalRequests >= 4);
    assert.ok(Array.isArray(reports.data.byStatus));
    assert.ok(Array.isArray(reports.data.byDept));
  });

  await t.test('Notifications: mark single read and clear read', async () => {
    const list = await api('/api/notifications', { token: studentToken });
    assert.equal(list.status, 200);
    const unread = list.data.find((n) => !n.read);
    assert.ok(unread);

    const markOne = await api(`/api/notifications/${unread._id}/read`, {
      method: 'PATCH',
      token: studentToken,
    });
    assert.equal(markOne.status, 200);
    assert.equal(markOne.data.notification.read, true);

    const cleared = await api('/api/notifications', {
      method: 'DELETE',
      token: studentToken,
    });
    assert.equal(cleared.status, 200);
    assert.ok(cleared.data.deletedCount >= 1);
  });
});
