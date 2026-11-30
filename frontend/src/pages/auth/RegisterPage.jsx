import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Copy, Stethoscope, UserRound } from 'lucide-react';
import { getLanguages, registerDoctor, registerPatient } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { validateRegistration, SUPPORTED_LANGUAGES } from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card, Input, Label, Select } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [role, setRole] = useState('patient');
  const [errors, setErrors] = useState({});
  const [registeredDoctor, setRegisteredDoctor] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [patientForm, setPatientForm] = useState({
    name: '',
    phone: '',
    pin: '',
    preferred_language: 'bn',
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
    name: '',
    email: '',
    password: '',
    hospital: '',
    department: '',
    languages_spoken: ['bn', 'en'],
  });

  const { data: langData } = useQuery({
    queryKey: ['languages'],
    queryFn: getLanguages,
    staleTime: 1000 * 60 * 10,
  });

  const languages = langData?.languages || SUPPORTED_LANGUAGES;

  const patientMutation = useMutation({
    mutationFn: registerPatient,
    onSuccess: (data) => {
      setAuth({ token: data.token, role: 'patient', user: data.user });
      navigate('/patient/join');
    },
  });

  const doctorMutation = useMutation({
    mutationFn: registerDoctor,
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
    const validation = validateRegistration('patient', patientForm);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    patientMutation.mutate({
      ...patientForm,
      phone: patientForm.phone.replace(/\D/g, ''),
      age: Number(patientForm.age),
    });
  };

  const handleDoctorSubmit = (e) => {
    e.preventDefault();
    const validation = validateRegistration('doctor', doctorForm);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    doctorMutation.mutate(doctorForm);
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

  const activeError = role === 'patient' ? patientMutation.error : doctorMutation.error;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/', label: 'Sign In' },
          { to: '/register', label: 'Create Account' },
        ]}
        rightSlot={
          <Link
            to="/"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Back to Sign In
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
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
              <h1 className="text-2xl font-bold text-slate-900">Create a GharTak Account</h1>
              <p className="mt-1 text-sm text-slate-600">
                Register as a patient for voice-guided care visits, or as a doctor to receive an OPD queue code.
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
                onClick={() => {
                  setRole('patient');
                  setErrors({});
                }}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  role === 'patient'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                <span>Patient</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'doctor'}
                onClick={() => {
                  setRole('doctor');
                  setErrors({});
                }}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  role === 'doctor'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
                <span>Doctor</span>
              </button>
            </div>

            {activeError ? <ErrorAlert error={activeError} /> : null}

            {role === 'patient' ? (
              <form onSubmit={handlePatientSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Label htmlFor="pat-name">Full Name</Label>
                    <Input
                      id="pat-name"
                      value={patientForm.name}
                      onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
                      placeholder="e.g. Rina Mondal"
                    />
                    {errors.name ? <p className="mt-1 text-xs font-medium text-red-700">{errors.name}</p> : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-phone">Phone Number</Label>
                    <Input
                      id="pat-phone"
                      type="tel"
                      inputMode="numeric"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm({ ...patientForm, phone: e.target.value })}
                      placeholder="10-digit mobile number"
                      className="font-mono"
                    />
                    {errors.phone ? <p className="mt-1 text-xs font-medium text-red-700">{errors.phone}</p> : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-pin">4-Digit PIN</Label>
                    <Input
                      id="pat-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={patientForm.pin}
                      onChange={(e) => setPatientForm({ ...patientForm, pin: e.target.value })}
                      placeholder="Choose 4-digit PIN"
                      className="font-mono"
                    />
                    {errors.pin ? <p className="mt-1 text-xs font-medium text-red-700">{errors.pin}</p> : null}
                  </div>

                  <div>
                    <Label htmlFor="pat-lang">Preferred Language</Label>
                    <Select
                      id="pat-lang"
                      value={patientForm.preferred_language}
                      onChange={(e) =>
                        setPatientForm({ ...patientForm, preferred_language: e.target.value })
                      }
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
                    <Label htmlFor="pat-district">Home District</Label>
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
                    <Label htmlFor="pat-age">Age (Years)</Label>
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
                    <Label htmlFor="pat-sex">Sex</Label>
                    <Select
                      id="pat-sex"
                      value={patientForm.sex}
                      onChange={(e) => setPatientForm({ ...patientForm, sex: e.target.value })}
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </Select>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Local Care Continuity Contacts (Optional)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Used on your printable referral letter and ASHA worker follow-up sheet.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="pat-local-doc">Local Doctor Name</Label>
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
                      <Label htmlFor="pat-local-doc-phone">Local Doctor Phone</Label>
                      <Input
                        id="pat-local-doc-phone"
                        type="tel"
                        value={patientForm.local_doctor_phone}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, local_doctor_phone: e.target.value })
                        }
                        placeholder="Optional phone"
                        className="font-mono"
                      />
                    </div>
                    <div>
                      <Label htmlFor="pat-asha">ASHA Worker Name</Label>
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
                      <Label htmlFor="pat-asha-phone">ASHA Worker Phone</Label>
                      <Input
                        id="pat-asha-phone"
                        type="tel"
                        value={patientForm.asha_phone}
                        onChange={(e) =>
                          setPatientForm({ ...patientForm, asha_phone: e.target.value })
                        }
                        placeholder="Optional phone"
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
                      I consent to sharing my symptom summary and approved care plan with my attending doctor, local physician, and ASHA worker to support my treatment.
                    </span>
                  </label>
                  {errors.consent ? (
                    <p className="mt-2 text-xs font-medium text-red-700">{errors.consent}</p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  size="patient"
                  className="w-full"
                  disabled={patientMutation.isPending}
                >
                  <span>{patientMutation.isPending ? 'Creating Account...' : 'Create Patient Account'}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </form>
            ) : (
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

                  <div>
                    <Label htmlFor="doc-password">Password</Label>
                    <Input
                      id="doc-password"
                      type="password"
                      value={doctorForm.password}
                      onChange={(e) => setDoctorForm({ ...doctorForm, password: e.target.value })}
                      placeholder="Minimum 6 characters"
                    />
                    {errors.password ? (
                      <p className="mt-1 text-xs font-medium text-red-700">{errors.password}</p>
                    ) : null}
                  </div>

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
