import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, LoaderCircle } from 'lucide-react';
import { createVisit, getPatientVisits } from '../../api/endpoints.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useUiLang } from '../../store/useLangStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  VISIT_STATUS,
  canPatientViewPlan,
  getVisitStatusMeta,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { HowToUseCard } from '../../components/HowToUseCard.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  ArrowRightGlideIcon,
  CheckDrawIcon,
  KeyCodeIcon,
  MicWaveIcon,
} from '../../components/icons/index.js';
import { Button, Card, Input, Label } from '../../components/ui/primitives.jsx';
import { haptic } from '../../utils/haptics.js';
import { cn } from '../../lib/utils.js';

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

  const { langCode, t } = useUiLang();
  const speechLocale = resolveSpeechLocale(langCode);

  const [doctorCode, setDoctorCode] = useState('');
  const [tokenNumber, setTokenNumber] = useState('');
  const [validationError, setValidationError] = useState('');

  const [shakeCode, setShakeCode] = useState(false);

  const triggerCodeShake = () => {
    setShakeCode(false);
    requestAnimationFrame(() => setShakeCode(true));
    setTimeout(() => setShakeCode(false), 320);
  };

  const { data: visitsData, isLoading: loadingVisits } = useQuery({
    queryKey: ['patient-visits'],
    queryFn: getPatientVisits,
  });

  const startVisitMutation = useMutation({
    mutationFn: createVisit,
    onError: (err) => {
      haptic([20, 40, 20]);
      if (err?.code === 'DOCTOR_CODE_NOT_FOUND') {
        triggerCodeShake();
      }
    },
    onSuccess: (data) => {
      haptic(30);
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
      haptic([20, 40, 20]);
      setValidationError(t.errDoctorCode);
      triggerCodeShake();
      return;
    }

    haptic(15);
    startVisitMutation.mutate({
      doctor_code: code,
      token_number: tokenNumber.trim() ? Number(tokenNumber.trim()) : undefined,
    });
  };

  const visits = visitsData?.visits || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: t.startVisit }]} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10 space-y-6">
        <HowToUseCard
          title={t.forPatients}
          indic={langCode !== 'en'}
          steps={[
            { icon: KeyCodeIcon, title: t.joinTitle },
            { icon: MicWaveIcon, title: t.storyTitle },
            { icon: CheckDrawIcon, title: t.planTitle },
          ]}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">

          <section className="lg:col-span-7">
            <Card className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                  {user?.name}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                  {t.joinTitle}
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-400 indic-text">{t.joinSubtitle}</p>
                {langCode !== 'en' ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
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
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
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
                    {t.doctorCodeLabel}
                  </Label>
                  <div className="group relative">
                    <KeyCodeIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-teal-700 dark:text-teal-400" />
                    <Input
                      id="doctor-code-input"
                      value={doctorCode}
                      onChange={(e) => setDoctorCode(e.target.value.toUpperCase())}
                      placeholder="DR-DEMO1"
                      autoCapitalize="characters"
                      className={cn(
                        'min-h-14 pl-12 font-mono text-xl font-semibold tracking-wider uppercase',
                        (shakeCode || startVisitMutation.error?.code === 'DOCTOR_CODE_NOT_FOUND') &&
                          'border-red-500 ring-2 ring-red-500/20 bg-red-50/50 dark:bg-red-950/30',
                        shakeCode && 'motion-safe:animate-shake'
                      )}
                    />
                  </div>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                    Ask the hospital desk for your doctor&apos;s code.
                  </p>
                </div>

                <div>
                  <Label htmlFor="token-number-input" className="text-base">
                    {t.tokenLabel}
                  </Label>
                  <Input
                    id="token-number-input"
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={tokenNumber}
                    onChange={(e) => setTokenNumber(e.target.value)}
                    placeholder=""
                    className="min-h-12 font-mono text-lg"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="group w-full min-h-14"
                  disabled={startVisitMutation.isPending}
                >
                  {startVisitMutation.isPending ? (
                    <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span className="indic-text">
                    {startVisitMutation.isPending ? 'Starting...' : t.startVisit}
                  </span>
                  {!startVisitMutation.isPending ? (
                    <ArrowRightGlideIcon className="h-5 w-5 shrink-0" />
                  ) : null}
                </Button>
              </form>
            </Card>
          </section>

          <section className="lg:col-span-5 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">{t.recentVisits}</h2>

            {loadingVisits ? (
              <SkeletonCard lines={2} className="p-5" />
            ) : visits.length === 0 ? (
              <Card className="p-6 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                {t.noVisits}
              </Card>
            ) : (
              <div className="space-y-3">
                {visits.map((visit) => {
                  const statusMeta = getVisitStatusMeta(visit.status);
                  const resumePath = getResumePath(visit);
                  return (
                    <Card key={visit.id} className="p-4 hover:border-teal-300 dark:hover:border-teal-700">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVisitId(visit.id);
                          navigate(resumePath);
                        }}
                        className="flex w-full min-h-12 items-center justify-between gap-3 text-left cursor-pointer group"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              Token #{String(visit.token_number).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-teal-800 dark:text-teal-300">{statusMeta.label}</span>
                          </div>
                          <p className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {visit.doctor_name}
                          </p>
                          <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
                            {visit.hospital}
                          </p>
                        </div>
                        <ChevronRight
                          className="h-5 w-5 shrink-0 text-slate-400 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors duration-150"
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
