import React, { useContext, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import {
  auth, googleProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail, sendEmailVerification
} from '../../config/firebase';
import { Mail, Lock, User, AlertCircle, CheckCircle2 } from 'lucide-react';

const ERRORS = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead, or reset your password.',
  'auth/weak-password': 'Please choose a password with at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-blocked': 'The sign-in popup was blocked. Allow popups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not available right now.'
};
const friendly = (err) => ERRORS[err?.code] || 'Something went wrong. Please try again.';

const inputWrap = { position: 'relative' };
const inputIcon = { position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--text-muted))', display: 'flex' };
const inputStyle = { paddingLeft: '2.25rem' };

export default function CustomerAuth({ title = 'Sign in to your account', subtitle }) {
  const { ensureCustomerProfile } = useContext(AppContext);
  const [mode, setMode] = useState('signin'); // signin | signup | reset
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = () => run(async () => {
    await signInWithPopup(auth, googleProvider);
    await ensureCustomerProfile();
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'reset') {
      run(async () => {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo(`If an account exists for ${email.trim()}, we've sent a password reset link.`);
        setMode('signin');
      });
      return;
    }
    if (mode === 'signup') {
      if (password.length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
      run(async () => {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
        await ensureCustomerProfile({ name: name.trim() });
        sendEmailVerification(cred.user).catch(() => {});
      });
      return;
    }
    run(async () => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      await ensureCustomerProfile();
    });
  };

  const heading = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : title;

  return (
    <div className="card" style={{ padding: '1.75rem', maxWidth: '440px', width: '100%' }}>
      <h2 style={{ fontSize: '1.3rem', fontWeight: '800', margin: '0 0 0.35rem' }}>{heading}</h2>
      <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', margin: '0 0 1.25rem', lineHeight: 1.5 }}>
        {mode === 'reset'
          ? 'Enter your email and we will send you a link to set a new password.'
          : subtitle || 'Track your orders, save addresses and keep your wishlist across devices.'}
      </p>

      {error && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', backgroundColor: 'hsl(var(--destructive-bg, 0 86% 97%))', color: 'hsl(var(--destructive, 0 72% 51%))', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.82rem', marginBottom: '1rem' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} /> <span>{error}</span>
        </div>
      )}
      {info && (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', backgroundColor: 'hsl(var(--success-bg))', color: 'hsl(var(--success))', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.82rem', marginBottom: '1rem' }}>
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '1px' }} /> <span>{info}</span>
        </div>
      )}

      {mode !== 'reset' && (
        <>
          <button type="button" className="btn btn-outline" onClick={handleGoogle} disabled={busy}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', padding: '0.7rem', fontWeight: '700' }}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
            </svg>
            Continue with Google
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'hsl(var(--text-muted))', fontSize: '0.75rem', margin: '1rem 0' }}>
            <span style={{ flex: 1, height: '1px', backgroundColor: 'hsl(var(--border))' }}></span>
            or with email
            <span style={{ flex: 1, height: '1px', backgroundColor: 'hsl(var(--border))' }}></span>
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {mode === 'signup' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="cust-name">Full name</label>
            <div style={inputWrap}>
              <span style={inputIcon}><User size={16} /></span>
              <input id="cust-name" className="form-input" style={inputStyle} value={name} onChange={e => setName(e.target.value)} autoComplete="name" required />
            </div>
          </div>
        )}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="cust-email">Email</label>
          <div style={inputWrap}>
            <span style={inputIcon}><Mail size={16} /></span>
            <input id="cust-email" type="email" className="form-input" style={inputStyle} value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
          </div>
        </div>
        {mode !== 'reset' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label className="form-label" htmlFor="cust-password">Password</label>
              {mode === 'signin' && (
                <button type="button" onClick={() => { setMode('reset'); setError(''); }} style={{ background: 'none', border: 'none', color: 'hsl(var(--primary))', fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer', padding: 0 }}>
                  Forgot password?
                </button>
              )}
            </div>
            <div style={inputWrap}>
              <span style={inputIcon}><Lock size={16} /></span>
              <input id="cust-password" type="password" className="form-input" style={inputStyle} value={password} onChange={e => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 8 : undefined} required />
            </div>
          </div>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ padding: '0.7rem', fontWeight: '800' }}>
          {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
        </button>
      </form>

      <div style={{ marginTop: '1rem', fontSize: '0.82rem', textAlign: 'center', color: 'hsl(var(--text-muted))' }}>
        {mode === 'signin' ? (
          <>New here? <button type="button" onClick={() => { setMode('signup'); setError(''); }} style={{ background: 'none', border: 'none', color: 'hsl(var(--primary))', fontWeight: '700', cursor: 'pointer', padding: 0 }}>Create an account</button></>
        ) : (
          <button type="button" onClick={() => { setMode('signin'); setError(''); }} style={{ background: 'none', border: 'none', color: 'hsl(var(--primary))', fontWeight: '700', cursor: 'pointer', padding: 0 }}>Back to sign in</button>
        )}
      </div>
    </div>
  );
}
