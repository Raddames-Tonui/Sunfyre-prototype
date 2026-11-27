import React, { useState } from 'react';
import { toast } from 'sonner';
import { useNavigate } from '@tanstack/react-router';
import { useAuth } from '@/context/AuthContext';
import { gatePath } from '@/lib/authEvents';
import { isEmail } from '@/lib/validation';
import { Button } from '@/components/ui/Button';
import './AuthModal.css';

interface Props {
  onClose: () => void;
  onSuccess?: () => void;
  defaultMode?: 'login' | 'register';
}

export const AuthModal: React.FC<Props> = ({ onClose, onSuccess, defaultMode = 'register' }) => {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = (k: string, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.email) errs.email = 'Email is required';
    else if (!isEmail(form.email)) errs.email = 'Invalid email';
    if (!form.password) errs.password = 'Password is required';
    else if (mode === 'register' && (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))) errs.password = 'Min 8 characters with a letter and a number';
    if (mode === 'register') {
      if (!form.firstName) errs.firstName = 'First name is required';
      if (!form.lastName) errs.lastName = 'Last name is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true); setFormError(null);
    const out = mode === 'login'
      ? await login({ email: form.email.trim(), password: form.password })
      : await register({ first_name: form.firstName, last_name: form.lastName, email: form.email.trim(), password: form.password });
    setLoading(false);
    switch (out.status) {
      case 'success':
        toast.success(mode === 'login' ? 'Welcome back!' : `Account created! Welcome, ${form.firstName}!`);
        if (out.gate) { onClose(); void navigate({ to: gatePath(out.gate) as any }); return; }
        onSuccess?.(); onClose(); break;
      case 'mfa_required':
        onClose(); void navigate({ to: '/auth/mfa-verify', search: { challengeId: out.challengeId, method: out.method, channel: out.channel } as any }); break;
      case 'captcha_required':
        onClose(); void navigate({ to: '/login' }); break;   // the full page renders the captcha
      case 'account_locked': setFormError('This account is temporarily locked. Try again later.'); break;
      default:
        if (out.fields && Object.keys(out.fields).length) setErrors(out.fields); else setFormError(out.message);
    }
  };

  return (
    <div className="auth-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="auth-modal">
        <div className="auth-modal__header">
          <div className="auth-modal__logo">
            <span className="auth-modal__logo-main">Heathrow</span>
          </div>
          <button className="auth-modal__close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div className="auth-modal__body">
          <h2 className="auth-modal__title">{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
          <p className="auth-modal__sub">
            {mode === 'login' ? 'Sign in with your email address' : 'Join Heathrow Reserve & Collect'}
          </p>

          {formError && <p className="auth-form__error" role="alert" style={{ marginBottom: 8 }}>{formError}</p>}
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {mode === 'register' && (
              <div className="auth-form__row">
                <div className="auth-form__field">
                  <input placeholder="First Name" value={form.firstName} onChange={(e) => update('firstName', e.target.value)} className={`auth-form__input ${errors.firstName ? 'auth-form__input--error' : ''}`} />
                  {errors.firstName && <p className="auth-form__error">{errors.firstName}</p>}
                </div>
                <div className="auth-form__field">
                  <input placeholder="Last Name" value={form.lastName} onChange={(e) => update('lastName', e.target.value)} className={`auth-form__input ${errors.lastName ? 'auth-form__input--error' : ''}`} />
                  {errors.lastName && <p className="auth-form__error">{errors.lastName}</p>}
                </div>
              </div>
            )}
            <div className="auth-form__field">
              <input type="email" placeholder="Email Address" value={form.email} onChange={(e) => update('email', e.target.value)} className={`auth-form__input ${errors.email ? 'auth-form__input--error' : ''}`} />
              {errors.email && <p className="auth-form__error">{errors.email}</p>}
            </div>
            <div className="auth-form__field">
              <input type="password" placeholder="Password" value={form.password} onChange={(e) => update('password', e.target.value)} className={`auth-form__input ${errors.password ? 'auth-form__input--error' : ''}`} />
              {errors.password && <p className="auth-form__error">{errors.password}</p>}
            </div>
            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          <div className="auth-modal__switch">
            {mode === 'login' ? (
              <>Don't have an account?{' '}<button onClick={() => setMode('register')} className="auth-modal__switch-btn">Register now →</button></>
            ) : (
              <>Already registered?{' '}<button onClick={() => setMode('login')} className="auth-modal__switch-btn">Sign in →</button></>
            )}
          </div>
        </div>

        <div className="auth-modal__bears">
          <div className="auth-modal__bear auth-modal__bear--left">🐻</div>
          <div className="auth-modal__bear auth-modal__bear--right">🧸</div>
        </div>
      </div>
    </div>
  );
};
