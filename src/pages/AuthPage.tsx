import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  RefreshCw,
  LogOut,
  CalendarCheck,
  Bell,
  ShoppingCart,
} from 'lucide-react';
import { mapAuthErrorMessage, useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/ui/Logo';

type AuthMode = 'login' | 'register' | 'reset' | 'guest';

export const AuthPage: React.FC = () => {
  const {
    firebaseUser,
    needsEmailVerification,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    continueAsGuest,
    sendPasswordReset,
    resendVerificationEmail,
    refreshUserSession,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'guest') {
      const cleanName = name.trim();
      if (!cleanName) {
        setError('Please enter your name to continue as a guest.');
        return;
      }
      try {
        continueAsGuest(cleanName);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start guest session.');
      }
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordReset(cleanEmail);
        setInfo('Password reset link sent. Check your inbox and spam folder.');
      } catch (err) {
        setError(mapAuthErrorMessage(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(cleanEmail, password);
      } else {
        await registerWithEmail(name.trim(), cleanEmail, password);
      }
    } catch (err) {
      setError(mapAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#E3E8E5] rounded-2xl p-8">
          <div className="mb-6">
            <Logo size="md" />
          </div>
          <h1 className="text-xl font-bold text-[#181D1A] mb-2">Verify your email address</h1>
          <p className="text-sm text-[#4B5650] leading-relaxed mb-5">
            We sent a verification link to{' '}
            <span className="font-medium text-[#181D1A]">{firebaseUser.email}</span>. Click the
            link in your email, then refresh below to enter your private workspace.
          </p>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#EDF6F1] border border-[#C5E2D3] text-sm text-[#1F5B41]">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                setInfo(null);
                try {
                  const verified = await refreshUserSession();
                  if (!verified) {
                    setInfo('Still waiting for email verification. Please click the link in your inbox.');
                  }
                } catch (err) {
                  setError(mapAuthErrorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              {busy ? 'Checking...' : "I've verified my email"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await resendVerificationEmail();
                  setInfo('A fresh verification email has been sent.');
                } catch (err) {
                  setError(mapAuthErrorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8E5] bg-white text-sm font-medium text-[#181D1A] hover:bg-[#F2F5F3] transition-colors cursor-pointer disabled:opacity-50"
            >
              Resend verification email
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={logout}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#6E7B73] hover:text-[#181D1A] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] grid lg:grid-cols-12">
      {/* Left Brand & Value Column */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 xl:p-16 bg-white border-r border-[#E3E8E5]">
        <div>
          <Logo size="lg" />
        </div>

        <div className="max-w-lg">
          <h1 className="text-4xl font-bold tracking-tight text-[#181D1A] leading-[1.15] mb-4">
            Know what you own before it expires.
          </h1>
          <p className="text-base text-[#4B5650] leading-relaxed mb-10">
            ExpiryMate keeps your fridge, pantry, medicine cabinet, and household essentials calmly
            organized with exact countdowns, timely reminders, and effortless shopping lists.
          </p>

          <div className="space-y-6 border-t border-[#E3E8E5] pt-8">
            <div className="flex items-start gap-4">
              <div className="w-9 h-9 rounded-xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center shrink-0 mt-0.5">
                <CalendarCheck className="w-[18px] h-[18px]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#181D1A]">Clear daily priorities</h2>
                <p className="text-sm text-[#4B5650] mt-0.5">
                  Instantly see what expires today, within 3 days, and within the week in your local
                  timezone.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-9 h-9 rounded-xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center shrink-0 mt-0.5">
                <ShoppingCart className="w-[18px] h-[18px]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#181D1A]">
                  One-tap restocking & shopping lists
                </h2>
                <p className="text-sm text-[#4B5650] mt-0.5">
                  Move finished or expired products straight to category-grouped shopping lists.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-9 h-9 rounded-xl bg-[#EDF6F1] text-[#2E7D5B] flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-[18px] h-[18px]" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#181D1A]">
                  Private cloud sync & smart reminders
                </h2>
                <p className="text-sm text-[#4B5650] mt-0.5">
                  Your household inventory stays private to your account with customizable reminder
                  windows.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#6E7B73]">
          ExpiryMate — Private household inventory and expiry tracking.
        </p>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden mb-8">
            <Logo size="md" />
          </div>

          <div className="bg-white border border-[#E3E8E5] rounded-2xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[#181D1A]">
                {mode === 'login'
                  ? 'Sign in to ExpiryMate'
                  : mode === 'register'
                    ? 'Create your account'
                    : mode === 'guest'
                      ? 'Continue as a guest'
                      : 'Reset your password'}
              </h2>
              <p className="text-sm text-[#4B5650] mt-1">
                {mode === 'login'
                  ? 'Access your private pantry, reminders, and shopping lists.'
                  : mode === 'register'
                    ? 'Start tracking groceries and household expiry dates in seconds.'
                    : mode === 'guest'
                      ? 'Enter your name to start right away. Your data is saved on this device.'
                      : 'Enter your email and we will send a password reset link.'}
              </p>
            </div>

            {/* Segmented Mode Tabs */}
            {mode !== 'guest' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F5F3] rounded-xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#181D1A] shadow-xs'
                      : 'text-[#4B5650] hover:text-[#181D1A]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setInfo(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#181D1A] shadow-xs'
                      : 'text-[#4B5650] hover:text-[#181D1A]'
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {/* Quick Access Options: Google & Guest */}
            {mode !== 'reset' && mode !== 'guest' && (
              <>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleSignIn}
                    className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#CFD7D2] bg-white hover:bg-[#F8FAF9] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Continue with Google
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setMode('guest');
                      setError(null);
                      setInfo(null);
                    }}
                    className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#E3E8E5] bg-[#F8FAF9] hover:bg-[#EDF6F1] hover:border-[#C5E2D3] text-sm font-medium text-[#181D1A] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <UserIcon className="w-4 h-4 text-[#2E7D5B]" />
                    Continue as Guest
                  </button>
                </div>

                <div className="relative my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#E3E8E5]" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-[#6E7B73]">or continue with email</span>
                  </div>
                </div>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#EDF6F1] border border-[#C5E2D3] text-xs text-[#1F5B41] leading-relaxed">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{info}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {(mode === 'register' || mode === 'guest') && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                    {mode === 'guest' ? 'Your name' : 'Full name'}
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#6E7B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      autoFocus={mode === 'guest'}
                      placeholder="Alex Rivera"
                      autoComplete="name"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B] transition-colors"
                    />
                  </div>
                </div>
              )}

              {mode !== 'guest' && (
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#4B5650] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6E7B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B] transition-colors"
                    />
                  </div>
                </div>
              )}

              {mode !== 'reset' && mode !== 'guest' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-[#4B5650]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError(null);
                          setInfo(null);
                        }}
                        className="text-xs font-medium text-[#2E7D5B] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6E7B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B] transition-colors"
                    />
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-[#4B5650] mb-1.5"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6E7B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#E3E8E5] bg-white text-[#181D1A] placeholder:text-[#9AA69F] focus:border-[#2E7D5B] transition-colors"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2E7D5B] text-white text-sm font-medium hover:bg-[#246649] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'register'
                      ? 'Create account'
                      : mode === 'guest'
                        ? 'Continue as Guest'
                        : 'Send reset link'}
                {!busy && <ArrowRight className="w-4 h-4" />}
              </button>

              {(mode === 'reset' || mode === 'guest') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setInfo(null);
                  }}
                  className="w-full py-2 text-xs font-medium text-[#4B5650] hover:text-[#181D1A] cursor-pointer"
                >
                  Back to sign in
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
