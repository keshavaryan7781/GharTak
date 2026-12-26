import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { generateDocuments } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useUiLang } from '../../store/useLangStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  groupMedicinesByTimeOfDay,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { StepProgress } from '../../components/StepProgress.jsx';
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { HumdumLogo } from '../../components/HumdumLogo.jsx';
import {
  ArrowLeftGlideIcon,
  LanguagesSwapIcon,
  PrinterSlideIcon,
  RefreshSpinIcon,
} from '../../components/icons/index.js';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function DocumentsPage() {
  const { id: visitId } = useParams();
  const queryClient = useQueryClient();
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);
  const [activeDocTab, setActiveDocTab] = useState('letter');
  const [printMode, setPrintMode] = useState('all');

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: false,
  });

  const docsMutation = useMutation({
    mutationFn: () => generateDocuments(visitId),
    onSuccess: (data) => {
      if (data?.visit) {
        queryClient.setQueryData(['visit', visitId], { visit: data.visit });
      }
    },
  });

  useEffect(() => {
    setCurrentStep('documents');
  }, [setCurrentStep]);

  useEffect(() => {
    if (visit && !visit.documents && !docsMutation.isPending && !docsMutation.isError) {
      docsMutation.mutate();
    }
  }, [visit, docsMutation]);

  const { langCode, t } = useUiLang();
  const speechLocale = resolveSpeechLocale(visit?.patient_language || langCode); // the plan keeps the language the doctor approved

  const docs = docsMutation.data?.documents || visit?.documents;

  const handlePrint = () => {
    window.print();
  };

  const docTabs = [
    { id: 'letter', label: 'Local Doctor Letter (EN)' },
    { id: 'asha', label: 'ASHA Report' },
    { id: 'schedule', label: 'My Daily Schedule' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[{ to: '/patient/join', label: t.myVisits }]}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10 space-y-6">
        <StepProgress currentStep="documents" />

        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to={`/patient/visit/${visitId}/plan`}
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 dark:text-teal-300 hover:underline underline-offset-4"
            >
              <ArrowLeftGlideIcon className="h-4 w-4" />
              <span>Back to Care Plan</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 indic-text">
              {t.docsTitle}
            </h1>
            {langCode !== 'en' ? (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                End-of-Visit Documents — Print or save as A4 PDF for your local doctor, ASHA worker, and home use.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {docs ? (
              <div
                role="group"
                aria-label="Print selection"
                className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => setPrintMode('current')}
                  className={cn(
                    'min-h-9 rounded-lg px-2.5 py-1 transition-all duration-150 cursor-pointer whitespace-nowrap',
                    printMode === 'current'
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  )}
                >
                  Current Tab
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMode('all')}
                  className={cn(
                    'min-h-9 rounded-lg px-2.5 py-1 transition-all duration-150 cursor-pointer whitespace-nowrap',
                    printMode === 'all'
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  )}
                >
                  All 3 Docs
                </button>
              </div>
            ) : null}
            <Button
              variant="secondary"
              size="patient"
              className="group"
              onClick={() => docsMutation.mutate()}
              disabled={docsMutation.isPending}
            >
              <RefreshSpinIcon className="h-4 w-4 shrink-0" isLoading={docsMutation.isPending} />
              <span>Refresh Docs</span>
            </Button>
            <Button size="patient" className="group" onClick={handlePrint}>
              <PrinterSlideIcon className="h-5 w-5 shrink-0" />
              <span className="indic-text">
                {langCode === 'en' ? 'Print / Save PDF' : `${t.printSave} / Print PDF`}
              </span>
            </Button>
          </div>
        </div>

        {docs ? (
          <div
            role="tablist"
            aria-label="Visit documents"
            className="no-print grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-xl bg-slate-200/70 p-1.5 dark:bg-slate-800"
          >
            {docTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeDocTab === tab.id}
                onClick={() => setActiveDocTab(tab.id)}
                className={cn(
                  'group inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap',
                  activeDocTab === tab.id
                    ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                {tab.id !== 'letter' ? <LanguagesSwapIcon className="h-4 w-4 shrink-0" /> : null}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        ) : null}

        {isLoading || (docsMutation.isPending && !docs) ? (
          <SkeletonCard lines={4} />
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : docsMutation.isError ? (
          <ErrorAlert error={docsMutation.error} onRetry={() => docsMutation.mutate()} />
        ) : docs ? (
          <div className="print-surface space-y-6">

            <Card
              className={cn(
                'print-card p-6 sm:p-8 space-y-5',
                printMode === 'all' && 'print-break-after',
                activeDocTab === 'letter' ? 'block' : printMode === 'all' ? 'hidden print:block' : 'hidden no-print'
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-2">
                  <HumdumLogo size="sm" />
                  <p className="print-accent text-xs font-semibold text-teal-800 dark:text-teal-300">Document 1 of 3 · English</p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                    {docs.local_doctor_letter.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {docs.local_doctor_letter.sender} · {docs.local_doctor_letter.date}
                  </p>
                </div>
                <AiDraftBadge className="no-print" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-semibold text-slate-600 dark:text-slate-400">To: </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-50">{docs.local_doctor_letter.recipient}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Patient: </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-50">{docs.local_doctor_letter.patient_line}</span>
                </div>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Clinical Summary</h3>
                  <p className="mt-1 whitespace-pre-line">{docs.local_doctor_letter.summary}</p>
                </div>
                {docs.local_doctor_letter.medicines_text ? (<div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Approved Medications</h3>
                  <pre className="mt-1 whitespace-pre-wrap font-sans text-sm sm:text-base text-slate-800 dark:text-slate-200">
                    {docs.local_doctor_letter.medicines_text}
                  </pre>
                </div>) : null}
                {docs.local_doctor_letter.tests_text || docs.local_doctor_letter.warnings_text ? (<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Investigations Ordered</h3>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-200">
                      {docs.local_doctor_letter.tests_text}
                    </pre>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Red-Flag Warning Instructions</h3>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-red-800 dark:text-red-300">
                      {docs.local_doctor_letter.warnings_text}
                    </pre>
                  </div>
                </div>) : null}
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  <span className="font-bold text-slate-900 dark:text-slate-50">Follow-up: </span>
                  <span>{docs.local_doctor_letter.follow_up}</span>
                </div>
              </div>

              <p className="hidden print:block border-t border-slate-200 pt-3 text-xs text-slate-500">
                HUMDUM — Your voice-first companion, all the way home. Communication aid only; your doctor&apos;s instructions are always final.
              </p>
            </Card>

            <Card
              className={cn(
                'print-card p-6 sm:p-8 space-y-5',
                printMode === 'all' && 'print-break-after',
                activeDocTab === 'asha' ? 'block' : printMode === 'all' ? 'hidden print:block' : 'hidden no-print'
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-2">
                  <HumdumLogo size="sm" />
                  <p className="print-accent text-xs font-semibold text-teal-800 dark:text-teal-300">
                    Document 2 of 3 · ASHA Worker Follow-Up
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                    {docs.asha_worker_report.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {docs.asha_worker_report.asha_name} · {docs.asha_worker_report.patient_name} ({docs.asha_worker_report.home_district}) · {docs.asha_worker_report.date}
                  </p>
                </div>
                <div className="flex items-center gap-2 no-print">
                  <AiDraftBadge />
                  <SpeakButton
                    id="asha-report-audio"
                    lang={speechLocale}
                    text={docs.asha_worker_report.checklist.join('. ')}
                    playLabel={t.playAudio}
                    stopLabel={t.stopAudio}
                    variant="secondary"
                    size="compact"
                  />
                </div>
              </div>

              <ul className="space-y-3">
                {docs.asha_worker_report.checklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-lg text-slate-900 dark:text-slate-100 indic-text"
                  >
                    <span className="mt-1.5 h-4 w-4 shrink-0 rounded border border-slate-400 dark:border-slate-500" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="hidden print:block border-t border-slate-200 pt-3 text-xs text-slate-500">
                HUMDUM — Your voice-first companion, all the way home. Communication aid only; your doctor&apos;s instructions are always final.
              </p>
            </Card>

            <Card
              className={cn(
                'print-card p-6 sm:p-8 space-y-5',
                activeDocTab === 'schedule' ? 'block' : printMode === 'all' ? 'hidden print:block' : 'hidden no-print'
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-2">
                  <HumdumLogo size="sm" />
                  <p className="print-accent text-xs font-semibold text-teal-800 dark:text-teal-300">
                    Document 3 of 3 · Patient Take-Home Sheet
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 indic-text">
                    {docs.patient_daily_schedule.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {docs.patient_daily_schedule.patient_name} · {docs.patient_daily_schedule.doctor_name} · {docs.patient_daily_schedule.hospital} · {docs.patient_daily_schedule.date}
                  </p>
                </div>
                <div className="flex items-center gap-2 no-print">
                  <AiDraftBadge />
                  <SpeakButton
                    id="patient-schedule-audio"
                    lang={speechLocale}
                    text={docs.patient_daily_schedule.native_summary}
                    playLabel={t.playAudio}
                    stopLabel={t.stopAudio}
                    variant="secondary"
                    size="compact"
                  />
                </div>
              </div>

              {(() => {
                const buckets = groupMedicinesByTimeOfDay(docs.patient_daily_schedule.medicines || []);
                const slots = [
                  { key: 'morning', label: langCode === 'en' ? 'Morning' : `${t.morning} (Morning)`, list: buckets.morning },
                  { key: 'afternoon', label: langCode === 'en' ? 'Afternoon' : `${t.afternoon} (Afternoon)`, list: buckets.afternoon },
                  { key: 'night', label: langCode === 'en' ? 'Night' : `${t.night} (Night)`, list: buckets.night },
                ];
                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {slots.map((slot) => (
                      <div key={slot.key} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                        <h3 className="print-accent text-lg font-bold text-teal-800 dark:text-teal-300 indic-text border-b border-slate-200 dark:border-slate-800 pb-2">
                          {slot.label}
                        </h3>
                        {slot.list.length === 0 ? (
                          <p className="text-base text-slate-500 dark:text-slate-400">—</p>
                        ) : (
                          <ul className="space-y-2.5">
                            {slot.list.map((med) => (
                              <li key={`${slot.key}-${med.id || med.name}`}>
                                <p className="text-lg font-bold text-slate-900 dark:text-slate-50">
                                  {med.name}{' '}
                                  <span className="print-accent font-mono text-base text-teal-800 dark:text-teal-300">{med.dose}</span>
                                </p>
                                <p className="text-base text-slate-800 dark:text-slate-200 indic-text">
                                  {med.native_instruction || med.instruction}
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-400">{med.duration}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}

              {docs.patient_daily_schedule.warnings?.length > 0 ? (
                <div className="print-alert rounded-xl border border-red-200 bg-red-50 p-4 space-y-1.5 dark:border-red-800 dark:bg-red-950/60">
                  <h3 className="text-sm font-bold text-red-800 dark:text-red-300">Warning Signs — Return Immediately</h3>
                  {docs.patient_daily_schedule.warnings.map((w) => (
                    <p key={w.id || w.text} className="text-lg font-semibold text-red-900 dark:text-red-200 indic-text">
                      {w.native_text || w.text}
                    </p>
                  ))}
                </div>
              ) : null}

              {docs.patient_daily_schedule.follow_up ? (
                <p className="text-base text-slate-800 dark:text-slate-200 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <span className="font-bold">Next Visit: </span>
                  <span className="indic-text">{docs.patient_daily_schedule.follow_up}</span>
                </p>
              ) : null}

              <p className="hidden print:block border-t border-slate-200 pt-3 text-xs text-slate-500">
                HUMDUM — Your voice-first companion, all the way home. Communication aid only; your doctor&apos;s instructions are always final.
              </p>
            </Card>
          </div>
        ) : null}
      </main>
    </div>
  );
}
