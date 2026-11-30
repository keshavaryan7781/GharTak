import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { createVisit, getPatientVisits } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  VISIT_STATUS,
  canPatientViewPlan,
  getPatientStrings,
  getVisitStatusMeta,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card, Input, Label } from '../../components/ui/primitives.jsx';

function getResumePath(visit) {
  if (visit.status === VISIT_STATUS.COMPLETED || visit.status === VISIT_STATUS.PLAN_ACCEPTED) {
    return `/patient/visit/${visit.id}/documents`;
  }
  if (canPatientViewPlan(visit)) {
    return `/patient/visit/${visit.id}/plan`;
  }
  if (visit.status === VISIT_STATUS.SUMMARY_READY || visit.status === VISIT_STATUS.PLAN_DRAFT) {
    return `/patient/visit/${visit.id}/waiting`;
  }
  return `/patient/visit/${visit.id}/story`;
}

export default function JoinVisitPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setActiveVisitId = useVisitUIStore((s) => s.setActiveVisitId);
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

  const langCode = user?.preferred_language || 'bn';
  const speechLocale = resolveSpeechLocale(langCode);
  const t = getPatientStrings(langCode);

  const [doctorCode, setDoctorCode] = useState('');
  const [tokenNumber, setTokenNumber] = useState('');
  const [validationError, setValidationError] = useState('');

  const { data: visitsData, isLoading: loadingVisits } = useQuery({
    queryKey: ['patient-visits'],
    queryFn: getPatientVisits,
  });

  const startVisitMutation = useMutation({
    mutationFn: createVisit,
    onSuccess: (data) => {
      const visit = data?.visit || data;
      setActiveVisitId(visit.id);
      setCurrentStep('story');
      queryClient.invalidateQueries({ queryKey: ['patient-visits'] });
      navigate(`/patient/visit/${visit.id}/story`);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    startVisitMutation.reset();

    const code = doctorCode.trim().toUpperCase();
    if (!code) {
      setValidationError('Please enter your doctor code (for example, DR-DEMO1).');
      return;
    }

    startVisitMutation.mutate({
      doctor_code: code,
      token_number: tokenNumber.trim() ? Number(tokenNumber.trim()) : undefined,
    });
  };

  const visits = visitsData?.visits || [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: 'Start Visit' }]} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Primary single-task card */}
          <section className="lg:col-span-7">
            <Card className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-600">
                  {user?.name ? `${user.name} · Patient Visit` : 'Patient Visit'}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 indic-text">
                  {t.joinTitle}
                </h1>
                <p className="text-lg text-slate-600 indic-text">{t.joinSubtitle}</p>
                {langCode !== 'en' ? (
                  <p className="text-sm text-slate-500">
                    Enter your doctor&apos;s OPD code (e.g. DR-DEMO1) to begin your visit.
                  </p>
                ) : null}
              </div>

              <SpeakButton
                id="join-instructions"
                lang={speechLocale}
                text={`${t.joinTitle}। ${t.joinSubtitle}`}
                playLabel={t.playAudio}
                stopLabel={t.stopAudio}
                variant="secondary"
              />

              {validationError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800"
                >
                  {validationError}
                </div>
              ) : null}

              {startVisitMutation.isError ? (
                <ErrorAlert error={startVisitMutation.error} />
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div>
                  <Label htmlFor="doctor-code-input" className="text-base">
                    Doctor OPD Code
                  </Label>
                  <Input
                    id="doctor-code-input"
                    value={doctorCode}
                    onChange={(e) => setDoctorCode(e.target.value.toUpperCase())}
                    placeholder="DR-DEMO1"
                    autoCapitalize="characters"
                    className="min-h-14 font-mono text-xl font-semibold tracking-wider uppercase"
                  />
                </div>

                <div>
                  <Label htmlFor="token-number-input" className="text-base">
                    OPD Token Number (Optional)
                  </Label>
                  <Input
                    id="token-number-input"
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={tokenNumber}
                    onChange={(e) => setTokenNumber(e.target.value)}
                    placeholder="Auto-assigned if blank"
                    className="min-h-12 font-mono text-lg"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={startVisitMutation.isPending}
                >
                  <span className="indic-text">
                    {startVisitMutation.isPending ? 'Starting...' : `${t.startVisit} / Start Visit`}
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </Button>
              </form>
            </Card>
          </section>

          {/* Existing / Recent Visits */}
          <section className="lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Your Recent Visits</h2>

            {loadingVisits ? (
              <Card className="p-6 space-y-3">
                <div className="h-5 w-2/3 rounded bg-slate-100" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
              </Card>
            ) : visits.length === 0 ? (
              <Card className="p-6 text-base text-slate-600 leading-relaxed">
                No previous visits yet. Enter your doctor&apos;s OPD code to start your consultation.
              </Card>
            ) : (
              <div className="space-y-3">
                {visits.map((visit) => {
                  const statusMeta = getVisitStatusMeta(visit.status);
                  const resumePath = getResumePath(visit);
                  return (
                    <Card key={visit.id} className="p-4">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVisitId(visit.id);
                          navigate(resumePath);
                        }}
                        className="flex w-full min-h-12 items-center justify-between gap-3 text-left cursor-pointer group"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              Token #{String(visit.token_number).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-teal-800">{statusMeta.label}</span>
                          </div>
                          <p className="text-base font-semibold text-slate-900 truncate">
                            {visit.doctor_name}
                          </p>
                          <p className="text-sm text-slate-600 truncate">
                            {visit.hospital}
                          </p>
                        </div>
                        <ChevronRight
                          className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-teal-700 transition-colors"
                          aria-hidden="true"
                        />
                      </button>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
