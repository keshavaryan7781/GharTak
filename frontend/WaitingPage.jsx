import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, RefreshCw } from 'lucide-react';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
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
import { Button, Card } from '../../components/ui/primitives.jsx';

export default function WaitingPage() {
  const { id: visitId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

  const { data: visit, isLoading, isError, error, refetch, isFetching } = useVisitPolling(visitId, {
    poll: true,
  });

  useEffect(() => {
    setCurrentStep('waiting');
  }, [setCurrentStep]);

  // Redirect automatically as soon as doctor approves the care plan
  useEffect(() => {
    if (visit && canPatientViewPlan(visit)) {
      if (visit.status === VISIT_STATUS.COMPLETED) {
        navigate(`/patient/visit/${visitId}/documents`, { replace: true });
      } else {
        navigate(`/patient/visit/${visitId}/plan`, { replace: true });
      }
    }
  }, [visit, visitId, navigate]);

  const langCode = visit?.patient_language || user?.preferred_language || 'bn';
  const speechLocale = resolveSpeechLocale(langCode);
  const t = getPatientStrings(langCode);
  const statusMeta = getVisitStatusMeta(visit?.status);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader navLinks={[{ to: '/patient/join', label: 'My Visits' }]} />

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-8 sm:px-6">
        {isLoading ? (
          <Card className="w-full p-8 space-y-4">
            <div className="h-8 w-2/3 rounded bg-slate-100" />
            <div className="h-20 w-full rounded bg-slate-100" />
          </Card>
        ) : isError ? (
          <div className="w-full">
            <ErrorAlert error={error} onRetry={refetch} />
          </div>
        ) : (
          <Card className="w-full p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <p className="text-sm font-medium text-slate-600">OPD Queue Token</p>
                <p className="mt-0.5 font-mono text-4xl font-bold text-teal-800 tabular-nums">
                  #{String(visit?.token_number || 1).padStart(2, '0')}
                </p>
              </div>
              <div className="text-left sm:text-right space-y-1">
                <p className="text-base font-bold text-slate-900">{visit?.doctor_name}</p>
                <p className="text-sm text-slate-600">{visit?.hospital}</p>
                <p className="text-xs font-semibold text-teal-800">{statusMeta.label}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Clock className="mt-1 h-6 w-6 shrink-0 text-teal-800" aria-hidden="true" />
                <div className="space-y-2">
                  <h1 className="text-2xl font-bold text-slate-900 indic-text">
                    {t.waitingTitle}
                  </h1>
                  <p className="text-lg text-slate-700 indic-text">{t.waitingBody}</p>
                  {langCode !== 'en' ? (
                    <p className="text-sm text-slate-600">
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
              <p className="text-sm text-slate-600">
                Checking automatically for your doctor&apos;s approved plan.
              </p>
              <Button
                variant="secondary"
                size="patient"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw
                  className={`h-4 w-4 shrink-0 ${isFetching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Check Now</span>
              </Button>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
