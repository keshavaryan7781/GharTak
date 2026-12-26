import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import {
  getLanguageMeta,
  getVisitStatusMeta,
  quotedPhraseIndices,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  AlertTriangleShakeIcon,
  ArrowLeftGlideIcon,
  ArrowRightGlideIcon,
  LanguagesSwapIcon,
} from '../../components/icons/index.js';
import { Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';
import { haptic } from '../../utils/haptics.js';

export default function SummaryPage() {
  const { id: visitId } = useParams();
  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: true,
  });
  const [selectedFlagId, setSelectedFlagId] = useState(null);

  const langMeta = getLanguageMeta(visit?.patient_language);
  const speechLocale = resolveSpeechLocale(visit?.summary_language);
  const statusMeta = getVisitStatusMeta(visit?.status);

  const highlightedPhraseIndices = useMemo(() => {
    if (!selectedFlagId || !visit?.summary?.flags?.length) return new Set();
    const flag = visit.summary.flags.find((f) => f.id === selectedFlagId);
    return new Set(quotedPhraseIndices(flag, visit.summary.original_phrases));
  }, [selectedFlagId, visit?.summary?.flags, visit?.summary?.original_phrases]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-5">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to="/doctor/queue"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 dark:text-teal-300 hover:underline underline-offset-4"
            >
              <ArrowLeftGlideIcon className="h-4 w-4" />
              <span>Back to Token Queue</span>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Pre-Visit Summary Card</h1>
          </div>

          <Link
            to={`/doctor/visit/${visitId}/plan`}
            className="group inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>Open Plan Editor</span>
            <ArrowRightGlideIcon className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : visit ? (
          <div className="space-y-5">

            {visit.language_experimental || langMeta.experimental ? (
              <div
                role="alert"
                data-testid="experimental-language-banner"
                className="group flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
              >
                <AlertTriangleShakeIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-800 dark:text-amber-300" />
                <div className="text-sm leading-relaxed">
                  <span className="font-bold">Experimental language notice ({langMeta.englishName}): </span>
                  Translation accuracy for {langMeta.englishName} may be lower than Bengali or Hindi. Verify key symptom timelines and drug dosages directly with the patient or attendant.
                </div>
              </div>
            ) : null}

            <Card className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-mono text-lg font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                  Token #{String(visit.token_number).padStart(2, '0')}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-base font-bold text-slate-900 dark:text-slate-50">{visit.patient_name}</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {visit.patient_age}y / {visit.patient_sex}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-700 dark:text-slate-300">{visit.patient_district}</span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{langMeta.label}</span>
              </div>
              <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">{statusMeta.label}</span>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

              <div className="lg:col-span-7 space-y-5">
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">English Clinical Summary</h2>
                    <AiDraftBadge />
                  </div>

                  {visit.summary ? (
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Chief Complaint</p>
                        <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50">
                          {visit.summary.chief_complaint}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Structured Narrative</p>
                        <p className="mt-1 text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                          {visit.summary.english_summary}
                        </p>
                      </div>

                      {visit.summary.key_points?.length > 0 ? (
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Key Points to Review</p>
                          <ul className="space-y-1.5 text-sm text-slate-800 dark:text-slate-200 list-disc pl-5">
                            {visit.summary.key_points.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Patient has not submitted their symptom intake yet.
                    </p>
                  )}
                </Card>

                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="group flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                      <LanguagesSwapIcon className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400" />
                      <span>Patient&apos;s Original Phrases ({langMeta.englishName})</span>
                    </h2>
                    {selectedFlagId ? (
                      <button
                        type="button"
                        onClick={() => setSelectedFlagId(null)}
                        className="text-xs font-semibold text-amber-800 hover:underline dark:text-amber-300 cursor-pointer"
                      >
                        Clear highlight
                      </button>
                    ) : null}
                  </div>

                  {visit.summary?.original_phrases?.length > 0 ? (
                    <ul className="space-y-2.5">
                      {visit.summary.original_phrases.map((phrase, idx) => {
                        const isSpotlighted = highlightedPhraseIndices.has(idx);
                        return (
                          <li
                            key={idx}
                            data-spotlight={isSpotlighted ? 'true' : undefined}
                            className={cn(
                              'rounded-xl border px-3.5 py-3 space-y-1 transition-all duration-200 motion-reduce:transition-none',
                              isSpotlighted
                                ? 'border-amber-400 ring-2 ring-amber-400 bg-amber-50/60 dark:border-amber-500 dark:ring-amber-500 dark:bg-amber-950/40'
                                : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/40'
                            )}
                          >
                            <p className="text-lg font-medium text-slate-900 dark:text-slate-50 indic-text">
                              &ldquo;{phrase.native}&rdquo;
                            </p>
                            {phrase.gloss ? (
                              <p className="text-xs text-slate-600 dark:text-slate-400">{phrase.gloss}</p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-600 dark:text-slate-400">No phrases captured yet.</p>
                  )}
                </Card>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                      Ambiguity &amp; Warning Flags
                    </h2>
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                      {visit.summary?.flags?.length || 0} flags
                    </span>
                  </div>

                  {visit.summary?.flags?.length > 0 ? (
                    <div className="space-y-4">
                      {visit.summary.flags.map((flag) => {
                        const isWarning = flag.severity === 'warning';
                        const isSelected = selectedFlagId === flag.id;
                        const hasPhrase = quotedPhraseIndices(flag, visit.summary.original_phrases).length > 0;
                        return (
                          <div
                            key={flag.id}
                            className={cn(
                              'rounded-xl border p-4 space-y-3 transition-all duration-200 motion-reduce:transition-none',
                              isSelected
                                ? 'border-amber-400 ring-2 ring-amber-400 bg-amber-50/60 dark:border-amber-500 dark:ring-amber-500 dark:bg-amber-950/40'
                                : isWarning
                                  ? 'border-red-200 bg-red-50/80 dark:border-red-800 dark:bg-red-950/60'
                                  : 'border-amber-200 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/60'
                            )}
                          >
                            <button
                              type="button"
                              aria-pressed={hasPhrase ? isSelected : undefined}
                              disabled={!hasPhrase}
                              onClick={() => {
                                haptic(15);
                                setSelectedFlagId((prev) => (prev === flag.id ? null : flag.id));
                              }}
                              className="group w-full flex items-start gap-2 text-left rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 cursor-pointer"
                            >
                              <AlertTriangleShakeIcon
                                className={cn(
                                  'mt-0.5 h-4 w-4 shrink-0',
                                  isWarning
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-amber-800 dark:text-amber-300'
                                )}
                                isActive={isSelected}
                              />
                              <div className="space-y-1 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p
                                    className={cn(
                                      'text-sm font-bold',
                                      isWarning ? 'text-red-900 dark:text-red-200' : 'text-amber-900 dark:text-amber-200'
                                    )}
                                  >
                                    {flag.label}
                                  </p>
                                  <span className="text-[11px] font-semibold text-amber-800/80 dark:text-amber-300/80">
                                    {!hasPhrase ? '' : isSelected ? 'Highlighted' : 'Show phrase'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                  {flag.detail}
                                </p>
                              </div>
                            </button>

                            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-700 dark:bg-slate-900">
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Suggested Clarifying Question
                              </p>
                              <p className="text-base font-medium text-slate-900 dark:text-slate-50 indic-text">
                                {flag.question_native}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400">{flag.question_english}</p>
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
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      No ambiguity or warning flags raised for this intake.
                    </p>
                  )}
                </Card>

                <Card className="p-5 space-y-2 text-sm">
                  <h2 className="font-bold text-slate-900 dark:text-slate-50">Care Continuity Contacts</h2>
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Local Doctor: </span>
                    {visit.local_doctor_name || 'Not listed'}
                  </p>
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">ASHA Worker: </span>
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
