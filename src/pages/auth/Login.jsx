import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Field } from '../../components/ui';
import campusIllustration from '../../assets/campus-login.svg';

export default function Login() {
  const { user, login } = useApp();
  const nav = useNavigate();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [errors, setErrors] = useState({});
  const [forgot, setForgot] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (user) return <Navigate to={`/${user.role}`} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const nextErrors = {};
    if (!id.trim()) nextErrors.id = 'Enter your email or USN';
    if (!pw) nextErrors.pw = 'Enter your password';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      const ok = await login(id.trim(), pw);
      if (!ok) setErrors({ form: 'That email/USN and password combination was not recognized.' });
      else nav('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-shell">
        <div className="login-landscape" aria-hidden="true"><img src={campusIllustration} alt="" /></div>
        <aside className="login-visual-panel" aria-label="Campus services overview">
          <div className="login-visual-top"><span className="login-campus-tag"><span /> BMSCE · BENGALURU</span><span className="login-visual-index">01 / 03</span></div>
          <div className="login-visual-copy">
            <span>ONE CAMPUS. MANY SERVICES.</span>
            <h2>Campus life,<br />a little <em>simpler.</em></h2>
            <p>From certificates to support requests, find the help you need in one calm, connected space.</p>
          </div>
          <div className="login-visual-bottom"><span className="login-bottom-dot" /> Your campus services, all in one place <span className="login-bottom-line" /></div>
        </aside>

        <section className="login-form-panel" aria-labelledby="login-title">
          <Link className="login-brand" to="/login" aria-label="UniServe home">
            <span className="login-brand-mark">U</span>
            <span><strong>UniServe</strong><small>BMS College of Engineering</small></span>
          </Link>

          <div className="login-form-content">
            <span className="login-eyebrow"><i /> YOUR CAMPUS, CONNECTED</span>
            <h1 id="login-title">Welcome back</h1>
            <p className="login-intro">Sign in to manage your campus services and requests.</p>

            <form className="login-form" onSubmit={submit} noValidate>
              <Field label="Email or USN" error={errors.id}>
                <input autoComplete="username" value={id} onChange={(e) => { setId(e.target.value); setErrors((v) => ({ ...v, id: '', form: '' })); }} placeholder="name@bmsce.ac.in or 1BM..." />
              </Field>
              <Field label="Password" error={errors.pw}>
                <div className="login-password-wrap">
                  <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setErrors((v) => ({ ...v, pw: '', form: '' })); }} placeholder="Enter your password" />
                  <button className="login-show-password" type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </Field>
              <button className="login-forgot" type="button" onClick={() => setForgot((v) => !v)}>Forgot password?</button>
              {forgot && <p className="login-notice" role="status">Please contact your college administrator to reset your password.</p>}
              {errors.form && <p className="login-error" role="alert">{errors.form}</p>}
              <button className="login-submit" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span></button>
            </form>

            <p className="login-register">New to UniServe? <Link to="/register">Create an account</Link></p>
          </div>
          <p className="login-footnote">A simpler way to get things done on campus.</p>
        </section>

      </div>
    </main>
  );
}
