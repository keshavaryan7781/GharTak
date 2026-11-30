import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ArrowLeft, ArrowRight } from 'lucide-react';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import {
  getLanguageMeta,
  getVisitStatusMeta,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function SummaryPage() {
  const { id: visitId } = useParams();
  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: true,
  });

  const langMeta = getLanguageMeta(visit?.patient_language);
  const speechLocale = resolveSpeechLocale(visit?.patient_language);
  const statusMeta = getVisitStatusMeta(visit?.status);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-5">
        {/* Top Breadcrumb & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to="/doctor/queue"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:underline underline-offset-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Token Queue</span>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">Pre-Visit Summary Card</h1>
          </div>

          <Link
            to={`/doctor/visit/${visitId}/plan`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Plan Editor</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {isLoading ? (
          <Card className="p-8 space-y-4">
            <div className="h-6 w-1/3 rounded bg-slate-100" />
            <div className="h-24 w-full rounded bg-slate-100" />
          </Card>
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : visit ? (
          <div className="space-y-5">
            {/* Experimental Language Warning Banner */}
            {visit.language_experimental || langMeta.experimental ? (
              <div
                role="alert"
                data-testid="experimental-language-banner"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-100 px-4 py-3.5 text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
                <div className="text-sm leading-relaxed">
                  <span className="font-bold">Experimental language notice ({langMeta.englishName}): </span>
                  Translation accuracy for {langMeta.englishName} may be lower than Bengali or Hindi. Verify key symptom timelines and drug dosages directly with the patient or attendant.
                </div>
              </div>
            ) : null}

            {/* Patient Metadata Header */}
            <Card className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                  Token #{String(visit.token_number).padStart(2, '0')}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-base font-bold text-slate-900">{visit.patient_name}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-700">
                  {visit.patient_age}y / {visit.patient_sex}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-700">{visit.patient_district}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-medium text-slate-800">{langMeta.label}</span>
              </div>
              <span className="text-xs font-semibold text-teal-800">{statusMeta.label}</span>
            </Card>

            {/* 2-Column Scannable Clinical Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left 7 cols: English Summary + Original Phrases */}
              <div className="lg:col-span-7 space-y-5">
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <h2 className="text-base font-bold text-slate-900">English Clinical Summary</h2>
                    <AiDraftBadge />
                  </div>

                  {visit.summary ? (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-500">Chief Complaint</p>
                        <p className="mt-1 text-base font-semibold text-slate-900">
                          {visit.summary.chief_complaint}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500">Structured Narrative</p>
                        <p className="mt-1 text-sm sm:text-base text-slate-800 leading-relaxed">
                          {visit.summary.english_summary}
                        </p>
                      </div>

                      {visit.summary.key_points?.length > 0 ? (
                        <div className="border-t border-slate-200 pt-3">
                          <p className="text-xs font-semibold text-slate-500 mb-2">Key Points to Review</p>
                          <ul className="space-y-1.5 text-sm text-slate-800 list-disc pl-5">
                            {visit.summary.key_points.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Patient has not submitted their symptom intake yet.
                    </p>
                  )}
                </Card>

                {/* Patient Original Phrases */}
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="border-b border-slate-200 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Patient&apos;s Original Phrases ({langMeta.englishName})
                    </h2>
                  </div>

                  {visit.summary?.original_phrases?.length > 0 ? (
                    <ul className="divide-y divide-slate-200">
                      {visit.summary.original_phrases.map((phrase, idx) => (
                        <li key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                          <p className="text-lg font-medium text-slate-900 indic-text">
                            &ldquo;{phrase.native}&rdquo;
                          </p>
                          {phrase.gloss ? (
                            <p className="text-xs text-slate-600">{phrase.gloss}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-600">No phrases captured yet.</p>
                  )}
                </Card>
              </div>

              {/* Right 5 cols: Ambiguity & Warning Flags with Play Question */}
              <div className="lg:col-span-5 space-y-5">
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <h2 className="text-base font-bold text-slate-900">
                      Ambiguity &amp; Warning Flags
                    </h2>
                    <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                      {visit.summary?.flags?.length || 0} flags
                    </span>
                  </div>

                  {visit.summary?.flags?.length > 0 ? (
                    <div className="space-y-4">
                      {visit.summary.flags.map((flag) => {
                        const isWarning = flag.severity === 'warning';
                        return (
                          <div
                            key={flag.id}
                            className={cn(
                              'rounded-xl border p-4 space-y-3',
                              isWarning
                                ? 'border-red-200 bg-red-50/70'
                                : 'border-amber-200 bg-amber-50/70'
                            )}
                          >
                            <div className="flex items-start gap-2">
                              {isWarning ? (
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                              )}
                              <div className="space-y-1">
                                <p
                                  className={cn(
                                    'text-sm font-bold',
                                    isWarning ? 'text-red-900' : 'text-amber-900'
                                  )}
                                >
                                  {flag.label}
                                </p>
                                <p className="text-xs text-slate-700 leading-relaxed">
                                  {flag.detail}
                                </p>
                              </div>
                            </div>

                            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                              <p className="text-xs font-semibold text-slate-500">
                                Suggested Clarifying Question
                              </p>
                              <p className="text-base font-medium text-slate-900 indic-text">
                                {flag.question_native}
                              </p>
                              <p className="text-xs text-slate-600">{flag.question_english}</p>
                              <SpeakButton
                                id={`flag-question-${flag.id}`}
                                lang={speechLocale}
                                text={flag.question_native}
                                playLabel="Play Question"
                                stopLabel="Stop Question"
                                variant="secondary"
                                size="compact"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600">
                      No ambiguity or warning flags raised for this intake.
                    </p>
                  )}
                </Card>

                {/* Local Continuity Info */}
                <Card className="p-5 space-y-2 text-sm">
                  <h2 className="font-bold text-slate-900">Care Continuity Contacts</h2>
                  <p className="text-slate-700">
                    <span className="font-semibold text-slate-600">Local Doctor: </span>
                    {visit.local_doctor_name || 'Not listed'}
                  </p>
                  <p className="text-slate-700">
                    <span className="font-semibold text-slate-600">ASHA Worker: </span>
                    {visit.asha_name || 'Not listed'}
                  </p>
                </Card>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
