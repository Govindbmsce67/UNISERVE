import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Field } from '../../components/ui';
import { BRANCHES, USN_PATTERN, CAMPUS } from '../../data/bmsce';
import campusIllustration from '../../assets/campus-login.svg';

export default function Register() {
  const { user, register } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', usn: '', email: '', branch: 'CS', sem: 1, cluster: '', section: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const set = (k) => (e) => setF((current) => ({ ...current, [k]: e.target.value }));

  if (user) return <Navigate to={`/${user.role}`} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter your full name.';
    if (!USN_PATTERN.test(f.usn.trim())) er.usn = 'USN looks like 1BM24CS001.';
    if (!f.email.toLowerCase().endsWith('@' + CAMPUS.domain)) er.email = `Use your @${CAMPUS.domain} email.`;
    if (f.password.length < 8) er.password = 'At least 8 characters.';
    if (Object.keys(er).length) return setErrors(er);
    setLoading(true);
    try {
      const res = await register({ ...f, name: f.name.trim(), usn: f.usn.trim().toUpperCase(), sem: Number(f.sem) });
      if (!res.ok) return setErrors({ email: res.error });
      nav('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-shell register-shell">
        <div className="login-landscape" aria-hidden="true"><img src={campusIllustration} alt="" /></div>
        <aside className="login-visual-panel" aria-label="UniServe campus services">
          <div className="login-visual-top"><span className="login-campus-tag"><span /> BMSCE · BENGALURU</span><span className="login-visual-index">02 / 03</span></div>
          <div className="login-visual-copy">
            <span>MADE FOR THE BMSCE COMMUNITY</span>
            <h2>Your campus,<br />in one <em>place.</em></h2>
            <p>Create your UniServe account to follow requests, reach support, and keep campus services close.</p>
          </div>
          <div className="login-visual-bottom"><span className="login-bottom-dot" /> One account. Campus services, connected. <span className="login-bottom-line" /></div>
        </aside>

        <section className="login-form-panel register-form-panel" aria-labelledby="register-title">
          <Link className="login-brand" to="/login" aria-label="UniServe sign in">
            <span className="login-brand-mark">U</span>
            <span><strong>UniServe</strong><small>BMS College of Engineering</small></span>
          </Link>

          <div className="login-form-content register-form-content">
            <span className="login-eyebrow"><i /> START YOUR CAMPUS JOURNEY</span>
            <h1 id="register-title">Create your account</h1>
            <p className="login-intro">For BMSCE students. Use your college details to get started.</p>

            <form className="login-form register-form" onSubmit={submit} noValidate>
              <Field label="Full name" error={errors.name}>
                <input className="input" autoComplete="name" value={f.name} onChange={set('name')} placeholder="Your full name" />
              </Field>
              <Field label="USN" error={errors.usn}>
                <input className="input" autoComplete="off" value={f.usn} onChange={set('usn')} placeholder="1BM24CS001" />
              </Field>
              <Field label="College email" error={errors.email}>
                <input className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} placeholder={`name@${CAMPUS.domain}`} />
              </Field>
              <div className="grid c2 register-selects">
                <Field label="Branch">
                  <select className="select" value={f.branch} onChange={set('branch')}>
                    {BRANCHES.map((b) => <option key={b.code} value={b.code}>{b.code} · {b.name}</option>)}
                  </select>
                </Field>
                <Field label="Semester">
                  <select className="select" value={f.sem} onChange={set('sem')}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <div className="grid c2 register-selects">
                <Field label="Cluster"><input className="input" value={f.cluster} onChange={set('cluster')} placeholder="e.g. CSE-A" /></Field>
                <Field label="Section"><input className="input" value={f.section} onChange={set('section')} placeholder="e.g. A" /></Field>
              </div>
              <Field label="Password" error={errors.password}>
                <div className="login-password-wrap">
                  <input className="input" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={f.password} onChange={set('password')} placeholder="At least 8 characters" />
                  <button className="login-show-password" type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </Field>
              <button className="login-submit" type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'} <span aria-hidden="true">→</span></button>
            </form>

            <p className="login-register">Already registered? <Link to="/login">Sign in</Link></p>
          </div>
          <p className="login-footnote">A simpler way to get things done on campus.</p>
        </section>
      </div>
    </main>
  );
}
