import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Printer, RefreshCw } from 'lucide-react';
import { generateDocuments } from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
import {
  getPatientStrings,
  groupMedicinesByTimeOfDay,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card } from '../../components/ui/primitives.jsx';

export default function DocumentsPage() {
  const { id: visitId } = useParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setCurrentStep = useVisitUIStore((s) => s.setCurrentStep);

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

  const langCode = visit?.patient_language || user?.preferred_language || 'bn';
  const speechLocale = resolveSpeechLocale(langCode);
  const t = getPatientStrings(langCode);

  const docs = docsMutation.data?.documents || visit?.documents;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[{ to: '/patient/join', label: 'My Visits' }]}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 lg:py-10 space-y-6">
        {/* Top Action Bar (hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              to={`/patient/visit/${visitId}/plan`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:underline underline-offset-4"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Care Plan</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 indic-text">
              {t.docsTitle}
            </h1>
            {langCode !== 'en' ? (
              <p className="text-sm text-slate-600">
                End-of-Visit Documents — Print or save as A4 PDF for your local doctor, ASHA worker, and home use.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="patient"
              onClick={() => docsMutation.mutate()}
              disabled={docsMutation.isPending}
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${docsMutation.isPending ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Docs</span>
            </Button>
            <Button size="patient" onClick={handlePrint}>
              <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="indic-text">
                {langCode === 'en' ? 'Print / Save PDF' : `${t.printSave} / Print PDF`}
              </span>
            </Button>
          </div>
        </div>

        {isLoading || (docsMutation.isPending && !docs) ? (
          <Card className="p-8 space-y-4">
            <div className="h-6 w-1/3 rounded bg-slate-100" />
            <div className="h-24 w-full rounded bg-slate-100" />
            <div className="h-24 w-full rounded bg-slate-100" />
          </Card>
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : docsMutation.isError ? (
          <ErrorAlert error={docsMutation.error} onRetry={() => docsMutation.mutate()} />
        ) : docs ? (
          <div className="space-y-6">
            {/* Card 1: Local Doctor Letter (English) */}
            <Card className="print-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-teal-800">Document 1 of 3 · English</p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {docs.local_doctor_letter.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {docs.local_doctor_letter.sender} · {docs.local_doctor_letter.date}
                  </p>
                </div>
                <AiDraftBadge className="no-print" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-semibold text-slate-600">To: </span>
                  <span className="font-semibold text-slate-900">{docs.local_doctor_letter.recipient}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Patient: </span>
                  <span className="font-semibold text-slate-900">{docs.local_doctor_letter.patient_line}</span>
                </div>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-slate-800 leading-relaxed">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Clinical Summary</h3>
                  <p className="mt-1 whitespace-pre-line">{docs.local_doctor_letter.summary}</p>
                </div>
                {docs.local_doctor_letter.medicines_text ? (<div>
                  <h3 className="text-sm font-bold text-slate-900">Approved Medications</h3>
                  <pre className="mt-1 whitespace-pre-wrap font-sans text-sm sm:text-base text-slate-800">
                    {docs.local_doctor_letter.medicines_text}
                  </pre>
                </div>) : null}
                {docs.local_doctor_letter.tests_text || docs.local_doctor_letter.warnings_text ? (<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Investigations Ordered</h3>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-slate-800">
                      {docs.local_doctor_letter.tests_text}
                    </pre>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Red-Flag Warning Instructions</h3>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-red-800">
                      {docs.local_doctor_letter.warnings_text}
                    </pre>
                  </div>
                </div>) : null}
                <div className="border-t border-slate-200 pt-3">
                  <span className="font-bold text-slate-900">Follow-up: </span>
                  <span>{docs.local_doctor_letter.follow_up}</span>
                </div>
              </div>
            </Card>

            {/* Card 2: ASHA Worker Report (Native) */}
            <Card className="print-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-teal-800">
                    Document 2 of 3 · ASHA Worker Follow-Up
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 indic-text">
                    {docs.asha_worker_report.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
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
                    className="flex items-start gap-3 text-lg text-slate-900 indic-text"
                  >
                    <span className="mt-1.5 h-4 w-4 shrink-0 rounded border border-slate-400" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>

            {/* Card 3: Patient Daily Schedule (Native) */}
            <Card className="print-card print-page-break p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-semibold text-teal-800">
                    Document 3 of 3 · Patient Take-Home Sheet
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 indic-text">
                    {docs.patient_daily_schedule.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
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
                      <div key={slot.key} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                        <h3 className="text-lg font-bold text-teal-800 indic-text border-b border-slate-200 pb-2">
                          {slot.label}
                        </h3>
                        {slot.list.length === 0 ? (
                          <p className="text-base text-slate-500">—</p>
                        ) : (
                          <ul className="space-y-2.5">
                            {slot.list.map((med) => (
                              <li key={`${slot.key}-${med.id || med.name}`}>
                                <p className="text-lg font-bold text-slate-900">
                                  {med.name}{' '}
                                  <span className="font-mono text-base text-teal-800">{med.dose}</span>
                                </p>
                                <p className="text-base text-slate-800 indic-text">
                                  {med.native_instruction || med.instruction}
                                </p>
                                <p className="text-xs text-slate-600">{med.duration}</p>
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
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-1.5">
                  <h3 className="text-sm font-bold text-red-800">Warning Signs — Return Immediately</h3>
                  {docs.patient_daily_schedule.warnings.map((w) => (
                    <p key={w.id || w.text} className="text-lg font-semibold text-red-900 indic-text">
                      {w.native_text || w.text}
                    </p>
                  ))}
                </div>
              ) : null}

              {docs.patient_daily_schedule.follow_up ? (
                <p className="text-base text-slate-800 border-t border-slate-200 pt-3">
                  <span className="font-bold">Next Visit: </span>
                  <span className="indic-text">{docs.patient_daily_schedule.follow_up}</span>
                </p>
              ) : null}
            </Card>
          </div>
        ) : null}
      </main>
    </div>
  );
}
