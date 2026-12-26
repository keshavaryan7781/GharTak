import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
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
import { StepProgress } from '../../components/StepProgress.jsx';
import { LiveSyncBadge } from '../../components/LiveSyncBadge.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { HumdumLogo } from '../../components/HumdumLogo.jsx';
import { ClockSweepIcon, RefreshSpinIcon } from '../../components/icons/index.js';
import { Button, Card } from '../../components/ui/primitives.jsx';

export default function WaitingPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

  const { data: visit, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } = useVisitPolling(visitId, {
    poll: true,
  });

  const checkedText = dataUpdatedAt
    ? Date.now() - dataUpdatedAt < 10000
      ? 'Checked just now'
      : `Checked ${Math.round((Date.now() - dataUpdatedAt) / 1000)}s ago`
    : 'Checking every 3s';

  useEffect(() => {
    setCurrentStep('waiting');
  }, [setCurrentStep]);

  useEffect(() => {
    if (visit && canPatientViewPlan(visit)) {
      if (visit.status === VISIT_STATUS.COMPLETED) {
        navigate(`/patient/visit/${visitId}/documents`, { replace: true });
      } else {
        navigate(`/patient/visit/${visitId}/plan`, { replace: true });
      }
    }
  }, [visit, visitId, navigate]);

  const { langCode, t } = useUiLang();
  const speechLocale = resolveSpeechLocale(langCode);
  const statusMeta = getVisitStatusMeta(visit?.status);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: t.myVisits }]} />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-5 px-4 py-8 sm:px-6">
        <StepProgress currentStep="waiting" />

        {isLoading ? (
          <SkeletonCard lines={2} className="w-full" />
        ) : isError ? (
          <div className="w-full">
            <ErrorAlert error={error} onRetry={refetch} />
          </div>
        ) : (
          <Card className="w-full p-6 sm:p-8 space-y-6">
            <div className="flex justify-center pb-1">
              <HumdumLogo size="md" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-slate-200 dark:border-slate-800 py-5">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">OPD Queue Token</p>
                <p className="mt-0.5 font-mono text-4xl font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                  #{String(visit?.token_number || 1).padStart(2, '0')}
                </p>
              </div>
              <div className="text-left sm:text-right space-y-1">
                <p className="text-base font-bold text-slate-900 dark:text-slate-50">{visit?.doctor_name}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">{visit?.hospital}</p>
                <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">{statusMeta.label}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6 space-y-4 dark:border-teal-800 dark:bg-teal-950/50">
              <div className="flex items-start gap-3.5">
                <span className="relative mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-100 ring-4 ring-teal-500/15 dark:bg-teal-900/60 dark:ring-teal-400/20">
                  <ClockSweepIcon className="h-5 w-5 text-teal-800 dark:text-teal-300" isActive />
                </span>
                <div className="space-y-2">
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                    {t.waitingTitle}
                  </h1>
                  <p className="text-lg text-slate-700 dark:text-slate-300 indic-text">{t.waitingBody}</p>
                  {langCode !== 'en' ? (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Summary sent — waiting for your turn. Your approved care plan will open automatically once ready.
                    </p>
                  ) : null}
                </div>
              </div>

              <SpeakButton
                id="waiting-audio"
                lang={speechLocale}
                text={`${t.waitingTitle}। ${t.waitingBody}`}
                playLabel={t.playAudio}
                stopLabel={t.stopAudio}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <LiveSyncBadge label="Live · updates every 3s" />
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {checkedText}
                </span>
              </div>
              <Button
                variant="secondary"
                size="patient"
                className="group"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshSpinIcon className="h-4 w-4 shrink-0" isLoading={isFetching} />
                <span>Check Now</span>
              </Button>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
