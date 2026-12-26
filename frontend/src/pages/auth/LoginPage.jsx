import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { changeLanguage, getMe, googleLogin, login } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useLangStore, useUiLang } from '../../store/useLangStore.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { GoogleButton, OrLine, useGoogleClientId } from '../../components/GoogleButton.jsx';
import { HumanCheck, humanCheckOn } from '../../components/HumanCheck.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { HumdumLogo } from '../../components/HumdumLogo.jsx';
import {
  ArrowRightGlideIcon,
  DoctorStethoscopeIcon,
  KeyCodeIcon,
  PatientHeartIcon,
} from '../../components/icons/index.js';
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
  const [showSecret, setShowSecret] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [checkNo, setCheckNo] = useState(0); // a human-check token works once; a new number asks for a new one
  const { langCode, t } = useUiLang();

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

  const googleOn = Boolean(useGoogleClientId());
  const enter = async (data) => {
    setAuth({ token: data.token, role: data.role, user: data.user });
    const chosen = useLangStore.getState().lang;
    if (data.role === 'patient' && chosen && chosen !== data.user.preferred_language) {
      // The language picked on this screen wins. If saving fails the screens still use it.
      await changeLanguage(chosen).then(setUser).catch(() => {});
    }
    if (data.role === 'doctor') {
      navigate('/doctor/queue');
    } else {
      navigate('/patient/join');
    }
  };

  const loginMutation = useMutation({
    mutationFn: login,
    onError: () => setCheckNo((n) => n + 1),
    onSuccess: enter,
  });

  const googleMutation = useMutation({
    mutationFn: googleLogin,
    onSuccess: enter,
    onError: (err, { credential }) => {
      // New person: carry on to the sign-up form, already signed in to Google.
      if (err.code === 'NO_ACCOUNT') navigate('/register', { state: { role, google: { credential, ...err.detail } } });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setFieldError('');
    loginMutation.reset();
    if (humanCheckOn && !captchaToken) {
      setFieldError(t.errHuman);
      return;
    }

    if (role === 'patient') {
      const cleanPhone = phone.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
        setFieldError(t.errPhone);
        return;
      }
      if (!/^\d{4,6}$/.test(pin.trim())) {
        setFieldError(t.errPin);
        return;
      }
      loginMutation.mutate({ role: 'patient', phone: cleanPhone, pin: pin.trim(), captchaToken });
    } else {
      if (!email.trim() || !email.includes('@')) {
        setFieldError('Please enter your doctor email address.');
        return;
      }
      if (password.length < 4) {
        setFieldError('Please enter your password.');
        return;
      }
      loginMutation.mutate({ role: 'doctor', email: email.trim(), password, captchaToken });
    }
  };

  const fillSampleCredentials = () => {
    setFieldError('');
    loginMutation.reset();
    if (role === 'patient') {
      setPhone('9000000001');
      setPin('1234');
    } else {
      setEmail('doctor@demo.test');
      setPassword('demo-doctor-1');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/', label: t.signIn },
          { to: '/register', label: t.createAccount },
        ]}
      />

      <main lang={langCode} className="indic-text mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">

          <section className="lg:col-span-6 space-y-6 pt-2">
            <div className="space-y-4">
              <HumdumLogo size="lg" showFullForm className="flex mb-7" />
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-4xl leading-tight">
                {t.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                {t.heroBody}
              </p>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 transition-colors duration-150 hover:border-teal-300 dark:hover:border-teal-700">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-50">
                  <PatientHeartIcon className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                  <span>{t.forPatients}</span>
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.forPatientsBody}
                </p>
              </div>
              <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 transition-colors duration-150 hover:border-teal-300 dark:hover:border-teal-700">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-50">
                  <DoctorStethoscopeIcon className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                  <span>{t.forDoctors}</span>
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.forDoctorsBody}
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6">
            <Card className="p-6 sm:p-8">
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{t.signInTitle}</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {t.chooseRole}
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Account role"
                  className="grid grid-cols-2 gap-2.5"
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
                      'group flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer',
                      role === 'patient'
                        ? 'border-teal-500 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-400/25'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-sm sm:text-base font-bold">
                      <PatientHeartIcon className="h-4.5 w-4.5 shrink-0" isActive={role === 'patient'} />
                      <span>{t.patient}</span>
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">Mobile &amp; PIN</span>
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
                      'group flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer',
                      role === 'doctor'
                        ? 'border-teal-500 bg-teal-50 text-teal-900 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-400/25'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-sm sm:text-base font-bold">
                      <DoctorStethoscopeIcon className="h-4.5 w-4.5 shrink-0" isActive={role === 'doctor'} />
                      <span>{t.doctor}</span>
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">OPD Email &amp; Password</span>
                  </button>
                </div>

                {fieldError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                  >
                    {fieldError}
                  </div>
                ) : null}

                {loginMutation.isError ? <ErrorAlert error={loginMutation.error} /> : null}
                {googleMutation.isError && googleMutation.error.code !== 'NO_ACCOUNT' ? <ErrorAlert error={googleMutation.error} /> : null}

                {googleOn ? (
                  <>
                    <GoogleButton onCredential={(credential) => googleMutation.mutate({ role, credential })} />
                    <OrLine />
                  </>
                ) : null}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {role === 'patient' ? (
                    <>
                      <div>
                        <Label htmlFor="login-phone">{t.mobileNumber}</Label>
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
                      <div className="group">
                        <Label htmlFor="login-pin" className="inline-flex items-center gap-1.5">
                          <KeyCodeIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                          <span>{t.pin}</span>
                        </Label>
                        <div className="relative">
                          <Input
                            id="login-pin"
                            type={showSecret ? 'text' : 'password'}
                            inputMode="numeric"
                            maxLength={6}
                            autoComplete="current-password"
                            placeholder="••••"
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            className="font-mono text-lg pr-12"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((v) => !v)}
                            aria-label={showSecret ? 'Hide PIN' : 'Show PIN'}
                            className="absolute right-1 top-1 inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                          >
                            {showSecret ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </div>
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
                        <div className="relative">
                          <Input
                            id="login-password"
                            type={showSecret ? 'text' : 'password'}
                            autoComplete="current-password"
                            placeholder="Enter password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="pr-12"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret((v) => !v)}
                            aria-label={showSecret ? 'Hide password' : 'Show password'}
                            className="absolute right-1 top-1 inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                          >
                            {showSecret ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <HumanCheck key={checkNo} onToken={setCaptchaToken} />

                  <Button
                    type="submit"
                    size="patient"
                    className="group w-full"
                    disabled={loginMutation.isPending}
                  >
                    {loginMutation.isPending ? (
                      <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>{loginMutation.isPending ? t.signingIn : t.signIn}</span>
                    {!loginMutation.isPending ? (
                      <ArrowRightGlideIcon className="h-5 w-5 shrink-0" />
                    ) : null}
                  </Button>
                </form>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={fillSampleCredentials}
                      className="font-medium text-teal-800 dark:text-teal-300 hover:underline underline-offset-4 cursor-pointer transition-colors duration-150"
                    >
                      {t.fillSample}
                    </button>
                    <Link
                      to="/register"
                      className="font-semibold text-slate-800 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 hover:underline underline-offset-4"
                    >
                      {t.newUser}
                    </Link>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {role === 'patient' ? (
                      <>
                        Sample patient: <span className="font-mono font-medium text-slate-700 dark:text-slate-300">9000000001</span> · PIN <span className="font-mono font-medium text-slate-700 dark:text-slate-300">1234</span>
                      </>
                    ) : (
                      <>
                        Sample doctor: <span className="font-mono font-medium text-slate-700 dark:text-slate-300">doctor@demo.test</span> · Password <span className="font-mono font-medium text-slate-700 dark:text-slate-300">demo-doctor-1</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
