import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Stethoscope, UserRound } from 'lucide-react';
import { getLanguages, getMe, login } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card, Input, Label } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  const roleStored = useAuthStore((s) => s.role);
  const setAuth = useAuthStore((s) => s.setAuth);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  const [role, setRole] = useState('patient');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState('');

  const { data: langData } = useQuery({
    queryKey: ['languages'],
    queryFn: getLanguages,
    staleTime: 1000 * 60 * 10,
  });

  const { data: meData, isError: meError } = useQuery({
    queryKey: ['me', token],
    queryFn: getMe,
    enabled: Boolean(token),
    retry: false,
  });

  useEffect(() => {
    if (meError && token) {
      logout();
    }
  }, [meError, token, logout]);

  useEffect(() => {
    if (meData?.user) {
      setUser(meData.user);
      const effectiveRole = meData.role || roleStored;
      if (effectiveRole === 'doctor') {
        navigate('/doctor/queue', { replace: true });
      } else if (effectiveRole === 'patient') {
        navigate('/patient/join', { replace: true });
      }
    }
  }, [meData, roleStored, setUser, navigate]);

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: (data) => {
      setAuth({ token: data.token, role: data.role, user: data.user });
      if (data.role === 'doctor') {
        navigate('/doctor/queue');
      } else {
        navigate('/patient/join');
      }
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setFieldError('');
    loginMutation.reset();

    if (role === 'patient') {
      const cleanPhone = phone.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
        setFieldError('Please enter your 10-digit mobile number.');
        return;
      }
      if (!/^\d{4,6}$/.test(pin.trim())) {
        setFieldError('Please enter your 4 to 6 digit numeric PIN.');
        return;
      }
      loginMutation.mutate({ role: 'patient', phone: cleanPhone, pin: pin.trim() });
    } else {
      if (!email.trim() || !email.includes('@')) {
        setFieldError('Please enter your doctor email address.');
        return;
      }
      if (password.length < 4) {
        setFieldError('Please enter your password.');
        return;
      }
      loginMutation.mutate({ role: 'doctor', email: email.trim(), password });
    }
  };

  const fillSampleCredentials = () => {
    setFieldError('');
    loginMutation.reset();
    if (role === 'patient') {
      setPhone('9830011223');
      setPin('1234');
    } else {
      setEmail('ananya.sen@ghartak.org');
      setPassword('doctor123');
    }
  };

  const languages = langData?.languages || [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/', label: 'Sign In' },
          { to: '/register', label: 'Create Account' },
        ]}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Clinical context panel */}
          <section className="lg:col-span-6 space-y-6 pt-2">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-teal-800">
                Outpatient Care Communication
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl leading-tight">
                Clear visits from waiting room to home care.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Patients describe symptoms in their own language before entering the clinic. Doctors review a structured summary, verify every medicine dose, and send spoken and printable home instructions.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h2 className="text-sm font-bold text-slate-900">For Patients</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Join with your doctor&apos;s OPD code, speak your symptoms, listen back to confirm, and take home clear medicine schedules.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">For Doctors</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Scan token-ordered pre-visit summaries in 30 seconds, verify back-translations before approval, and track patient understanding.
                </p>
              </div>
            </div>

            {languages.length > 0 ? (
              <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-slate-800">Supported languages:</span>
                {languages.map((lang, idx) => (
                  <React.Fragment key={lang.code}>
                    <span className="indic-text">{lang.nativeName}</span>
                    {idx < languages.length - 1 ? <span aria-hidden="true">·</span> : null}
                  </React.Fragment>
                ))}
              </div>
            ) : null}
          </section>

          {/* Role & Login Form Card */}
          <section className="lg:col-span-6">
            <Card className="p-6 sm:p-8">
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Sign in to GharTak</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Choose your role to continue.
                  </p>
                </div>

                {/* Role Selector */}
                <div
                  role="tablist"
                  aria-label="Account role"
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={role === 'patient'}
                    onClick={() => {
                      setRole('patient');
                      setFieldError('');
                      loginMutation.reset();
                    }}
                    className={cn(
                      'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                      role === 'patient'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Patient</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={role === 'doctor'}
                    onClick={() => {
                      setRole('doctor');
                      setFieldError('');
                      loginMutation.reset();
                    }}
                    className={cn(
                      'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                      role === 'doctor'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Doctor</span>
                  </button>
                </div>

                {fieldError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                  >
                    {fieldError}
                  </div>
                ) : null}

                {loginMutation.isError ? <ErrorAlert error={loginMutation.error} /> : null}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {role === 'patient' ? (
                    <>
                      <div>
                        <Label htmlFor="login-phone">Mobile Number</Label>
                        <Input
                          id="login-phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel"
                          placeholder="e.g. 9830011223"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="font-mono text-lg"
                        />
                      </div>
                      <div>
                        <Label htmlFor="login-pin">4-Digit PIN</Label>
                        <Input
                          id="login-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete="current-password"
                          placeholder="Enter PIN"
                          value={pin}
                          onChange={(e) => setPin(e.target.value)}
                          className="font-mono text-lg"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <Label htmlFor="login-email">Doctor Email</Label>
                        <Input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          placeholder="doctor@hospital.org"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="login-password">Password</Label>
                        <Input
                          id="login-password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Enter password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  <Button
                    type="submit"
                    size="patient"
                    className="w-full"
                    disabled={loginMutation.isPending}
                  >
                    <span>{loginMutation.isPending ? 'Signing in...' : role === 'patient' ? 'Sign In as Patient' : 'Sign In as Doctor'}</span>
                    <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </Button>
                </form>

                <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <button
                    type="button"
                    onClick={fillSampleCredentials}
                    className="font-medium text-teal-800 hover:underline underline-offset-4 cursor-pointer"
                  >
                    {role === 'patient' ? 'Fill sample patient login' : 'Fill sample doctor login'}
                  </button>
                  <Link
                    to="/register"
                    className="font-semibold text-slate-800 hover:text-teal-800 hover:underline underline-offset-4"
                  >
                    New user? Register
                  </Link>
                </div>
              </div>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
