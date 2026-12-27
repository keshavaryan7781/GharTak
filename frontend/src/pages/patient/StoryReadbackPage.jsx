import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { confirmStory, submitIntake } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useUiLang } from '../../store/useLangStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import { resolveSpeechLocale } from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { StepProgress } from '../../components/StepProgress.jsx';
import { HowToUseCard } from '../../components/HowToUseCard.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  ArrowRightGlideIcon,
  CheckDrawIcon,
  MicWaveIcon,
  RefreshSpinIcon,
  SpeakerPulseIcon,
} from '../../components/icons/index.js';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function StoryReadbackPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);
  const isSpeaking = useVisitUIStore((s) => s.isSpeaking);
  const speakingId = useVisitUIStore((s) => s.speakingId);

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, { poll: false });

  const { langCode, t } = useUiLang();
  const speechLocale = resolveSpeechLocale(langCode);

  const [rawText, setRawText] = useState('');
  const [step, setStep] = useState(1);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    setCurrentStep('story');
  }, [setCurrentStep]);

  useEffect(() => {
    if (visit?.intake?.raw_text && !rawText) {
      setRawText(visit.intake.raw_text);
      if (visit.intake.readback_native && !visit.intake.confirmed_at) {
        setStep(2);
      }
    }
  }, [visit, rawText]);

  const intakeMutation = useMutation({
    mutationFn: (payload) => submitIntake(visitId, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(['visit', visitId], data);
      setStep(2);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: () => confirmStory(visitId, { confirmed: true }),
    onSuccess: (data) => {
      queryClient.setQueryData(['visit', visitId], data);
      setCurrentStep('waiting');
      navigate(`/patient/visit/${visitId}/waiting`);
    },
  });

  const handlePrepareReadback = (e) => {
    e.preventDefault();
    setLocalError('');
    intakeMutation.reset();

    if (!rawText.trim()) {
      setLocalError(t.errStory);
      return;
    }
    intakeMutation.mutate({ raw_text: rawText.trim(), language: langCode });
  };

  // Empty after the patient switches language: the story is shown again so the read-back is made in the new one.
  const readbackText = visit?.intake?.readback_native || '';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/patient/join', label: t.myVisits },
        ]}
      />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4 sm:px-6 lg:py-8 space-y-5">
        <StepProgress currentStep="story" />

        <HowToUseCard
          title={t.forPatients}
          indic={langCode !== 'en'}
          steps={[
            { icon: MicWaveIcon, title: t.micStart },
            { icon: SpeakerPulseIcon, title: t.playAudio },
            { icon: CheckDrawIcon, title: t.yesCorrect },
          ]}
        />

        {isLoading ? (
          <SkeletonCard lines={3} />
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : (
          <Card className="p-5 sm:p-8 space-y-4 sm:space-y-6">

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  Token #{String(visit?.token_number || 1).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{visit?.doctor_name}</span>
              </div>
              <span className="font-semibold text-teal-800 dark:text-teal-300">
                Step {step} of 2
              </span>
            </div>

            {step === 1 || !readbackText ? (
              <form onSubmit={handlePrepareReadback} className="space-y-5">
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                    {t.storyTitle}
                  </h1>
                  <p className="text-lg text-slate-600 dark:text-slate-400 indic-text">{t.storySubtitle}</p>
                  {langCode !== 'en' ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Describe your symptoms, how long they have lasted, and any medicines you already take.
                    </p>
                  ) : null}
                </div>

                <SpeakButton
                  id="story-prompt"
                  lang={speechLocale}
                  text={`${t.storyTitle}। ${t.storySubtitle}`}
                  playLabel={t.playAudio}
                  stopLabel={t.stopAudio}
                  variant="secondary"
                />

                {localError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                  >
                    {localError}
                  </div>
                ) : null}

                {intakeMutation.isError ? (
                  <ErrorAlert
                    error={intakeMutation.error}
                    onRetry={() => intakeMutation.mutate({ raw_text: rawText.trim(), language: langCode })}
                  />
                ) : null}

                <VoiceTextarea
                  id="patient-story-textarea"
                  sampleWords={(s) => s.story}
                  lang={langCode}
                  label={langCode === 'en' ? 'Your Symptoms' : `${t.storyTitle}`}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={t.storyPlaceholder}
                  rows={5}
                  autoFocus
                  indic={langCode !== 'en'}
                  large
                />

                {intakeMutation.isPending ? (
                  <SkeletonCard
                    lines={2}
                    className="border-teal-200 bg-teal-50/40 dark:border-teal-800 dark:bg-teal-950/30"
                  />
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  className="group w-full"
                  disabled={intakeMutation.isPending}
                >
                  {intakeMutation.isPending ? (
                    <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span className="indic-text">
                    {intakeMutation.isPending ? 'Preparing summary...' : `${t.prepareReadback} / Continue`}
                  </span>
                  {!intakeMutation.isPending ? (
                    <ArrowRightGlideIcon className="h-5 w-5 shrink-0" />
                  ) : null}
                </Button>
              </form>
            ) : (
              <div className="space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                      {t.readbackTitle}
                    </h1>
                    {langCode !== 'en' ? (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Listen carefully and confirm if this matches your problem.
                      </p>
                    ) : null}
                  </div>
                  <AiDraftBadge />
                </div>

                <div
                  className={cn(
                    'rounded-2xl border p-4 sm:p-6 space-y-4 transition-all duration-200 ease-out motion-reduce:transition-none',
                    isSpeaking && speakingId === 'readback-audio'
                      ? 'border-teal-400 bg-teal-50 ring-2 ring-teal-500/25 dark:border-teal-400 dark:bg-teal-950/70 dark:ring-teal-400/30'
                      : 'border-teal-200 bg-teal-50 dark:border-teal-800 dark:bg-teal-950/50'
                  )}
                >
                  <p
                    data-testid="readback-text"
                    className="text-lg sm:text-xl font-medium text-slate-900 dark:text-slate-50 indic-text"
                  >
                    {readbackText}
                  </p>

                  <SpeakButton
                    id="readback-audio"
                    lang={speechLocale}
                    text={readbackText}
                    playLabel={`${t.playAudio} / Play`}
                    stopLabel={t.stopAudio}
                    variant="primary"
                    showSpeedToggle
                    className="w-full sm:w-auto"
                  />
                </div>

                {confirmMutation.isError ? (
                  <ErrorAlert
                    error={confirmMutation.error}
                    onRetry={() => confirmMutation.mutate()}
                  />
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <Button
                    type="button"
                    size="patient"
                    onClick={() => confirmMutation.mutate()}
                    disabled={confirmMutation.isPending}
                    className="group w-full"
                  >
                    {confirmMutation.isPending ? (
                      <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckDrawIcon className="h-5 w-5 shrink-0" />
                    )}
                    <span className="indic-text">
                      {confirmMutation.isPending ? 'Sending...' : `${t.yesCorrect} / Yes, Correct`}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="patient"
                    onClick={() => setStep(1)}
                    disabled={confirmMutation.isPending}
                    className="group w-full"
                  >
                    <RefreshSpinIcon className="h-5 w-5 shrink-0" />
                    <span className="indic-text">{`${t.fixIt} / Fix It`}</span>
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}
      </main>
    </div>
  );
}
