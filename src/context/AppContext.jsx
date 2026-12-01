import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DEMO_USERS, SEED_REQUESTS, SEED_POSTS, SEED_AVAILABILITY, SEED_NOTIFICATIONS, SERVICE_TYPES,
} from '../data/bmsce';
import { api } from '../services/api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const load = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};

const normalizeRequest = (r) => ({
  ...r,
  id: r.requestId || r._id || r.id,
  _id: r._id,
  studentId: typeof r.studentId === 'object' && r.studentId !== null ? (r.studentId._id || r.studentId.id) : r.studentId,
  studentName: r.studentName || (typeof r.studentId === 'object' && r.studentId !== null ? r.studentId.name : '') || '',
  usn: r.usn || (typeof r.studentId === 'object' && r.studentId !== null ? r.studentId.usn : '') || '',
  assignee: typeof r.assignee === 'object' && r.assignee !== null ? r.assignee.name : r.assignee ?? null,
  assigneeId: typeof r.assignee === 'object' && r.assignee !== null ? (r.assignee._id || r.assignee.id) : r.assigneeId || null,
  comments: Array.isArray(r.comments) ? r.comments : [],
  attachments: Array.isArray(r.attachments) ? r.attachments : [],
  timeline: Array.isArray(r.timeline)
    ? r.timeline.map((t) => ({ ...t, s: t.s || t.status }))
    : [],
});

export function AppProvider({ children }) {
  const [users, setUsers] = useState(() => load('us_users', DEMO_USERS));
  const [user, setUser] = useState(() => load('us_session', null));
  const [requests, setRequests] = useState(() => load('us_requests', SEED_REQUESTS));
  const [posts, setPosts] = useState(() => load('us_posts', SEED_POSTS));
  const [availability, setAvailability] = useState(() => load('us_avail', SEED_AVAILABILITY));
  const [notifications, setNotifications] = useState(() => load('us_notifs', SEED_NOTIFICATIONS));
  const [toast, setToast] = useState('');
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState('');
  const [postsLoading, setPostsLoading] = useState(false);
  const [postsError, setPostsError] = useState('');
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [notificationsUpdating, setNotificationsUpdating] = useState(false);

  useEffect(() => { try { localStorage.setItem('us_users', JSON.stringify(users)); } catch { /* ignore */ } }, [users]);
  useEffect(() => { try { localStorage.setItem('us_session', JSON.stringify(user)); } catch { /* ignore */ } }, [user]);
  useEffect(() => { try { localStorage.setItem('us_requests', JSON.stringify(requests)); } catch { /* ignore */ } }, [requests]);
  useEffect(() => { try { localStorage.setItem('us_posts', JSON.stringify(posts)); } catch { /* ignore */ } }, [posts]);
  useEffect(() => { try { localStorage.setItem('us_avail', JSON.stringify(availability)); } catch { /* ignore */ } }, [availability]);
  useEffect(() => { try { localStorage.setItem('us_notifs', JSON.stringify(notifications)); } catch { /* ignore */ } }, [notifications]);

  // Check backend health on mount
  useEffect(() => {
    api.healthCheck().then((healthy) => {
      setIsBackendConnected(healthy);
    });
  }, []);

  // Load requests from backend when authenticated with a JWT token
  const fetchRequests = useCallback(async (activeUser, quiet = false) => {
    const targetUser = activeUser || user;
    if (!targetUser || !localStorage.getItem('us_token')) return;
    if (!quiet) setRequestsLoading(true);
    setRequestsError('');
    try {
      const data = await api.getRequests(targetUser);
      if (Array.isArray(data)) {
        setRequests(data.map(normalizeRequest));
        setIsBackendConnected(true);
      }
    } catch (err) {
      setRequestsError(err.message || 'Failed to load requests.');
    } finally {
      if (!quiet) setRequestsLoading(false);
    }
  }, [user]);

  const fetchPosts = useCallback(async () => {
    if (!localStorage.getItem('us_token')) return;
    setPostsLoading(true);
    setPostsError('');
    try {
      const data = await api.getPosts();
      if (Array.isArray(data)) setPosts(data);
    } catch (err) {
      setPostsError(err.message || 'Failed to load UniHelp posts.');
    } finally {
      setPostsLoading(false);
    }
  }, []);

  const fetchNotifications = useCallback(async (quiet = false) => {
    if (!localStorage.getItem('us_token')) return;
    if (!quiet) setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const data = await api.getNotifications();
      if (Array.isArray(data)) {
        setNotifications(data.map((n) => ({
          ...n,
          id: n._id || n.id,
          at: n.createdAt || n.at,
        })));
      }
    } catch (err) {
      setNotificationsError(err.message || 'Failed to load notifications.');
    } finally {
      if (!quiet) setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !localStorage.getItem('us_token')) return undefined;
    fetchRequests(user);
    fetchPosts();
    fetchNotifications();
    const refreshInterval = window.setInterval(() => {
      fetchRequests(user, true);
      fetchNotifications(true);
    }, 30000);
    return () => window.clearInterval(refreshInterval);
  }, [user, fetchRequests, fetchPosts, fetchNotifications]);

  const say = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  }, []);

  const notify = (userId, text) =>
    setNotifications((n) => [{ id: 'n' + Date.now() + Math.random(), userId, text, at: new Date().toISOString(), read: false }, ...n]);

  /* ---------- Authentication ---------- */
  const login = async (identifier, password) => {
    // 1. Try real backend MongoDB API
    try {
      const data = await api.login(identifier, password);
      if (data?.token && data?.user) {
        localStorage.setItem('us_token', data.token);
        setUser(data.user);
        setIsBackendConnected(true);
        return true;
      }
    } catch (err) {
      // Only fall back to offline demo accounts when backend is unreachable
      if (err?.status) return false;
    }

    // 2. Offline fallback (for demo accounts & offline lab review)
    const id = identifier.trim().toLowerCase();
    const found = users.find((u) => (u.email.toLowerCase() === id || (u.usn && u.usn.toLowerCase() === id)) && u.password === password);
    if (!found) return false;
    setUser(found);
    return true;
  };

  const register = async (data) => {
    // 1. Try real backend MongoDB API
    try {
      const res = await api.register(data);
      if (res?.token && res?.user) {
        localStorage.setItem('us_token', res.token);
        setUser(res.user);
        setIsBackendConnected(true);
        return { ok: true };
      }
    } catch (err) {
      // Surface real backend validation/duplicate errors instead of falling back
      if (err?.status) {
        return { ok: false, error: err.message || 'Registration failed.' };
      }
    }

    if (users.some((u) => u.email.toLowerCase() === data.email.toLowerCase() || u.usn?.toLowerCase() === data.usn.toLowerCase())) {
      return { ok: false, error: 'An account with this email or USN already exists.' };
    }
    const u = { id: 'u' + Date.now(), role: 'student', ...data };
    setUsers((x) => [...x, u]);
    setUser(u);
    return { ok: true };
  };

  const updateStudentProfile = async ({ cluster, section }) => {
    const updatedFields = { cluster: cluster.trim(), section: section.trim() };
    if (localStorage.getItem('us_token')) {
      try {
        const response = await api.updateStudentProfile(updatedFields);
        if (!response?.user) throw new Error('The server did not return the updated profile.');
        setUser(response.user);
        setIsBackendConnected(true);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || 'Unable to update profile.' };
      }
    }

    const updatedUser = { ...user, ...updatedFields };
    setUser(updatedUser);
    setUsers((current) => current.map((entry) => entry.id === user.id ? { ...entry, ...updatedFields } : entry));
    return { ok: true };
  };

  const createAdminAccount = async ({ role, name, email, password, usn, branch, sem, dept, title, cluster, section }) => {
    const details = {
      role,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      ...(role === 'student' ? { usn: usn.trim().toUpperCase(), branch, sem: Number(sem) } : {}),
      ...(role === 'staff' ? { dept, title: title.trim() || 'Staff' } : {}),
      ...(role === 'admin' ? { title: title.trim() || 'System Administrator' } : {}),
      cluster: cluster.trim(),
      section: section.trim(),
    };

    if (localStorage.getItem('us_token')) {
      const result = await api.createAdminAccount(details);
      if (!result?.user) throw new Error('The server did not return the created account.');
      const created = { ...result.user, id: result.user.id || result.user._id };
      setUsers((current) => [created, ...current.filter((existing) => existing.id !== created.id)]);
      return { user: created, offline: false };
    }

    if (users.some((existing) => existing.email?.toLowerCase() === details.email || (details.usn && existing.usn?.toUpperCase() === details.usn))) {
      throw new Error('An account with this email or USN already exists.');
    }

    const created = { id: `u${Date.now()}`, ...details };
    setUsers((current) => [created, ...current]);
    return { user: created, offline: true };
  };

  const fetchAdminUsers = useCallback(async () => {
    if (!localStorage.getItem('us_token')) return;
    const result = await api.getAdminUsers();
    if (!Array.isArray(result?.users)) throw new Error('The server returned an invalid users list.');
    setUsers(result.users.map((entry) => ({ ...entry, id: entry.id || entry._id })));
  }, []);

  const logout = () => {
    localStorage.removeItem('us_token');
    localStorage.removeItem('us_session');
    setUser(null);
  };

  /* ---------- Requests ---------- */
  const createRequest = async ({ type, item, details, location, file }) => {
    const svc = SERVICE_TYPES[type]?.items?.find((i) => i.id === item) || { name: 'Service Request', dept: 'academics' };

    if (localStorage.getItem('us_token')) {

      const res = await api.createRequest({ type, item, title: svc.name, dept: svc.dept, details, location, file });
      if (!res?.request) throw new Error('The server did not return the created request.');
      const created = normalizeRequest(res.request);
      setRequests((r) => [created, ...r]);
      await fetchNotifications();
      return created;
    }

    if (file) throw new Error('File uploads require a signed-in backend session. No file was uploaded.');
    const now = new Date().toISOString();
    const req = {
      id: 'UNI-' + (1046 + requests.length), type, item, title: svc.name, dept: svc.dept,
      studentId: user?.id, studentName: user?.name, usn: user?.usn, details, location,
      status: 'Assigned', createdAt: now, assignee: null, comments: [],
      timeline: [{ s: 'Submitted', at: now }, { s: 'Assigned', at: now }],
    };
    setRequests((r) => [req, ...r]);
    notify(user?.id, `${req.id} submitted and sent to the department.`);
    return req;
  };

  const updateRequest = async (id, { status, comment, assignee, dept }) => {
    if (localStorage.getItem('us_token')) {
      const payload = {};
      if (status) payload.status = status;
      if (comment) payload.comment = comment;
      if (assignee !== undefined) payload.assignee = assignee;
      if (dept) payload.dept = dept;
      const res = await api.updateRequest(id, payload);
      if (!res?.request) throw new Error('The server did not return the updated request.');
      const updated = normalizeRequest(res.request);
      setRequests((rs) => rs.map((r) => (r.id === id || r._id === id ? updated : r)));
      await fetchNotifications();
      return updated;
    }

    const now = new Date().toISOString();
    let target;
    setRequests((rs) => rs.map((r) => {
      if (r.id !== id) return r;
      const next = { ...r };
      if (status && status !== r.status) {
        next.status = status;
        next.timeline = [...r.timeline, { s: status, at: now }];
      }
      if (comment) next.comments = [...r.comments, { by: user?.name, text: comment, at: now }];
      if (assignee !== undefined) next.assignee = assignee;
      if (dept) next.dept = dept;
      target = next;
      return next;
    }));

    const r = requests.find((x) => x.id === id);
    if (r && status && status !== r.status) notify(r.studentId, `${id} is now ${status.toLowerCase()}.`);
    else if (r && comment) notify(r.studentId, `New comment on ${id}.`);

    return target;
  };

  /* ---------- UniHelp ---------- */
  const addPost = async (p) => {
    if (localStorage.getItem('us_token')) {
      setPostsError('');
      try {
        const res = await api.createPost(p);
        if (!res?.post) throw new Error('The server did not return the posted question.');
        setPosts((ps) => [res.post, ...ps]);
        return res.post;
      } catch (err) {
        setPostsError(err.message || 'Failed to post question.');
        throw err;
      }
    }
    const created = { id: 'p' + Date.now(), author: user?.name, role: user?.role, createdAt: new Date().toISOString(), votes: 0, voted: false, accepted: null, answers: [], suggest: null, ...p };
    setPosts((ps) => [created, ...ps]);
    return created;
  };

  const votePost = async (id) => {
    if (localStorage.getItem('us_token')) {
      setPostsError('');
      try {
        const result = await api.votePost(id);
        setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, ...result } : p)));
        return result;
      } catch (err) {
        setPostsError(err.message || 'Failed to vote on question.');
        throw err;
      }
    }
    setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, voted: !p.voted, votes: p.votes + (p.voted ? -1 : 1) } : p)));
  };

  const addAnswer = async (postId, text) => {
    if (localStorage.getItem('us_token')) {
      setPostsError('');
      try {
        const res = await api.addAnswer(postId, text);
        if (!res?.answer) throw new Error('The server did not return the answer.');
        setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, answers: [...p.answers, res.answer] } : p)));
        return res.answer;
      } catch (err) {
        setPostsError(err.message || 'Failed to add answer.');
        throw err;
      }
    }
    const answer = { id: 'a' + Date.now(), author: user?.name, role: user?.role, votes: 0, voted: false, createdAt: new Date().toISOString(), text };
    setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, answers: [...p.answers, answer] } : p)));
    return answer;
  };

  const voteAnswer = async (postId, answerId) => {
    if (localStorage.getItem('us_token')) {
      setPostsError('');
      try {
        const result = await api.voteAnswer(postId, answerId);
        setPosts((ps) => ps.map((p) => (p.id !== postId ? p : { ...p, answers: p.answers.map((a) => (a.id === answerId ? { ...a, ...result } : a)) })));
        return result;
      } catch (err) {
        setPostsError(err.message || 'Failed to vote on answer.');
        throw err;
      }
    }
    setPosts((ps) => ps.map((p) => (p.id !== postId ? p : { ...p, answers: p.answers.map((a) => (a.id === answerId ? { ...a, voted: !a.voted, votes: a.votes + (a.voted ? -1 : 1) } : a)) })));
  };

  const acceptAnswer = async (postId, answerId) => {
    if (localStorage.getItem('us_token')) {
      setPostsError('');
      try {
        const result = await api.acceptAnswer(postId, answerId);
        setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, accepted: result.accepted } : p)));
        return result.accepted;
      } catch (err) {
        setPostsError(err.message || 'Failed to update accepted answer.');
        throw err;
      }
    }
    setPosts((ps) => ps.map((p) => (p.id === postId ? { ...p, accepted: p.accepted === answerId ? null : answerId } : p)));
  };

  /* ---------- Availability ---------- */
  const setOffice = async (id, patch) => {
    setAvailability((a) => a.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: new Date().toISOString() } : o)));
    try {
      await api.updateAvailability(id, patch);
    } catch {
      // Local fallback
    }
  };

  /* ---------- Notifications ---------- */
  const markAllRead = async () => {
    if (localStorage.getItem('us_token')) {
      setNotificationsUpdating(true);
      setNotificationsError('');
      try {
        await api.markAllNotificationsRead();
        setNotifications((n) => n.map((x) => ({ ...x, read: true })));
      } catch (err) {
        setNotificationsError(err.message || 'Failed to mark notifications as read.');
      } finally {
        setNotificationsUpdating(false);
      }
      return;
    }
    setNotifications((n) => n.map((x) => (x.userId === user?.id ? { ...x, read: true } : x)));
  };

  const resetDemo = () => {
    ['us_users', 'us_requests', 'us_posts', 'us_avail', 'us_notifs', 'us_token', 'us_session'].forEach((k) => localStorage.getItem(k) && localStorage.removeItem(k));
    setUsers(DEMO_USERS); setRequests(SEED_REQUESTS); setPosts(SEED_POSTS);
    setAvailability(SEED_AVAILABILITY); setNotifications(SEED_NOTIFICATIONS);
    say('Demo data reset');
  };

  const value = {
    user, users, login, register, updateStudentProfile, createAdminAccount, fetchAdminUsers, logout,
    requests, requestsLoading, requestsError, fetchRequests, createRequest, updateRequest,
    posts, addPost, votePost, addAnswer, voteAnswer, acceptAnswer,
    postsLoading, postsError, fetchPosts,
    availability, setOffice,
    notifications: localStorage.getItem('us_token') ? notifications : notifications.filter((n) => n.userId === user?.id),
    notificationsLoading, notificationsError, notificationsUpdating, fetchNotifications, markAllRead,
    say, resetDemo,
    isBackendConnected,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Ctx.Provider>
  );
}
