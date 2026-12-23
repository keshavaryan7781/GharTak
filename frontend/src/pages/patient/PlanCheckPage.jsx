import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Moon,
  RotateCcw,
  Sun,
  Sunrise,
} from 'lucide-react';
import { acceptPlan, recordPlanPlayed, submitQuickCheck } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  canPatientViewPlan,
  getPatientStrings,
  groupMedicinesByTimeOfDay,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function PlanCheckPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: true,
  });

  const [recallText, setRecallText] = useState('');
  const [checkValidationError, setCheckValidationError] = useState('');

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
    },
  });

  const acceptMutation = useMutation({
    mutationFn: () => acceptPlan(visitId),
    onSuccess: (data) => {
      if (data?.visit) {
        queryClient.setQueryData(['visit', visitId], { visit: data.visit });
      }
      setCurrentStep('documents');
      navigate(`/patient/visit/${visitId}/documents`);
    },
  });

  const langCode = visit?.patient_language || user?.preferred_language || 'bn';
  const speechLocale = resolveSpeechLocale(langCode);
  const t = getPatientStrings(langCode);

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
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: 'My Visits' }]} />
        <main className="mx-auto w-full max-w-3xl px-4 py-8">
          <Card className="p-8 space-y-4">
            <div className="h-7 w-1/2 rounded bg-slate-100" />
            <div className="h-28 w-full rounded bg-slate-100" />
          </Card>
        </main>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: 'My Visits' }]} />
        <main className="mx-auto w-full max-w-3xl px-4 py-8">
          <ErrorAlert error={error} onRetry={refetch} />
        </main>
      </div>
    );
  }

  // Strict safety rule: NEVER display an unapproved plan to the patient
  if (!canPatientViewPlan(visit)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <SafetyBanner />
        <AppHeader navLinks={[{ to: '/patient/join', label: 'My Visits' }]} />
        <main className="mx-auto w-full max-w-2xl px-4 py-10">
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <Clock className="mt-1 h-6 w-6 shrink-0 text-teal-800" aria-hidden="true" />
              <div className="space-y-2">
                <h1 className="text-2xl font-bold text-slate-900">Care Plan Not Approved Yet</h1>
                <p className="text-lg text-slate-600">
                  Your doctor is still reviewing and verifying your care plan. Please wait on the waiting screen until it is approved.
                </p>
              </div>
            </div>
            <Link
              to={`/patient/visit/${visitId}/waiting`}
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-700 px-6 py-3 text-lg font-semibold text-white hover:bg-teal-800"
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
      icon: Sunrise,
      medicines: grouped.morning,
    },
    {
      key: 'afternoon',
      title: langCode === 'en' ? 'Afternoon' : `${t.afternoon} (Afternoon)`,
      icon: Sun,
      medicines: grouped.afternoon,
    },
    {
      key: 'night',
      title: langCode === 'en' ? 'Night' : `${t.night} (Night)`,
      icon: Moon,
      medicines: grouped.night,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: 'My Visits' }]} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10 space-y-8">
        {/* Section 1: Approved Care Plan Player */}
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  Token #{String(visit.token_number).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{visit.doctor_name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-green-700">Doctor Approved</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 indic-text">
                {t.planTitle}
              </h1>
              {langCode !== 'en' ? (
                <p className="text-sm text-slate-500">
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
                onPlayStart={() => playedMutation.mutate({ slot: 'full_plan' })}
              />
              <span
                data-testid="play-count"
                className="text-xs font-medium text-slate-600 font-mono tabular-nums"
              >
                Played {playCount} {playCount === 1 ? 'time' : 'times'}
              </span>
            </div>
          </div>

          {/* Morning / Afternoon / Night Schedule */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {scheduleSlots.map((slot) => {
              const Icon = slot.icon;
              const slotSpeechText =
                slot.medicines.length > 0
                  ? `${slot.title}: ${slot.medicines
                      .map((m) => `${m.name} ${m.dose}, ${m.native_instruction || m.instruction}, ${m.duration}`)
                      .join('. ')}`
                  : '';

              return (
                <section
                  key={slot.key}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                      <Icon className="h-5 w-5 text-teal-800 shrink-0" aria-hidden="true" />
                      <h2 className="text-lg font-bold text-slate-900 indic-text">{slot.title}</h2>
                    </div>

                    {slot.medicines.length === 0 ? (
                      <p className="text-base text-slate-500 py-2">No medicine scheduled.</p>
                    ) : (
                      <ul className="space-y-3">
                        {slot.medicines.map((med) => (
                          <li key={`${slot.key}-${med.id || med.name}`} className="space-y-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-lg font-bold text-slate-900">{med.name}</span>
                              <span className="font-mono text-base font-semibold text-teal-800 tabular-nums">
                                {med.dose}
                              </span>
                            </div>
                            <p className="text-lg text-slate-800 indic-text">
                              {med.native_instruction || med.instruction}
                            </p>
                            <p className="text-sm text-slate-600">
                              {med.instruction} · {med.duration}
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

          {/* Tests & Follow-Up */}
          {(plan.tests?.length > 0 || plan.follow_up) ? (
            <div className="border-t border-slate-200 pt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              {plan.tests?.length > 0 ? (
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900">Tests Ordered</h2>
                  <ul className="space-y-2">
                    {plan.tests.map((testItem) => (
                      <li key={testItem.id || testItem.name} className="text-lg text-slate-800 indic-text">
                        <span className="font-semibold">{testItem.name}</span> — {testItem.when}
                        {testItem.native_text ? (
                          <span className="block text-base text-slate-700 mt-0.5">{testItem.native_text}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {plan.follow_up ? (
                <div className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900">Next Visit / Follow-up</h2>
                  <p className="text-lg text-slate-800 indic-text">{plan.follow_up}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Warning Signs */}
          {plan.warnings?.length > 0 ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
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
                    <p className="text-lg font-semibold text-red-900 indic-text">
                      {w.native_text || w.text}
                    </p>
                    {w.native_text && langCode !== 'en' ? (
                      <p className="text-sm text-red-800">{w.text}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {/* Section 2: Quick Check (Patient Teach-Back) */}
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-slate-900 indic-text">
                {t.quickCheckTitle}
              </h2>
              <p className="text-lg text-slate-600 indic-text">{t.quickCheckSubtitle}</p>
              {langCode !== 'en' ? (
                <p className="text-sm text-slate-500">
                  Repeat back when you will take your medicines and when to come back to the hospital.
                </p>
              ) : null}
            </div>
            <SpeakButton
              id="quick-check-prompt"
              lang={speechLocale}
              text={`${t.quickCheckTitle}। ${t.quickCheckSubtitle}`}
              playLabel={t.playAudio}
              stopLabel={t.stopAudio}
              variant="secondary"
            />
          </div>

          {checkValidationError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800"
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
                <span className="indic-text">
                  {quickCheckMutation.isPending ? 'Checking...' : `${t.checkMyAnswer} / Check Answer`}
                </span>
              </Button>

              {quickCheckResult ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="patient"
                  onClick={handleRetryQuickCheck}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="indic-text">{`${t.retryCheck} / Retry`}</span>
                </Button>
              ) : null}
            </div>
          </form>

          {/* Per-item Quick-Check Feedback */}
          {quickCheckResult ? (
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-base font-bold text-slate-900">
                  <span>Quick-Check Result:</span>
                  <span className="font-mono tabular-nums text-teal-800">
                    {quickCheckResult.correct_count}/{quickCheckResult.total} correct
                  </span>
                </div>
                <AiDraftBadge />
              </div>

              <div className="space-y-3" data-testid="quick-check-items">
                {(quickCheckResult.items || []).map((item) => {
                  const isCorrect = item.status === 'correct';
                  const isWrong = item.status === 'wrong';

                  return (
                    <div
                      key={item.id || item.label}
                      className={cn(
                        'rounded-xl border p-4 space-y-3',
                        isCorrect
                          ? 'border-green-200 bg-green-50/70'
                          : isWrong
                            ? 'border-red-200 bg-red-50/80'
                            : 'border-amber-200 bg-amber-50/80'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-lg font-bold text-slate-900">{item.label}</span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold uppercase',
                            isCorrect
                              ? 'bg-green-100 text-green-700'
                              : isWrong
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          )}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : isWrong ? (
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{item.status}</span>
                        </span>
                      </div>

                      {!isCorrect ? (
                        <div className="space-y-2.5">
                          <p className="text-lg font-medium text-slate-900 indic-text">
                            {item.re_explanation_native}
                          </p>
                          {langCode !== 'en' && item.re_explanation_english ? (
                            <p className="text-sm text-slate-700">{item.re_explanation_english}</p>
                          ) : null}
                          <SpeakButton
                            id={`reexplain-${item.id}`}
                            lang={speechLocale}
                            text={item.re_explanation_native || item.re_explanation_english}
                            playLabel="Play Re-explanation"
                            stopLabel={t.stopAudio}
                            variant="secondary"
                            size="compact"
                          />
                        </div>
                      ) : (
                        <p className="text-sm text-green-800">{item.expected}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Card>

        {/* Section 3: Final Patient Acceptance */}
        <Card className="p-6 sm:p-8 space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900">Ready to Take Home Your Care Plan?</h2>
            <p className="text-base text-slate-600">
              Confirm that you have understood your medicines and warning signs to open your printable referral letter, ASHA report, and daily schedule.
            </p>
          </div>

          {acceptMutation.isError ? (
            <ErrorAlert error={acceptMutation.error} onRetry={() => acceptMutation.mutate()} />
          ) : null}

          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => acceptMutation.mutate()}
            disabled={acceptMutation.isPending}
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="indic-text">
              {acceptMutation.isPending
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
