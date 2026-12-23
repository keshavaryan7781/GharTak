import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { confirmStory, submitIntake } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import { getPatientStrings, resolveSpeechLocale } from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card } from '../../components/ui/primitives.jsx';

export default function StoryReadbackPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, { poll: false });

  const langCode = visit?.patient_language || user?.preferred_language || 'bn';
  const speechLocale = resolveSpeechLocale(langCode);
  const t = getPatientStrings(langCode);

  const [rawText, setRawText] = useState('');
  const [step, setStep] = useState(1); // 1 = Tell Problem, 2 = Read-Back Confirmation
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
      setLocalError('Please speak or type your symptoms before continuing.');
      return;
    }
    intakeMutation.mutate({ raw_text: rawText.trim(), language: langCode });
  };

  const readbackText = visit?.intake?.readback_native || '';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/patient/join', label: 'My Visits' },
        ]}
      />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4 sm:px-6 lg:py-8">
        {isLoading ? (
          <Card className="p-6 sm:p-8 space-y-4">
            <div className="h-7 w-1/2 rounded bg-slate-100" />
            <div className="h-32 w-full rounded bg-slate-100" />
          </Card>
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : (
          <Card className="p-5 sm:p-8 space-y-4 sm:space-y-6">
            {/* Visit context bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-sm text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  Token #{String(visit?.token_number || 1).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{visit?.doctor_name}</span>
              </div>
              <span className="font-semibold text-teal-800">
                Step {step} of 2
              </span>
            </div>

            {step === 1 ? (
              <form onSubmit={handlePrepareReadback} className="space-y-5">
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 indic-text">
                    {t.storyTitle}
                  </h1>
                  <p className="text-lg text-slate-600 indic-text">{t.storySubtitle}</p>
                  {langCode !== 'en' ? (
                    <p className="text-sm text-slate-500">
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
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-medium text-red-800"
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

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={intakeMutation.isPending}
                >
                  <span className="indic-text">
                    {intakeMutation.isPending ? 'Preparing summary...' : `${t.prepareReadback} / Continue`}
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </Button>
              </form>
            ) : (
              <div className="space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-3xl font-bold text-slate-900 indic-text">
                      {t.readbackTitle}
                    </h1>
                    {langCode !== 'en' ? (
                      <p className="text-sm text-slate-500">
                        Listen carefully and confirm if this matches your problem.
                      </p>
                    ) : null}
                  </div>
                  <AiDraftBadge />
                </div>

                <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-6 space-y-4">
                  <p
                    data-testid="readback-text"
                    className="text-lg sm:text-xl font-medium text-slate-900 indic-text"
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
                    className="w-full"
                  >
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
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
                    className="w-full"
                  >
                    <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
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
