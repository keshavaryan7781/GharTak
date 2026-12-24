import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Stethoscope, UserRound } from 'lucide-react';
import { changeLanguage, getMe, googleLogin, login } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useLangStore, useUiLang } from '../../store/useLangStore.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { GoogleButton, OrLine, useGoogleClientId } from '../../components/GoogleButton.jsx';
import { HumanCheck, humanCheckOn } from '../../components/HumanCheck.jsx';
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/', label: t.signIn },
          { to: '/register', label: t.createAccount },
        ]}
      />

      <main lang={langCode} className="indic-text mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Clinical context panel */}
          <section className="lg:col-span-6 space-y-6 pt-2">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl leading-tight">
                {t.heroTitle}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {t.heroBody}
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t.forPatients}</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {t.forPatientsBody}
                </p>
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t.forDoctors}</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {t.forDoctorsBody}
                </p>
              </div>
            </div>

          </section>

          {/* Role & Login Form Card */}
          <section className="lg:col-span-6">
            <Card className="p-6 sm:p-8">
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{t.signInTitle}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {t.chooseRole}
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
                    <span>{t.patient}</span>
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
                    <span>{t.doctor}</span>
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
                      <div>
                        <Label htmlFor="login-pin">{t.pin}</Label>
                        <Input
                          id="login-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          autoComplete="current-password"
                          placeholder="••••"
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

                  <HumanCheck key={checkNo} onToken={setCaptchaToken} />

                  <Button
                    type="submit"
                    size="patient"
                    className="w-full"
                    disabled={loginMutation.isPending}
                  >
                    <span>{loginMutation.isPending ? t.signingIn : t.signIn}</span>
                    <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </Button>
                </form>

                <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <button
                    type="button"
                    onClick={fillSampleCredentials}
                    className="font-medium text-teal-800 hover:underline underline-offset-4 cursor-pointer"
                  >
                    {t.fillSample}
                  </button>
                  <Link
                    to="/register"
                    className="font-semibold text-slate-800 hover:text-teal-800 hover:underline underline-offset-4"
                  >
                    {t.newUser}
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
