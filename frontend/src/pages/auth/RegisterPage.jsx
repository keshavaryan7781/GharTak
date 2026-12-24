import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Check, Copy, Stethoscope, UserRound } from 'lucide-react';
import { getLanguages, googleLogin, registerDoctor, registerPatient } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useLangStore, useUiLang } from '../../store/useLangStore.js';
import { getPatientStrings, validateRegistration, SUPPORTED_LANGUAGES } from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { GoogleButton, OrLine, useGoogleClientId } from '../../components/GoogleButton.jsx';
import { HumanCheck, humanCheckOn } from '../../components/HumanCheck.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card, Input, Label, Select } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const { langCode, t } = useUiLang();
  const setLang = useLangStore((s) => s.setLang);
  const [captchaToken, setCaptchaToken] = useState('');
  const [checkNo, setCheckNo] = useState(0); // a human-check token works once; a new number asks for a new one
  const fromLogin = useLocation().state;
  const googleOn = Boolean(useGoogleClientId());
  const [google, setGoogle] = useState(fromLogin?.google || null); // { credential, name, email } once Google confirmed who this is
  const [role, setRole] = useState(fromLogin?.role || 'patient');
  const [errors, setErrors] = useState({});
  const [registeredDoctor, setRegisteredDoctor] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [patientForm, setPatientForm] = useState({
    name: fromLogin?.google?.name || '',
    phone: '',
    pin: '',
    age: '',
    sex: 'Female',
    home_district: '',
    local_doctor_name: '',
    local_doctor_phone: '',
    asha_name: '',
    asha_phone: '',
    consent: false,
  });

  const [doctorForm, setDoctorForm] = useState({
    name: fromLogin?.google?.name || '',
    email: '',
    password: '',
    hospital: '',
    department: '',
    languages_spoken: ['en'],
  });

  const { data: langData } = useQuery({
    queryKey: ['languages'],
    queryFn: getLanguages,
    staleTime: 1000 * 60 * 10,
  });

  const languages = langData?.languages || SUPPORTED_LANGUAGES;

  const googleMutation = useMutation({
    mutationFn: googleLogin,
    onSuccess: (data) => {
      // Already has an account: just sign in.
      setAuth({ token: data.token, role: data.role, user: data.user });
      navigate(data.role === 'doctor' ? '/doctor/queue' : '/patient/join');
    },
    onError: (err, { credential }) => {
      if (err.code !== 'NO_ACCOUNT') return;
      setGoogle({ credential, ...err.detail });
      setPatientForm((f) => ({ ...f, name: f.name || err.detail.name }));
      setDoctorForm((f) => ({ ...f, name: f.name || err.detail.name }));
    },
  });

  const pickRole = (next) => {
    setRole(next);
    setErrors({});
    // Known Google account: it may already have an account on this side, so try to sign in first.
    if (google && next !== role) googleMutation.mutate({ role: next, credential: google.credential });
  };

  const patientMutation = useMutation({
    mutationFn: registerPatient,
    onError: () => setCheckNo((n) => n + 1),
    onSuccess: (data) => {
      setAuth({ token: data.token, role: 'patient', user: data.user });
      navigate('/patient/join');
    },
  });

  const doctorMutation = useMutation({
    mutationFn: registerDoctor,
    onError: () => setCheckNo((n) => n + 1),
    onSuccess: (data) => {
      setAuth({ token: data.token, role: 'doctor', user: data.user });
      setRegisteredDoctor({
        name: data.user?.name || doctorForm.name,
        doctor_code: data.doctor_code || data.user?.doctor_code,
        hospital: data.user?.hospital || doctorForm.hospital,
      });
    },
  });

  const handlePatientSubmit = (e) => {
    e.preventDefault();
    const validation = validateRegistration('patient', { ...patientForm, preferred_language: langCode, google_credential: google?.credential }, t);
    if (humanCheckOn && !captchaToken) validation.human = t.errHuman;
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    patientMutation.mutate({
      ...patientForm,
      phone: patientForm.phone.replace(/\D/g, ''),
      age: Number(patientForm.age),
      preferred_language: langCode,
      captchaToken,
      google_credential: google?.credential,
    });
  };

  const handleDoctorSubmit = (e) => {
    e.preventDefault();
    const validation = validateRegistration('doctor', { ...doctorForm, google_credential: google?.credential });
    if (humanCheckOn && !captchaToken) validation.human = t.errHuman;
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    doctorMutation.mutate({ ...doctorForm, captchaToken, google_credential: google?.credential });
  };

  const toggleDoctorLanguage = (code) => {
    setDoctorForm((prev) => {
      const exists = prev.languages_spoken.includes(code);
      return {
        ...prev,
        languages_spoken: exists
          ? prev.languages_spoken.filter((c) => c !== code)
          : [...prev.languages_spoken, code],
      };
    });
  };

  const handleCopyCode = async () => {
    if (!registeredDoctor?.doctor_code) return;
    try {
      await navigator.clipboard.writeText(registeredDoctor.doctor_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(true);
    }
  };

  const googleError = googleMutation.error?.code === 'NO_ACCOUNT' ? null : googleMutation.error;
  const activeError = googleError || (role === 'patient' ? patientMutation.error : doctorMutation.error);
  const doctorNeedsGoogle = role === 'doctor' && googleOn && !google;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/', label: t.signIn },
          { to: '/register', label: t.createAccount },
        ]}
        rightSlot={
          <Link
            to="/"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {t.signIn}
          </Link>
        }
      />

      <main className="indic-text mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        {registeredDoctor ? (
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-green-700">Registration Complete</p>
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome, {registeredDoctor.name}
              </h1>
              <p className="text-base text-slate-600">
                Share this OPD Doctor Code at your reception desk so patients can join your queue directly.
              </p>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-teal-800">Your OPD Doctor Code</p>
                <p
                  data-testid="generated-doctor-code"
                  className="mt-1 font-mono text-3xl font-bold tracking-wider text-slate-900 tabular-nums"
                >
                  {registeredDoctor.doctor_code}
                </p>
                <p className="mt-1 text-sm text-slate-600">{registeredDoctor.hospital}</p>
              </div>
              <Button variant="secondary" onClick={handleCopyCode}>
                {copiedCode ? (
                  <>
                    <Check className="h-4 w-4 text-green-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy Code</span>
                  </>
                )}
              </Button>
            </div>

            <Button
              size="patient"
              className="w-full"
              onClick={() => navigate('/doctor/queue')}
            >
              <span>Open Token Queue</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Button>
          </Card>
        ) : (
          <Card className="p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t.registerTitle}</h1>
              <p className="mt-1 text-sm text-slate-600">
                {t.chooseRole}
              </p>
            </div>

            {/* Role Toggle */}
            <div
              role="tablist"
              aria-label="Registration role"
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={role === 'patient'}
                onClick={() => pickRole('patient')}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  role === 'patient'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                <span>{t.patient}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'doctor'}
                onClick={() => pickRole('doctor')}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  role === 'doctor'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>{t.doctor}</span>
              </button>
            </div>

            {activeError ? <ErrorAlert error={activeError} /> : null}

            {google ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
                <BadgeCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="font-semibold break-all">{t.googleAccount}: {google.email}</span>
                <button type="button" onClick={() => setGoogle(null)} className="font-medium underline underline-offset-4 cursor-pointer">
                  {t.useOther}
                </button>
                <p className="w-full">{t.googleNew}</p>
                {google.otherRole && google.otherRole !== role ? (
                  <button
                    type="button"
                    onClick={() => pickRole(google.otherRole)}
                    className="min-h-11 rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white cursor-pointer"
                  >
                    {t.signIn}: {google.otherRole === 'doctor' ? t.doctor : t.patient}
                  </button>
                ) : null}
              </div>
            ) : googleOn ? (
              <div className="space-y-4">
                {role === 'doctor' ? (
                  <p className="text-sm text-slate-700">Doctors sign up with Google, so patients know the email is real.</p>
                ) : null}
                <GoogleButton onCredential={(credential) => googleMutation.mutate({ role, credential })} />
                {role === 'patient' ? <OrLine /> : null}
              </div>
            ) : null}

            {role === 'patient' ? (
              <form onSubmit={handlePatientSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="pat-name">{t.fullName}</Label>
                    <Input
                      id="pat-name"
                      value={patientForm.name}
                      onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
                      placeholder="e.g. Rina Mondal"
                    />
                    {errors.name ? <p className="mt-1 text-xs font-medium text-red-700">{errors.name}</p> : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-phone">{t.mobileNumber}</Label>
                    <Input
                      id="pat-phone"
                      type="tel"
                      inputMode="numeric"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
                      placeholder="9830011223"
                      className="font-mono"
                    />
                    {errors.phone ? <p className="mt-1 text-xs font-medium text-red-700">{errors.phone}</p> : null}
                  </div>

                  {google ? null : (
                  <div>
                    <Label htmlFor="pat-pin">{t.pin}</Label>
                    <Input
                      id="pat-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={patientForm.pin}
                      onChange={(e) => setPatientForm({ ...patientForm, pin: e.target.value })}
                      placeholder="••••"
                      className="font-mono"
                    />
                    {errors.pin ? <p className="mt-1 text-xs font-medium text-red-700">{errors.pin}</p> : null}
                  </div>
                  )}

                  <div>
                    <Label htmlFor="pat-lang">{t.yourLanguage}</Label>
                    <Select
                      id="pat-lang"
                      value={langCode}
                      onChange={(e) => setLang(e.target.value)}
                    >
                      {languages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.label}
                          {lang.experimental ? ' (Experimental)' : ''}
                        </option>
                      ))}
                    </Select>
                    {errors.preferred_language ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.preferred_language}</p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-district">{t.homeDistrict}</Label>
                    <Input
                      id="pat-district"
                      value={patientForm.home_district}
                      onChange={(e) =>
                        setPatientForm({ ...patientForm, home_district: e.target.value })
                      }
                      placeholder="e.g. Howrah"
                    />
                    {errors.home_district ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.home_district}</p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-age">{t.age}</Label>
                    <Input
                      id="pat-age"
                      type="number"
                      min="1"
                      max="120"
                      value={patientForm.age}
                      onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })}
                      placeholder="e.g. 46"
                      className="font-mono"
                    />
                    {errors.age ? <p className="mt-1 text-xs font-medium text-red-700">{errors.age}</p> : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-sex">{t.sex}</Label>
                    <Select
                      id="pat-sex"
                      value={patientForm.sex}
                      onChange={(e) => setPatientForm({ ...patientForm, sex: e.target.value })}
                    >
                      <option value="Female">{t.female}</option>
                      <option value="Male">{t.male}</option>
                      <option value="Other">{t.otherSex}</option>
                    </Select>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {t.contactsTitle}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {t.contactsBody}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="pat-local-doc">{t.localDoctorName}</Label>
                      <Input
                        id="pat-local-doc"
                        value={patientForm.local_doctor_name}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, local_doctor_name: e.target.value })
                        }
                        placeholder="e.g. Dr. Subhash Roy"
                      />
                    </div>
                    <div>
                      <Label htmlFor="pat-local-doc-phone">{t.localDoctorPhone}</Label>
                      <Input
                        id="pat-local-doc-phone"
                        type="tel"
                        value={patientForm.local_doctor_phone}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, local_doctor_phone: e.target.value })
                        }
                        placeholder=""
                        className="font-mono"
                      />
                    </div>
                    <div>
                      <Label htmlFor="pat-asha">{t.ashaName}</Label>
                      <Input
                        id="pat-asha"
                        value={patientForm.asha_name}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, asha_name: e.target.value })
                        }
                        placeholder="e.g. Mita Das"
                      />
                    </div>
                    <div>
                      <Label htmlFor="pat-asha-phone">{t.ashaPhone}</Label>
                      <Input
                        id="pat-asha-phone"
                        type="tel"
                        value={patientForm.asha_phone}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, asha_phone: e.target.value })
                        }
                        placeholder=""
                        className="font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={patientForm.consent}
                      onChange={(e) =>
                        setPatientForm({ ...patientForm, consent: e.target.checked })
                      }
                      className="mt-1 h-5 w-5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span className="text-sm text-slate-700 leading-relaxed">
                      {t.consentText}
                      {langCode !== 'en' ? (
                        <span lang="en" className="mt-1 block text-xs text-slate-500">{getPatientStrings('en').consentText}</span>
                      ) : null}
                    </span>
                  </label>
                  {errors.consent ? (
                    <p className="mt-2 text-xs font-medium text-red-700">{errors.consent}</p>
                  ) : null}
                </div>

                <HumanCheck key={checkNo} onToken={setCaptchaToken} />
                {errors.human ? <p role="alert" className="text-sm font-medium text-red-700">{errors.human}</p> : null}

                <Button
                  type="submit"
                  size="patient"
                  className="w-full"
                  disabled={patientMutation.isPending}
                >
                  <span>{patientMutation.isPending ? t.creatingAccount : t.createAccount}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </form>
            ) : doctorNeedsGoogle ? null : (
              <form onSubmit={handleDoctorSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="doc-name">Doctor Full Name</Label>
                    <Input
                      id="doc-name"
                      value={doctorForm.name}
                      onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
                      placeholder="e.g. Dr. Ananya Sen"
                    />
                    {errors.name ? <p className="mt-1 text-xs font-medium text-red-700">{errors.name}</p> : null}
                  </div>

                  {google ? null : (
                  <div>
                    <Label htmlFor="doc-email">Work Email</Label>
                    <Input
                      id="doc-email"
                      type="email"
                      value={doctorForm.email}
                      onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
                      placeholder="doctor@hospital.org"
                    />
                    {errors.email ? <p className="mt-1 text-xs font-medium text-red-700">{errors.email}</p> : null}
                  </div>
                  )}

                  {google ? null : (
                  <div>
                    <Label htmlFor="doc-password">Password</Label>
                    <Input
                      id="doc-password"
                      type="password"
                      value={doctorForm.password}
                      onChange={(e) => setDoctorForm({ ...doctorForm, password: e.target.value })}
                      placeholder="Minimum 8 characters"
                    />
                    {errors.password ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.password}</p>
                    ) : null}
                  </div>
                  )}

                  <div>
                    <Label htmlFor="doc-hospital">Hospital / Clinic</Label>
                    <Input
                      id="doc-hospital"
                      value={doctorForm.hospital}
                      onChange={(e) => setDoctorForm({ ...doctorForm, hospital: e.target.value })}
                      placeholder="e.g. District Sadar Hospital"
                    />
                    {errors.hospital ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.hospital}</p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="doc-dept">Department</Label>
                    <Input
                      id="doc-dept"
                      value={doctorForm.department}
                      onChange={(e) => setDoctorForm({ ...doctorForm, department: e.target.value })}
                      placeholder="e.g. General Medicine OPD"
                    />
                    {errors.department ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.department}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <span className="block text-sm font-semibold text-slate-800 mb-2">
                    Languages Spoken
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {languages.map((lang) => {
                      const checked = doctorForm.languages_spoken.includes(lang.code);
                      return (
                        <label
                          key={lang.code}
                          className={cn(
                            'flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-sm cursor-pointer transition-colors',
                            checked
                              ? 'border-teal-700 bg-teal-50 text-teal-900 font-semibold'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDoctorLanguage(lang.code)}
                            className="h-4 w-4 rounded border-slate-300 text-teal-700"
                          />
                          <span className="indic-text truncate">{lang.englishName}</span>
                        </label>
                      );
                    })}
                  </div>
                  {errors.languages_spoken ? (
                    <p className="mt-1.5 text-xs font-medium text-red-700">{errors.languages_spoken}</p>
                  ) : null}
                </div>

                <HumanCheck key={checkNo} onToken={setCaptchaToken} />
                {errors.human ? <p role="alert" className="text-sm font-medium text-red-700">{errors.human}</p> : null}

                <Button
                  type="submit"
                  size="patient"
                  className="w-full"
                  disabled={doctorMutation.isPending}
                >
                  <span>{doctorMutation.isPending ? 'Creating Profile...' : 'Register & Generate Doctor Code'}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </form>
            )}
          </Card>
        )}
      </main>
    </div>
  );
}
