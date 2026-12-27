import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { acceptPlan, recordPlanPlayed, submitQuickCheck } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useUiLang } from '../../store/useLangStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  canPatientViewPlan,
  groupMedicinesByTimeOfDay,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { StepProgress } from '../../components/StepProgress.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  AlertTriangleShakeIcon,
  CheckDrawIcon,
  ClockSweepIcon,
  CloudSunAfternoonIcon,
  MoonNightIcon,
  PillCapsuleIcon,
  RefreshSpinIcon,
  SunMorningIcon,
} from '../../components/icons/index.js';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { haptic } from '../../utils/haptics.js';
import { cn } from '../../lib/utils.js';

export default function PlanCheckPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);
  const isSpeaking = useVisitUIStore((s) => s.isSpeaking);
  const speakingId = useVisitUIStore((s) => s.speakingId);

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: true,
  });

  const [recallText, setRecallText] = useState('');
  const [checkValidationError, setCheckValidationError] = useState('');
  const [acceptedAnim, setAcceptedAnim] = useState(false);
  const firstErrorRef = useRef(null);

  useEffect(() => {
    setCurrentStep('plan');
  }, [setCurrentStep]);

  const playedMutation = useMutation({
    mutationFn: (payload) => recordPlanPlayed(visitId, payload),
    onSuccess: (data) => {
      if (data?.visit) {
        queryClient.setQueryData(['visit', visitId], { visit: data.visit });
      }
    },
  });

  const quickCheckMutation = useMutation({
    mutationFn: (payload) => submitQuickCheck(visitId, payload),
    onSuccess: (data) => {
      if (data?.visit) {
        queryClient.setQueryData(['visit', visitId], { visit: data.visit });
      }
      const items = data?.quick_check?.items || data?.visit?.quick_check?.items || [];
      const hasErrorItem = items.some((it) => it.status !== 'correct');
      haptic(hasErrorItem ? [20, 40, 20] : 30);
      if (hasErrorItem) {
        setTimeout(() => {
          firstErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    },
  });

  const acceptMutation = useMutation({
    mutationFn: () => acceptPlan(visitId),
    onSuccess: (data) => {
      haptic(40);
      if (data?.visit) {
        queryClient.setQueryData(['visit', visitId], { visit: data.visit });
      }
      setAcceptedAnim(true);
      setTimeout(() => {
        setCurrentStep('documents');
        navigate(`/patient/visit/${visitId}/documents`);
      }, 450);
    },
  });

  const { langCode, t } = useUiLang();
  const speechLocale = resolveSpeechLocale(visit?.patient_language || langCode); // the plan keeps the language the doctor approved

  const handleQuickCheckSubmit = (e) => {
    e.preventDefault();
    setCheckValidationError('');

    if (!recallText.trim()) {
      quickCheckMutation.reset();
      setCheckValidationError('Please speak or write back your plan before checking.');
      return;
    }
    quickCheckMutation.mutate({ recall_text: recallText.trim() });
  };

  const handleRetryQuickCheck = () => {
    setRecallText('');
    setCheckValidationError('');
    quickCheckMutation.reset();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: t.myVisits }]} />
        <main className="mx-auto w-full max-w-4xl px-4 py-8 space-y-5">
          <StepProgress currentStep="plan" />
          <SkeletonCard lines={4} />
        </main>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: t.myVisits }]} />
        <main className="mx-auto w-full max-w-3xl px-4 py-8">
          <ErrorAlert error={error} onRetry={refetch} />
        </main>
      </div>
    );
  }

  // Strict safety rule: NEVER display an unapproved plan to the patient
  if (!canPatientViewPlan(visit)) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: t.myVisits }]} />
        <main className="mx-auto w-full max-w-2xl px-4 py-10 space-y-5">
          <StepProgress currentStep="plan" />
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <ClockSweepIcon className="mt-1 h-6 w-6 shrink-0 text-teal-800 dark:text-teal-300" isActive />
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Care Plan Not Approved Yet</h1>
                <p className="text-lg text-slate-600 dark:text-slate-400">
                  Your doctor is still reviewing and verifying your care plan. Please wait on the waiting screen until it is approved.
                </p>
              </div>
            </div>
            <Link
              to={`/patient/visit/${visitId}/waiting`}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-700 px-6 py-3 text-lg font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Return to Waiting Screen
            </Link>
          </Card>
        </main>
      </div>
    );
  }

  const plan = visit.plan;
  const grouped = groupMedicinesByTimeOfDay(plan.medicines || []);
  const quickCheckResult = quickCheckMutation.data?.quick_check || visit.quick_check;
  const playCount = visit.play_count || 0;

  const scheduleSlots = [
    {
      key: 'morning',
      title: langCode === 'en' ? 'Morning' : `${t.morning} (Morning)`,
      icon: SunMorningIcon,
      accent: 'border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20',
      iconColor: 'text-amber-600 dark:text-amber-400',
      medicines: grouped.morning,
    },
    {
      key: 'afternoon',
      title: langCode === 'en' ? 'Afternoon' : `${t.afternoon} (Afternoon)`,
      icon: CloudSunAfternoonIcon,
      accent: 'border-sky-200/80 bg-sky-50/40 dark:border-sky-900/60 dark:bg-sky-950/20',
      iconColor: 'text-sky-600 dark:text-sky-400',
      medicines: grouped.afternoon,
    },
    {
      key: 'night',
      title: langCode === 'en' ? 'Night' : `${t.night} (Night)`,
      icon: MoonNightIcon,
      accent: 'border-indigo-200/80 bg-indigo-50/40 dark:border-indigo-900/60 dark:bg-indigo-950/20',
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      medicines: grouped.night,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: t.myVisits }]} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10 space-y-6">
        <StepProgress currentStep="plan" />

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  Token #{String(visit.token_number).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{visit.doctor_name}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Doctor Approved
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                {t.planTitle}
              </h1>
              {langCode !== 'en' ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Listen to each medicine block for Morning, Afternoon, and Night.
                </p>
              ) : null}
            </div>

            <div className="flex flex-col items-start sm:items-end gap-2">
              <SpeakButton
                id="full-plan-audio"
                lang={speechLocale}
                text={plan.native_plan_text || plan.english_back_translation}
                playLabel={`${t.playAudio} (Full Plan)`}
                stopLabel={t.stopAudio}
                showSpeedToggle
                onPlayStart={() => playedMutation.mutate({ slot: 'full_plan' })}
              />
              <span
                data-testid="play-count"
                className="text-xs font-medium text-slate-600 dark:text-slate-400 font-mono tabular-nums"
              >
                Played {playCount} {playCount === 1 ? 'time' : 'times'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {scheduleSlots.map((slot) => {
              const Icon = slot.icon;
              const slotSpeechText =
                slot.medicines.length > 0
                  ? `${slot.title}: ${slot.medicines
                      .map((m) => `${m.name} ${m.dose}, ${m.native_instruction || m.instruction}, ${m.duration}`)
                      .join('. ')}`
                  : '';

              const slotActive =
                isSpeaking && (speakingId === `slot-${slot.key}` || speakingId === 'full-plan-audio');

              return (
                <section
                  key={slot.key}
                  className={cn(
                    'group rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 ease-out motion-reduce:transition-none',
                    slotActive
                      ? 'border-teal-400 ring-2 ring-teal-500/25 dark:border-teal-400 dark:ring-teal-400/30'
                      : 'hover:border-teal-300 dark:hover:border-teal-700',
                    slot.accent
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-700/70 pb-3">
                      <Icon className={cn('h-5 w-5 shrink-0', slot.iconColor)} isActive={slotActive} />
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50 indic-text">{slot.title}</h2>
                    </div>

                    {slot.medicines.length === 0 ? (
                      <p className="text-base text-slate-500 dark:text-slate-400 py-2">No medicine scheduled.</p>
                    ) : (
                      <ul className="space-y-3">
                        {slot.medicines.map((med) => (
                          <li key={`${slot.key}-${med.id || med.name}`} className="space-y-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-slate-50">
                                <PillCapsuleIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" isActive={slotActive} />
                                <span>{med.name}</span>
                              </span>
                              <span className="font-mono text-base font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                                {med.dose}
                              </span>
                            </div>
                            <p className="text-lg text-slate-800 dark:text-slate-200 indic-text">
                              {med.native_instruction || med.instruction}
                            </p>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {med.timing} · {med.instruction} · {med.duration}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {slot.medicines.length > 0 ? (
                    <SpeakButton
                      id={`slot-${slot.key}`}
                      lang={speechLocale}
                      text={slotSpeechText}
                      playLabel={t.playAudio}
                      stopLabel={t.stopAudio}
                      variant="secondary"
                      onPlayStart={() => playedMutation.mutate({ slot: slot.key })}
                      className="w-full"
                    />
                  ) : null}
                </section>
              );
            })}
          </div>

          {(plan.tests?.length > 0 || plan.follow_up) ? (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              {plan.tests?.length > 0 ? (
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Tests Ordered</h2>
                  <ul className="space-y-2">
                    {plan.tests.map((testItem) => (
                      <li key={testItem.id || testItem.name} className="text-lg text-slate-800 dark:text-slate-200 indic-text">
                        <span className="font-semibold">{testItem.name}</span> — {testItem.when}
                        {testItem.native_text ? (
                          <span className="block text-base text-slate-700 dark:text-slate-300 mt-0.5">{testItem.native_text}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {plan.follow_up ? (
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Next Visit / Follow-up</h2>
                  <p className="text-lg text-slate-800 dark:text-slate-200 indic-text">{plan.follow_up}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {plan.advice_native?.length > 0 ? (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-2" data-testid="doctor-advice">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Your Doctor&apos;s Advice</h2>
              <ul className="list-disc space-y-2 ps-5">
                {plan.advice_native.map((line) => (
                  <li key={line} className="text-lg text-slate-800 dark:text-slate-200 indic-text">{line}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {plan.warnings?.length > 0 ? (
            <div
              className={cn(
                'group rounded-2xl border p-5 space-y-3 transition-all duration-200 ease-out motion-reduce:transition-none',
                isSpeaking && speakingId === 'warning-signs-audio'
                  ? 'border-red-400 bg-red-50 ring-2 ring-red-500/25 dark:border-red-500 dark:bg-red-950/70 dark:ring-red-400/30'
                  : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/60'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-red-800 dark:text-red-300">
                  <AlertTriangleShakeIcon className="h-5 w-5 shrink-0" isActive={isSpeaking && speakingId === 'warning-signs-audio'} />
                  <h2 className="text-lg font-bold">Warning Signs — Return Immediately</h2>
                </div>
                <SpeakButton
                  id="warning-signs-audio"
                  lang={speechLocale}
                  text={plan.warnings.map((w) => w.native_text || w.text).join('. ')}
                  playLabel={t.playAudio}
                  stopLabel={t.stopAudio}
                  variant="secondary"
                  onPlayStart={() => playedMutation.mutate({ slot: 'warnings' })}
                />
              </div>
              <ul className="space-y-2">
                {plan.warnings.map((w) => (
                  <li key={w.id || w.text} className="space-y-0.5">
                    <p className="text-lg font-semibold text-red-900 dark:text-red-200 indic-text">
                      {w.native_text || w.text}
                    </p>
                    {w.native_text && langCode !== 'en' ? (
                      <p className="text-sm text-red-800 dark:text-red-300">{w.text}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                {t.quickCheckTitle}
              </h2>
              <p className="text-lg text-slate-600 dark:text-slate-400 indic-text">{t.quickCheckSubtitle}</p>
              {langCode !== 'en' ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Repeat back when you will take your medicines and when to come back to the hospital.
                </p>
              ) : null}
            </div>
            <SpeakButton
              id="quick-check-prompt"
              lang={resolveSpeechLocale(langCode)}
              text={`${t.quickCheckTitle}। ${t.quickCheckSubtitle}`}
              playLabel={t.playAudio}
              stopLabel={t.stopAudio}
              variant="secondary"
            />
          </div>

          {checkValidationError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
            >
              {checkValidationError}
            </div>
          ) : null}

          {quickCheckMutation.isError ? (
            <ErrorAlert
              error={quickCheckMutation.error}
              onRetry={() => quickCheckMutation.mutate({ recall_text: recallText.trim() })}
            />
          ) : null}

          <form onSubmit={handleQuickCheckSubmit} className="space-y-4">
            <VoiceTextarea
              id="quick-check-textarea"
              sampleWords={(s) => s.recall[quickCheckResult ? 1 : 0]} // first try has mistakes, on purpose
              lang={langCode}
              label={langCode === 'en' ? 'Your Plan in Your Own Words' : t.quickCheckTitle}
              value={recallText}
              onChange={(e) => setRecallText(e.target.value)}
              placeholder={
                langCode === 'hi'
                  ? 'जैसे: मैं सुबह और रात खाने के बाद दवा लूंगा और तेज बुखार होने पर अस्पताल आऊंगा...'
                  : langCode === 'en'
                    ? 'Example: I will take Paracetamol 500mg morning and night after food, and return to hospital if fever stays high...'
                    : 'যেমন: আমি সকালে ও রাতে খাওয়ার পর ওষুধ খাব এবং বেশি জ্বর হলে হাসপাতালে আসব...'
              }
              rows={4}
              indic={langCode !== 'en'}
              large
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                size="patient"
                disabled={quickCheckMutation.isPending}
              >
                {quickCheckMutation.isPending ? (
                  <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                ) : null}
                <span className="indic-text">
                  {quickCheckMutation.isPending ? 'Checking...' : `${t.checkMyAnswer} / Check Answer`}
                </span>
              </Button>

              {quickCheckResult ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="patient"
                  className="group"
                  onClick={handleRetryQuickCheck}
                >
                  <RefreshSpinIcon className="h-4 w-4 shrink-0" />
                  <span className="indic-text">{`${t.retryCheck} / Retry`}</span>
                </Button>
              ) : null}
            </div>
          </form>

          {quickCheckResult ? (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                  <span>Quick-Check Result:</span>
                  <span className="font-mono tabular-nums text-teal-800 dark:text-teal-300">
                    {quickCheckResult.correct_count}/{quickCheckResult.total} correct
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(quickCheckResult.items || []).some((it) => it.status !== 'correct') ? (
                    <SpeakButton
                      id="missed-items-audio"
                      lang={speechLocale}
                      text={(quickCheckResult.items || [])
                        .filter((it) => it.status !== 'correct')
                        .map((it) => `${it.label}: ${it.re_explanation_native || it.re_explanation_english}`)
                        .join('. ')}
                      playLabel={t.playAudio}
                      stopLabel={t.stopAudio}
                      variant="secondary"
                      size="compact"
                    />
                  ) : null}
                  <AiDraftBadge />
                </div>
              </div>

              <div className="space-y-3" data-testid="quick-check-items">
                {(quickCheckResult.items || []).map((item, idx) => {
                  const isCorrect = item.status === 'correct';
                  const isWrong = item.status === 'wrong';
                  const firstErrIdx = (quickCheckResult.items || []).findIndex((it) => it.status !== 'correct');

                  return (
                    <div
                      key={item.id || item.label}
                      ref={idx === firstErrIdx ? firstErrorRef : null}
                      style={{ transitionDelay: `${idx * 60}ms` }}
                      className={cn(
                        'rounded-xl border p-4 space-y-3 transition-all duration-200 ease-out motion-reduce:transition-none',
                        isCorrect
                          ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60'
                          : isWrong
                            ? 'border-red-200 bg-red-50 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60'
                            : 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60',
                        isSpeaking && speakingId === `reexplain-${item.id}` && 'ring-2 ring-teal-500/25 border-teal-400 dark:border-teal-400 dark:ring-teal-400/30'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-lg font-bold text-slate-900 dark:text-slate-50">{item.label}</span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold uppercase',
                            isCorrect
                              ? 'bg-emerald-100 text-emerald-800 motion-safe:animate-badge-in dark:bg-emerald-900/70 dark:text-emerald-200'
                              : isWrong
                                ? 'bg-red-100 text-red-800 dark:bg-red-900/70 dark:text-red-200'
                                : 'bg-amber-100 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200'
                          )}
                        >
                          {isCorrect ? (
                            <CheckDrawIcon className="h-3.5 w-3.5" isActive />
                          ) : (
                            <AlertTriangleShakeIcon className="h-3.5 w-3.5" isActive={isWrong} />
                          )}
                          <span>{item.status}</span>
                        </span>
                      </div>

                      {!isCorrect ? (
                        <div className="space-y-2.5">
                          <p className="text-lg font-medium text-slate-900 dark:text-slate-50 indic-text">
                            {item.re_explanation_native}
                          </p>
                          {langCode !== 'en' && item.re_explanation_english ? (
                            <p className="text-sm text-slate-700 dark:text-slate-300">{item.re_explanation_english}</p>
                          ) : null}
                          <SpeakButton
                            id={`reexplain-${item.id}`}
                            lang={speechLocale}
                            text={item.re_explanation_native || item.re_explanation_english}
                            playLabel={t.playAudio}
                            stopLabel={t.stopAudio}
                            variant="secondary"
                            size="compact"
                          />
                        </div>
                      ) : (
                        <p className="text-sm text-emerald-800 dark:text-emerald-300">{item.expected}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="p-6 sm:p-8 space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Ready to Take Home Your Care Plan?</h2>
            <p className="text-base text-slate-600 dark:text-slate-400">
              Confirm that you have understood your medicines and warning signs to open your printable referral letter, ASHA report, and daily schedule.
            </p>
          </div>

          {acceptMutation.isError ? (
            <ErrorAlert error={acceptMutation.error} onRetry={() => acceptMutation.mutate()} />
          ) : null}

          <Button
            type="button"
            size="lg"
            className="group w-full"
            onClick={() => acceptMutation.mutate()}
            disabled={acceptMutation.isPending || acceptedAnim}
          >
            {acceptedAnim ? (
              <CheckDrawIcon className="h-6 w-6 shrink-0 text-white" withCircle={false} isActive />
            ) : acceptMutation.isPending ? (
              <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <CheckDrawIcon className="h-5 w-5 shrink-0" />
            )}
            <span className="indic-text">
              {acceptedAnim
                ? 'Confirmed!'
                : acceptMutation.isPending
                  ? 'Confirming...'
                  : langCode === 'en'
                    ? 'Yes, I understood'
                    : `${t.acceptPlan} / Yes, I understood`}
            </span>
          </Button>
        </Card>
      </main>
    </div>
  );
}
