import React, { useState, useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import {
  auth, googleProvider, signInWithPopup, signInWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification
} from '../../config/firebase';
import { ShieldCheck, AlertCircle, Lock, Mail, Eye, EyeOff, ArrowRight, Clock, CheckCircle2, LogOut } from 'lucide-react';

const AUTH_ERRORS = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-blocked': 'The sign-in popup was blocked by the browser. Allow popups and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
  'auth/unauthorized-domain': 'This domain is not authorized for sign-in. Add it under Firebase Authentication → Settings → Authorized domains.',
  'permission-denied': 'Permission denied. Check that the Firestore security rules are deployed.'
};

const friendlyError = (err) => AUTH_ERRORS[err?.code] || err?.message || 'Something went wrong. Please try again.';

const styles = {
  page: { minHeight: '85vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', padding: '2rem 1rem', color: '#f8fafc' },
  card: { width: '100%', maxWidth: '440px', backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '16px', padding: '2.5rem 2rem', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', position: 'relative', overflow: 'hidden' },
  accent: { position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'linear-gradient(90deg, #0d9488, #14b8a6, #2dd4bf)' },
  iconBox: { width: '56px', height: '56px', borderRadius: '14px', backgroundColor: 'rgba(13, 148, 136, 0.15)', border: '1px solid rgba(20, 184, 166, 0.3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', color: '#14b8a6' },
  title: { fontSize: '1.6rem', fontWeight: '800', margin: '0 0 0.35rem', letterSpacing: '-0.02em', color: '#ffffff' },
  subtitle: { fontSize: '0.85rem', color: '#94a3b8', margin: 0, lineHeight: '1.5' },
  label: { display: 'block', fontSize: '0.8rem', fontWeight: '700', color: '#cbd5e1', marginBottom: '0.4rem' },
  inputIcon: { position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', display: 'flex', alignItems: 'center' },
  input: { width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.6rem', backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', color: '#ffffff', fontSize: '0.9rem', outline: 'none' },
  primaryBtn: { width: '100%', padding: '0.85rem', backgroundColor: '#0d9488', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: '800', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' },
  secondaryBtn: { width: '100%', padding: '0.8rem', backgroundColor: '#ffffff', color: '#1e293b', border: '1px solid #cbd5e1', borderRadius: '8px', fontWeight: '700', fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem' },
  ghostBtn: { width: '100%', padding: '0.7rem', backgroundColor: 'transparent', color: '#94a3b8', border: '1px solid #334155', borderRadius: '8px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' },
  linkBtn: { background: 'none', border: 'none', color: '#14b8a6', cursor: 'pointer', fontSize: '0.78rem', fontWeight: '600', padding: 0 },
  error: { backgroundColor: '#450a0a', border: '1px solid #991b1b', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', color: '#fca5a5', fontSize: '0.82rem', lineHeight: '1.4' },
  info: { backgroundColor: 'rgba(13, 148, 136, 0.12)', border: '1px solid rgba(20, 184, 166, 0.4)', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', color: '#99f6e4', fontSize: '0.82rem', lineHeight: '1.4' },
  divider: { display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#64748b', fontSize: '0.75rem', margin: '0.25rem 0' },
  footer: { marginTop: '1.5rem', textAlign: 'center', fontSize: '0.72rem', color: '#64748b', borderTop: '1px solid #334155', paddingTop: '1rem' }
};

export default function AdminLogin() {
  const { storeSettings, authUser, staffRecord, requestStaffAccess, signOutStaff } = useContext(AppContext);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const storeName = storeSettings?.storeName || 'AyuMedCare';

  const run = async (fn) => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setErrorMsg(friendlyError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignIn = (e) => {
    e.preventDefault();
    run(() => signInWithEmailAndPassword(auth, email.trim(), password));
  };

  const handleGoogleSignIn = () => run(() => signInWithPopup(auth, googleProvider));

  const handleForgotPassword = () => {
    if (!email.trim()) {
      setErrorMsg('Enter your email address above first, then click "Forgot password?".');
      return;
    }
    run(async () => {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg(`If an account exists for ${email.trim()}, a password reset link has been sent.`);
    });
  };

  const handleResendVerification = () => run(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    setInfoMsg(`Verification email sent to ${auth.currentUser.email}. Open the link, then click "I've verified my email".`);
  });

  // Reload the user and force a fresh ID token so the new email_verified claim reaches Firestore rules
  const handleCheckVerified = () => run(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    if (!auth.currentUser.emailVerified) {
      setErrorMsg('Your email is not verified yet. Open the link in the verification email first.');
    }
  });

  const handleRequestAccess = () => run(async () => {
    await requestStaffAccess();
    setInfoMsg('Access request sent. A Super Admin must approve it before you can open the admin panel.');
  });

  const handleSignOut = () => run(() => signOutStaff());

  // ---------- Which screen to show ----------
  let screen = 'signin';
  if (authUser) {
    if (!authUser.emailVerified) screen = 'verify';
    else if (!staffRecord) screen = 'noaccess';
    else if (staffRecord.status === 'pending') screen = 'pending';
    else screen = 'noaccess'; // record exists but not approved or has no role
  }

  const header = {
    signin: { icon: <ShieldCheck size={32} />, title: `${storeName} Admin Portal`, text: 'Sign in with your staff account to manage inventory, orders and store settings.' },
    verify: { icon: <Mail size={32} />, title: 'Verify your email', text: `We need to confirm that ${authUser?.email} belongs to you before granting admin access.` },
    noaccess: { icon: <Lock size={32} />, title: 'No admin access yet', text: `${authUser?.email} is signed in but is not an approved staff account.` },
    pending: { icon: <Clock size={32} />, title: 'Awaiting approval', text: `Your access request for ${authUser?.email} is waiting for a Super Admin to approve it.` }
  }[screen];

  return (
    <div style={styles.page} className="animate-fade-in">
      <div style={styles.card}>
        <div style={styles.accent}></div>

        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={styles.iconBox}>{header.icon}</div>
          <h2 style={styles.title}>{header.title}</h2>
          <p style={styles.subtitle}>{header.text}</p>
        </div>

        {errorMsg && (
          <div style={styles.error} className="animate-fade-in">
            <AlertCircle size={18} style={{ color: '#ef4444', flexShrink: 0, marginTop: '2px' }} />
            <div>{errorMsg}</div>
          </div>
        )}

        {infoMsg && (
          <div style={styles.info} className="animate-fade-in">
            <CheckCircle2 size={18} style={{ color: '#14b8a6', flexShrink: 0, marginTop: '2px' }} />
            <div>{infoMsg}</div>
          </div>
        )}

        {screen === 'signin' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <button type="button" style={styles.secondaryBtn} onClick={handleGoogleSignIn} disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
              </svg>
              Continue with Google
            </button>

            <div style={styles.divider}>
              <span style={{ flex: 1, height: '1px', backgroundColor: '#334155' }}></span>
              or sign in with email
              <span style={{ flex: 1, height: '1px', backgroundColor: '#334155' }}></span>
            </div>

            <form onSubmit={handleEmailSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div>
                <label style={styles.label} htmlFor="admin-email">Email</label>
                <div style={{ position: 'relative' }}>
                  <div style={styles.inputIcon}><Mail size={18} /></div>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={styles.input}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label style={{ ...styles.label, marginBottom: 0 }} htmlFor="admin-password">Password</label>
                  <button type="button" style={styles.linkBtn} onClick={handleForgotPassword} disabled={busy}>
                    Forgot password?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <div style={styles.inputIcon}><Lock size={18} /></div>
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ ...styles.input, paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0, display: 'flex' }}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button type="submit" style={{ ...styles.primaryBtn, opacity: busy ? 0.7 : 1 }} disabled={busy}>
                <span>{busy ? 'Signing in…' : 'Sign In to Admin'}</span> {!busy && <ArrowRight size={18} />}
              </button>
            </form>
          </div>
        )}

        {screen === 'verify' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button type="button" style={styles.primaryBtn} onClick={handleResendVerification} disabled={busy}>
              Send verification email
            </button>
            <button type="button" style={styles.ghostBtn} onClick={handleCheckVerified} disabled={busy}>
              I've verified my email
            </button>
          </div>
        )}

        {screen === 'noaccess' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {!staffRecord && (
              <button type="button" style={styles.primaryBtn} onClick={handleRequestAccess} disabled={busy}>
                Request admin access
              </button>
            )}
            {staffRecord && (
              <p style={{ ...styles.subtitle, textAlign: 'center' }}>
                Your staff record is not active. Contact a Super Admin.
              </p>
            )}
          </div>
        )}

        {screen !== 'signin' && (
          <button type="button" style={{ ...styles.ghostBtn, marginTop: '0.75rem' }} onClick={handleSignOut} disabled={busy}>
            <LogOut size={14} /> Sign out and use another account
          </button>
        )}

        <div style={styles.footer}>
          🔒 Access is granted only to approved staff accounts.
        </div>
      </div>
    </div>
  );
}
