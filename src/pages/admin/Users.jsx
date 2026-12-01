import { useEffect, useMemo, useState } from 'react';
import { KeyRound, Pencil, Plus, Power, Search, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, Field, Modal, PageHead } from '../../components/ui';
import { BRANCHES, DEPARTMENTS } from '../../data/bmsce';

const freshForm = () => ({
  role: 'student', name: '', email: '', password: '', usn: '', branch: 'CS', sem: '3',
  dept: 'academics', title: '', cluster: '', section: '',
});

export default function Users() {
  const {
    user: currentUser,
    users,
    departments,
    createAdminAccount,
    updateAdminUser,
    toggleUserStatus,
    resetUserPassword,
    fetchAdminUsers,
    say,
  } = useApp();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [cluster, setCluster] = useState('all');
  const [section, setSection] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(freshForm);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editSaving, setEditSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  const deptOptions = departments.length ? departments : DEPARTMENTS;
  const clusters = useMemo(() => [...new Set(users.map((u) => u.cluster?.trim()).filter(Boolean))].sort(), [users]);
  const sections = useMemo(() => [...new Set(users.filter((u) => cluster === 'all' || u.cluster === cluster).map((u) => u.section?.trim()).filter(Boolean))].sort(), [users, cluster]);
  const list = users
    .filter((u) => (role === 'all' ? true : u.role === role))
    .filter((u) => (cluster === 'all' ? true : u.cluster === cluster))
    .filter((u) => (section === 'all' ? true : u.section === section))
    .filter((u) => `${u.name || ''} ${u.email || ''} ${u.usn || ''}`.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    fetchAdminUsers().catch((error) => setNotice({ tone: 'bad', text: error.message || 'Unable to load accounts from the server.' }));
  }, [fetchAdminUsers]);

  const submitAccount = async (event) => {
    event.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const result = await createAdminAccount(form);
      const label = form.role[0].toUpperCase() + form.role.slice(1);
      setNotice({
        tone: 'ok',
        text: result.offline
          ? `${label} account created in this browser for ${result.user.email}. It is not shared with the database or other devices.`
          : `${label} account created for ${result.user.email}.`,
      });
      setForm(freshForm());
      setShowCreate(false);
    } catch (error) {
      setNotice({ tone: 'bad', text: error.message || 'Unable to create account.' });
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (account) => {
    setEditTarget(account);
    setEditForm({
      name: account.name || '',
      email: account.email || '',
      role: account.role || 'student',
      usn: account.usn || '',
      branch: account.branch || 'CS',
      sem: account.sem || 1,
      dept: account.dept || 'academics',
      title: account.title || '',
      cluster: account.cluster || '',
      section: account.section || '',
    });
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (editSaving || !editTarget) return;
    setEditSaving(true);
    setNotice(null);
    try {
      await updateAdminUser(editTarget.id, editForm);
      setNotice({ tone: 'ok', text: `Updated account for ${editForm.name}.` });
      setEditTarget(null);
    } catch (error) {
      setNotice({ tone: 'bad', text: error.message || 'Unable to update user.' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleStatus = async (account) => {
    setNotice(null);
    try {
      const nextActive = account.isActive === false;
      await toggleUserStatus(account.id, nextActive);
      say(nextActive ? `${account.name} reactivated` : `${account.name} deactivated`);
    } catch (error) {
      setNotice({ tone: 'bad', text: error.message || 'Unable to update status.' });
    }
  };

  const submitResetPassword = async (event) => {
    event.preventDefault();
    if (resetSaving || !resetTarget) return;
    setResetSaving(true);
    setNotice(null);
    try {
      const res = await resetUserPassword(resetTarget.id, newPassword);
      setNotice({ tone: 'ok', text: res.message || `Password reset for ${resetTarget.name}.` });
      setResetTarget(null);
      setNewPassword('');
    } catch (error) {
      setNotice({ tone: 'bad', text: error.message || 'Unable to reset password.' });
    } finally {
      setResetSaving(false);
    }
  };

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  return (
    <>
      <PageHead title="Users" sub={`${list.length} of ${users.length} accounts`}>
        <button className="btn primary" type="button" onClick={() => { setShowCreate((open) => !open); setNotice(null); }}>
          {showCreate ? <X size={15} /> : <UserPlus size={15} />}
          {showCreate ? 'Close' : 'Create user'}
        </button>
      </PageHead>
      {notice && <p role="status" style={{ display: 'block', whiteSpace: 'normal', marginBottom: 16, padding: '10px 12px', borderRadius: 9, border: `1px solid ${notice.tone === 'ok' ? 'var(--ok-border)' : 'var(--bad-border)'}`, color: notice.tone === 'ok' ? 'var(--ok)' : 'var(--bad)', background: notice.tone === 'ok' ? 'var(--ok-soft)' : 'var(--bad-soft)' }}>{notice.text}</p>}
      {showCreate && <Card style={{ marginBottom: 20 }}>
        <div style={{ marginBottom: 16 }}>
          <h2>Create account</h2>
          <p className="small muted" style={{ marginTop: 4 }}>Choose the account role. Admin and staff creation is only available here to an administrator.</p>
        </div>
        <div className="chips" role="group" aria-label="Account type" style={{ marginBottom: 18 }}>
          {['student', 'staff', 'admin'].map((accountRole) => <button key={accountRole} type="button" className={`chip ${form.role === accountRole ? 'on' : ''}`} aria-pressed={form.role === accountRole} onClick={() => setForm((current) => ({ ...current, role: accountRole }))} style={{ textTransform: 'capitalize' }}>{accountRole}</button>)}
        </div>
        <form className="stack" onSubmit={submitAccount}>
          <div className="grid c2">
            <Field label="Full name"><input className="input" required autoComplete="name" value={form.name} onChange={set('name')} placeholder="Full name" /></Field>
            <Field label="Email"><input className="input" type="email" required autoComplete="email" value={form.email} onChange={set('email')} placeholder="name@bmsce.ac.in" /></Field>
            <Field label="Initial password"><input className="input" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="At least 8 characters" /></Field>
            {form.role === 'student' && <>
              <Field label="USN"><input className="input" required value={form.usn} onChange={set('usn')} placeholder="Student USN" /></Field>
              <Field label="Branch"><select className="select" value={form.branch} onChange={set('branch')}>{BRANCHES.map((branch) => <option key={branch.code} value={branch.code}>{branch.code} · {branch.name}</option>)}</select></Field>
              <Field label="Semester"><select className="select" value={form.sem} onChange={set('sem')}>{[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => <option key={semester} value={semester}>{semester}</option>)}</select></Field>
            </>}
            {form.role === 'staff' && <>
              <Field label="Department"><select className="select" required value={form.dept} onChange={set('dept')}>{deptOptions.map((department) => <option key={department.id || department.code} value={department.id || department.code}>{department.name}</option>)}</select></Field>
              <Field label="Job title"><input className="input" value={form.title} onChange={set('title')} placeholder="Optional" /></Field>
            </>}
            {form.role === 'admin' && <Field label="Job title"><input className="input" value={form.title} onChange={set('title')} placeholder="System Administrator" /></Field>}
            {(form.role === 'student' || form.role === 'staff') && <>
              <Field label="Cluster"><input className="input" value={form.cluster} onChange={set('cluster')} placeholder="Optional cluster" /></Field>
              <Field label="Section"><input className="input" value={form.section} onChange={set('section')} placeholder="Optional section" /></Field>
            </>}
          </div>
          <div className="row wrap">
            <button className="btn primary" type="submit" disabled={saving}><Plus size={15} />{saving ? 'Creating…' : `Create ${form.role} account`}</button>
            {!localStorage.getItem('us_token') && <span className="tag warn">Local demo: this browser only</span>}
          </div>
        </form>
      </Card>}
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <div className="search"><Search size={15} /><input className="input" placeholder="Search name, email or USN" value={q} onChange={(event) => setQ(event.target.value)} /></div>
      </div>
      <div className="row wrap" style={{ marginBottom: 20 }}>
        <div className="field"><label htmlFor="cluster-filter">Cluster</label><select id="cluster-filter" className="select" value={cluster} onChange={(event) => { setCluster(event.target.value); setSection('all'); }}><option value="all">All clusters</option>{clusters.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
        <div className="field"><label htmlFor="section-filter">Section</label><select id="section-filter" className="select" value={section} onChange={(event) => setSection(event.target.value)}><option value="all">All sections</option>{sections.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
      </div>
      <div className="chips" style={{ marginBottom: 20 }}>
        {['all', 'student', 'staff', 'admin'].map((accountRole) => <button key={accountRole} className={`chip ${role === accountRole ? 'on' : ''}`} onClick={() => setRole(accountRole)} style={{ textTransform: 'capitalize' }}>{accountRole}</button>)}
      </div>
      <Card flush>
        <table>
          <thead><tr><th>Name</th><th className="hide-sm">Email</th><th>Role</th><th className="hide-sm">Cluster</th><th className="hide-sm">Section</th><th className="hide-sm">Detail</th><th>Actions</th></tr></thead>
          <tbody>
            {list.map((account) => {
              const isInactive = account.isActive === false;
              const isSelf = account.id === currentUser?.id || account.email === currentUser?.email;
              return (
                <tr key={account.id} style={isInactive ? { opacity: 0.65 } : undefined}>
                  <td style={{ fontWeight: 500 }}>
                    {account.name}
                    {isInactive && <span className="badge bad" style={{ marginLeft: 8 }}>Inactive</span>}
                  </td>
                  <td className="hide-sm muted">{account.email}</td>
                  <td><span className="tag" style={{ textTransform: 'capitalize' }}>{account.role}</span></td>
                  <td className="hide-sm muted">{account.cluster || '—'}</td>
                  <td className="hide-sm muted">{account.section || '—'}</td>
                  <td className="hide-sm muted">{account.usn || deptOptions.find((department) => (department.id || department.code) === account.dept)?.name || account.title || '—'}</td>
                  <td>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <button type="button" className="btn sm" title="Edit user" onClick={() => openEdit(account)}>
                        <Pencil size={12} /> Edit
                      </button>
                      <button type="button" className="btn sm" title="Reset password" onClick={() => { setResetTarget(account); setNewPassword(''); }}>
                        <KeyRound size={12} /> Reset
                      </button>
                      {!isSelf && (
                        <button type="button" className="btn sm ghost" title={isInactive ? 'Reactivate' : 'Deactivate'} onClick={() => handleToggleStatus(account)}>
                          <Power size={12} /> {isInactive ? 'Enable' : 'Disable'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="small faint" style={{ marginTop: 12 }}>Public sign-up remains student-only. Admin account creation and resets are restricted to this admin screen.</p>

      {editTarget && (
        <Modal title={`Edit ${editTarget.name}`} onClose={() => setEditTarget(null)}>
          <form className="stack" onSubmit={saveEdit}>
            <Field label="Full name">
              <input className="input" required value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            <Field label="Email">
              <input className="input" type="email" required value={editForm.email} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))} />
            </Field>
            {editForm.role === 'student' && (
              <>
                <Field label="USN"><input className="input" required value={editForm.usn} onChange={(e) => setEditForm((f) => ({ ...f, usn: e.target.value }))} /></Field>
                <div className="grid c2">
                  <Field label="Branch">
                    <select className="select" value={editForm.branch} onChange={(e) => setEditForm((f) => ({ ...f, branch: e.target.value }))}>
                      {BRANCHES.map((b) => <option key={b.code} value={b.code}>{b.code}</option>)}
                    </select>
                  </Field>
                  <Field label="Semester">
                    <select className="select" value={editForm.sem} onChange={(e) => setEditForm((f) => ({ ...f, sem: Number(e.target.value) }))}>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </Field>
                </div>
              </>
            )}
            {editForm.role === 'staff' && (
              <Field label="Department">
                <select className="select" value={editForm.dept} onChange={(e) => setEditForm((f) => ({ ...f, dept: e.target.value }))}>
                  {deptOptions.map((d) => <option key={d.id || d.code} value={d.id || d.code}>{d.name}</option>)}
                </select>
              </Field>
            )}
            {editForm.role !== 'student' && (
              <Field label="Job title">
                <input className="input" value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} />
              </Field>
            )}
            <div className="grid c2">
              <Field label="Cluster"><input className="input" value={editForm.cluster} onChange={(e) => setEditForm((f) => ({ ...f, cluster: e.target.value }))} /></Field>
              <Field label="Section"><input className="input" value={editForm.section} onChange={(e) => setEditForm((f) => ({ ...f, section: e.target.value }))} /></Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" className="btn primary" disabled={editSaving}>{editSaving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}

      {resetTarget && (
        <Modal title={`Reset Password · ${resetTarget.name}`} onClose={() => setResetTarget(null)}>
          <form className="stack" onSubmit={submitResetPassword}>
            <Field label="New password (minimum 8 characters)">
              <input
                className="input"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setResetTarget(null)}>Cancel</button>
              <button type="submit" className="btn primary" disabled={resetSaving}>{resetSaving ? 'Resetting…' : 'Reset password'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
