import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  approvePlan,
  completeVisit,
  submitPlanDictation,
  updatePlan,
} from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import {
  VISIT_STATUS,
  detectPlanMismatch,
  findUnclearPlanFields,
  getLanguageMeta,
  getVisitStatusMeta,
  resolveSpeechLocale,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

function isUnclearValue(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'unclear' || s.includes('unclear');
}

export default function PlanEditorPage() {
  const { id: visitId } = useParams();
  const queryClient = useQueryClient();

  const { data: visit, isLoading, isError, error, refetch } = useVisitPolling(visitId, {
    poll: true,
  });

  const [dictationText, setDictationText] = useState('');
  const [medicines, setMedicines] = useState([]);
  const [tests, setTests] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [followUp, setFollowUp] = useState('');
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const [dictationError, setDictationError] = useState('');

  // Sync server plan into editable table when first loaded or newly generated
  useEffect(() => {
    if (visit?.plan && !hasLocalEdits) {
      setDictationText(visit.plan.dictation_text || '');
      setMedicines(visit.plan.medicines || []);
      setTests(visit.plan.tests || []);
      setWarnings(visit.plan.warnings || []);
      setFollowUp(visit.plan.follow_up || '');
    }
  }, [visit?.plan, hasLocalEdits]);

  const dictationMutation = useMutation({
    mutationFn: (payload) => submitPlanDictation(visitId, payload),
    onSuccess: (data) => {
      const updatedVisit = data?.visit || data;
      queryClient.setQueryData(['visit', visitId], { visit: updatedVisit });
      setMedicines(updatedVisit.plan?.medicines || []);
      setTests(updatedVisit.plan?.tests || []);
      setWarnings(updatedVisit.plan?.warnings || []);
      setFollowUp(updatedVisit.plan?.follow_up || '');
      setHasLocalEdits(false);
      approveMutation.reset();
    },
  });

  const patchPlanMutation = useMutation({
    mutationFn: (payload) => updatePlan(visitId, payload),
    onSuccess: (data) => {
      const updatedVisit = data?.visit || data;
      queryClient.setQueryData(['visit', visitId], { visit: updatedVisit });
      setMedicines(updatedVisit.plan?.medicines || []);
      setTests(updatedVisit.plan?.tests || []);
      setWarnings(updatedVisit.plan?.warnings || []);
      setFollowUp(updatedVisit.plan?.follow_up || '');
      setHasLocalEdits(false);
      approveMutation.reset();
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => approvePlan(visitId),
    onSuccess: (data) => {
      const updatedVisit = data?.visit || data;
      queryClient.setQueryData(['visit', visitId], { visit: updatedVisit });
      queryClient.invalidateQueries({ queryKey: ['doctor-queue'] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => completeVisit(visitId),
    onSuccess: (data) => {
      const updatedVisit = data?.visit || data;
      queryClient.setQueryData(['visit', visitId], { visit: updatedVisit });
      queryClient.invalidateQueries({ queryKey: ['doctor-queue'] });
    },
  });

  const langMeta = getLanguageMeta(visit?.patient_language);
  const speechLocale = resolveSpeechLocale(visit?.patient_language);
  const statusMeta = getVisitStatusMeta(visit?.status);

  const liveDraftPlan = useMemo(
    () => ({
      ...(visit?.plan || {}),
      medicines,
      tests,
      warnings,
      follow_up: followUp,
    }),
    [visit?.plan, medicines, tests, warnings, followUp]
  );

  const unclearIssues = useMemo(() => findUnclearPlanFields(liveDraftPlan), [liveDraftPlan]);
  const mismatchCheck = useMemo(() => detectPlanMismatch(liveDraftPlan), [liveDraftPlan]);

  const approvalBlockedByMismatch =
    mismatchCheck.hasMismatch || approveMutation.error?.code === 'PLAN_MISMATCH';

  const handleGenerateFromDictation = (e) => {
    e.preventDefault();
    setDictationError('');
    dictationMutation.reset();

    if (!dictationText.trim()) {
      setDictationError('Enter or dictate the English treatment plan first.');
      return;
    }
    dictationMutation.mutate({ dictation_text: dictationText.trim() });
  };

  const handleSaveAndRegenerate = () => {
    patchPlanMutation.mutate({
      medicines,
      tests,
      warnings,
      follow_up: followUp,
      regenerate_translation: true,
    });
  };

  const updateMedicineField = (idx, field, value) => {
    setHasLocalEdits(true);
    setMedicines((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  };

  const addMedicineRow = () => {
    setHasLocalEdits(true);
    setMedicines((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: '',
        dose: 'unclear',
        timing: 'Morning',
        duration: '5 days',
        instruction: 'After food',
      },
    ]);
  };

  const removeMedicineRow = (idx) => {
    setHasLocalEdits(true);
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateTestField = (idx, field, value) => {
    setHasLocalEdits(true);
    setTests((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)));
  };

  const addTestRow = () => {
    setHasLocalEdits(true);
    setTests((prev) => [...prev, { id: `t-${Date.now()}`, name: '', when: 'Within 3 days' }]);
  };

  const removeTestRow = (idx) => {
    setHasLocalEdits(true);
    setTests((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateWarningField = (idx, value) => {
    setHasLocalEdits(true);
    setWarnings((prev) => prev.map((w, i) => (i === idx ? { ...w, text: value } : w)));
  };

  const addWarningRow = () => {
    setHasLocalEdits(true);
    setWarnings((prev) => [...prev, { id: `w-${Date.now()}`, text: '' }]);
  };

  const removeWarningRow = (idx) => {
    setHasLocalEdits(true);
    setWarnings((prev) => prev.filter((_, i) => i !== idx));
  };

  const isPlanApproved = Boolean(visit?.plan?.approved_at);
  const isCompleted = visit?.status === VISIT_STATUS.COMPLETED;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
          { to: `/doctor/visit/${visitId}/summary`, label: 'Pre-Visit Summary' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-4 text-sm font-semibold">
              <Link
                to="/doctor/queue"
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Queue</span>
              </Link>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <Link
                to={`/doctor/visit/${visitId}/summary`}
                className="text-teal-800 hover:underline underline-offset-4"
              >
                Pre-Visit Summary
              </Link>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Plan Editor &amp; Approval</h1>
          </div>

          {visit ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                Token #{String(visit.token_number).padStart(2, '0')}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-semibold text-slate-800">{visit.patient_name}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-semibold text-teal-800">{statusMeta.label}</span>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <Card className="p-8 space-y-4">
            <div className="h-6 w-1/3 rounded bg-slate-100" />
            <div className="h-32 w-full rounded bg-slate-100" />
          </Card>
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : visit ? (
          <div className="space-y-6">
            {/* Step 1: English Plan Dictation */}
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    1. Dictate or Enter Treatment Plan (English)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Include medicine names, doses, timing (Morning / Afternoon / Night), tests, and warning signs.
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600">
                  Target patient language: <strong className="text-slate-900">{langMeta.englishName}</strong>
                </span>
              </div>

              {dictationError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                >
                  {dictationError}
                </div>
              ) : null}

              {dictationMutation.isError ? (
                <ErrorAlert
                  error={dictationMutation.error}
                  onRetry={() => dictationMutation.mutate({ dictation_text: dictationText.trim() })}
                />
              ) : null}

              <form onSubmit={handleGenerateFromDictation} className="space-y-3">
                <VoiceTextarea
                  id="doctor-plan-dictation"
                  label="Clinical Plan Dictation"
                  value={dictationText}
                  onChange={(e) => setDictationText(e.target.value)}
                  placeholder="Example: Paracetamol 500mg morning and night after food for 3 days. Azithromycin 500mg morning after food for 5 days. Complete Blood Count within 2 days. Return immediately if high fever or breathing difficulty."
                  rows={4}
                  large={false}
                />

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={dictationMutation.isPending}>
                    <span>
                      {dictationMutation.isPending ? 'Structuring Draft...' : 'Generate Structured Plan Draft'}
                    </span>
                  </Button>
                </div>
              </form>
            </Card>

            {/* Step 2: Structured Editable Table (Medicines, Tests, Warnings) */}
            {visit.plan ? (
              <>
                <Card className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        2. Structured Plan Table (Verify &amp; Edit)
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Fields marked <span className="font-semibold text-amber-800">unclear</span> are highlighted in amber for clarification before approval.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {unclearIssues.length > 0 ? (
                        <span
                          data-testid="unclear-count-badge"
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {unclearIssues.length} unclear {unclearIssues.length === 1 ? 'field' : 'fields'}
                          </span>
                        </span>
                      ) : null}
                      <AiDraftBadge />
                    </div>
                  </div>

                  {/* Medicines Editable Table */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Medicines</h3>
                      <button
                        type="button"
                        onClick={addMedicineRow}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Medicine</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                            <th className="py-2.5 px-2">Medicine</th>
                            <th className="py-2.5 px-2">Dose</th>
                            <th className="py-2.5 px-2">Timing</th>
                            <th className="py-2.5 px-2">Duration</th>
                            <th className="py-2.5 px-2">Instruction</th>
                            <th className="py-2.5 px-2 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {medicines.map((med, idx) => (
                            <tr key={med.id || idx}>
                              {['name', 'dose', 'timing', 'duration', 'instruction'].map((field) => {
                                const unclear = isUnclearValue(med[field]);
                                return (
                                  <td key={field} className="py-2 px-1.5">
                                    <input
                                      type="text"
                                      aria-label={`Medicine ${idx + 1} ${field}`}
                                      value={med[field] || ''}
                                      onChange={(e) => updateMedicineField(idx, field, e.target.value)}
                                      className={cn(
                                        'h-10 w-full min-w-28 rounded-lg border px-2.5 text-sm focus:outline-none focus:ring-2',
                                        field === 'dose' && 'font-mono',
                                        unclear
                                          ? 'border-amber-400 bg-amber-100 text-amber-900 font-semibold focus:border-amber-600 focus:ring-amber-500/30'
                                          : 'border-slate-300 bg-white text-slate-900 focus:border-teal-700 focus:ring-teal-700/20'
                                      )}
                                    />
                                  </td>
                                );
                              })}
                              <td className="py-2 px-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeMedicineRow(idx)}
                                  aria-label={`Remove medicine ${med.name || idx + 1}`}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Tests & Warnings Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 border-t border-slate-200 pt-5">
                    {/* Tests */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">Tests Ordered</h3>
                        <button
                          type="button"
                          onClick={addTestRow}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Test</span>
                        </button>
                      </div>
                      <div className="space-y-2">
                        {tests.map((testItem, idx) => (
                          <div key={testItem.id || idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Test ${idx + 1} name`}
                              value={testItem.name || ''}
                              onChange={(e) => updateTestField(idx, 'name', e.target.value)}
                              placeholder="Test name"
                              className={cn(
                                'h-10 flex-1 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(testItem.name)
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 font-semibold'
                                  : 'border-slate-300 bg-white text-slate-900'
                              )}
                            />
                            <input
                              type="text"
                              aria-label={`Test ${idx + 1} timing`}
                              value={testItem.when || ''}
                              onChange={(e) => updateTestField(idx, 'when', e.target.value)}
                              placeholder="When"
                              className={cn(
                                'h-10 w-40 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(testItem.when)
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 font-semibold'
                                  : 'border-slate-300 bg-white text-slate-900'
                              )}
                            />
                            <button
                              type="button"
                              onClick={() => removeTestRow(idx)}
                              aria-label={`Remove test ${idx + 1}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Warning Signs */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">Warning Signs</h3>
                        <button
                          type="button"
                          onClick={addWarningRow}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Warning</span>
                        </button>
                      </div>
                      <div className="space-y-2">
                        {warnings.map((w, idx) => (
                          <div key={w.id || idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Warning sign ${idx + 1}`}
                              value={w.text || ''}
                              onChange={(e) => updateWarningField(idx, e.target.value)}
                              placeholder="When should the patient return immediately?"
                              className={cn(
                                'h-10 flex-1 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(w.text)
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 font-semibold'
                                  : 'border-slate-300 bg-white text-slate-900'
                              )}
                            />
                            <button
                              type="button"
                              onClick={() => removeWarningRow(idx)}
                              aria-label={`Remove warning ${idx + 1}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Follow-up & Regenerate Translation Action */}
                  <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="flex-1">
                      <label htmlFor="follow-up-input" className="block text-xs font-semibold text-slate-700 mb-1">
                        Follow-up Instruction
                      </label>
                      <input
                        id="follow-up-input"
                        type="text"
                        value={followUp}
                        onChange={(e) => {
                          setHasLocalEdits(true);
                          setFollowUp(e.target.value);
                        }}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleSaveAndRegenerate}
                      disabled={patchPlanMutation.isPending}
                    >
                      <RefreshCw
                        className={`h-4 w-4 shrink-0 ${patchPlanMutation.isPending ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>
                        {patchPlanMutation.isPending ? 'Regenerating...' : 'Save & Regenerate Translation'}
                      </span>
                    </Button>
                  </div>

                  {patchPlanMutation.isError ? (
                    <ErrorAlert error={patchPlanMutation.error} onRetry={handleSaveAndRegenerate} />
                  ) : null}
                </Card>

                {/* Step 3: Side-by-Side Native Plan & English Back-Translation */}
                <Card className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        3. Verify Side-by-Side Translation &amp; Approve
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Compare the patient-language instructions against the English back-translation before releasing to the patient.
                      </p>
                    </div>
                    <AiDraftBadge />
                  </div>

                  {/* Blocking Alert on 422 PLAN_MISMATCH */}
                  {approvalBlockedByMismatch ? (
                    <div
                      role="alert"
                      data-testid="plan-mismatch-blocker"
                      className="rounded-xl border border-red-300 bg-red-100 p-4 text-red-900 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                        <div className="space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold">
                              Plan Approval Blocked — Dose or Timing Mismatch Detected
                            </h3>
                            <span className="font-mono text-xs font-semibold text-red-800">
                              422 PLAN_MISMATCH
                            </span>
                          </div>
                          <ul className="list-disc pl-5 text-sm space-y-1">
                            {mismatchCheck.reasons.map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                          <p className="text-xs font-medium text-red-800 pt-1">
                            Click &ldquo;Save &amp; Regenerate Translation&rdquo; above to sync the native translation with your verified table before approving.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {approveMutation.isError && approveMutation.error?.code !== 'PLAN_MISMATCH' ? (
                    <ErrorAlert error={approveMutation.error} onRetry={() => approveMutation.mutate()} />
                  ) : null}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Native Plan */}
                    <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-teal-900">
                          Native Plan ({langMeta.englishName})
                        </h3>
                        <SpeakButton
                          id="doctor-preview-native-plan"
                          lang={speechLocale}
                          text={visit.plan.native_plan_text}
                          playLabel="Preview Audio"
                          stopLabel="Stop"
                          variant="secondary"
                          size="compact"
                        />
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-lg text-slate-900 indic-text">
                        {visit.plan.native_plan_text}
                      </pre>
                    </div>

                    {/* English Back-Translation */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        English Back-Translation (Verification)
                      </h3>
                      <pre className="whitespace-pre-wrap font-sans text-sm sm:text-base text-slate-800 leading-relaxed">
                        {visit.plan.english_back_translation}
                      </pre>
                    </div>
                  </div>

                  {/* Approve Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                    <div className="text-sm">
                      {isPlanApproved ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-green-700">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Plan approved and sent to patient</span>
                        </span>
                      ) : hasLocalEdits ? (
                        <span className="font-medium text-amber-800">
                          You have unsaved table edits — regenerate translation before approving.
                        </span>
                      ) : unclearIssues.length > 0 ? (
                        <span className="font-medium text-amber-800">
                          Clarify {unclearIssues.length} amber unclear field(s) before approving.
                        </span>
                      ) : (
                        <span className="text-slate-600">
                          Once approved, the plan becomes visible on the patient&apos;s screen.
                        </span>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="md"
                      onClick={() => approveMutation.mutate()}
                      disabled={
                        approveMutation.isPending ||
                        approvalBlockedByMismatch ||
                        hasLocalEdits ||
                        unclearIssues.length > 0 ||
                        isCompleted
                      }
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {approveMutation.isPending
                          ? 'Approving...'
                          : isPlanApproved
                            ? 'Plan Approved'
                            : 'Approve Plan'}
                      </span>
                    </Button>
                  </div>
                </Card>

                {/* Step 4: Quick-Check Result & Visit Completion */}
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        4. Patient Comprehension &amp; Visit Completion
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Live patient audio playback, Quick-Check recall result, and final visit sign-off.
                      </p>
                    </div>

                    {visit.quick_check ? (
                      <span
                        data-testid="doctor-quickcheck-badge"
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-bold',
                          visit.quick_check.passed
                            ? 'border-green-200 bg-green-100 text-green-700'
                            : 'border-amber-200 bg-amber-100 text-amber-800'
                        )}
                      >
                        {visit.quick_check.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          Quick-Check: {visit.quick_check.correct_count}/{visit.quick_check.total} correct
                          {visit.quick_check.wrong_count > 0
                            ? ` · ${visit.quick_check.wrong_count} wrong`
                            : ''}
                          {visit.quick_check.missing_count > 0
                            ? ` · ${visit.quick_check.missing_count} missing`
                            : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Waiting for patient Quick-Check
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-200 py-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Plan Audio Plays</p>
                      <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {visit.play_count || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Patient Acceptance</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {visit.status === VISIT_STATUS.PLAN_ACCEPTED || isCompleted
                          ? 'Accepted ("Yes, I understood")'
                          : isPlanApproved
                            ? 'Reviewing plan'
                            : 'Not released yet'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Visit Status</p>
                      <p className="mt-0.5 font-semibold text-teal-800">{statusMeta.label}</p>
                    </div>
                  </div>

                  {completeMutation.isError ? (
                    <ErrorAlert error={completeMutation.error} onRetry={() => completeMutation.mutate()} />
                  ) : null}

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-green-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Visit Marked Complete</span>
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant={visit.status === VISIT_STATUS.PLAN_ACCEPTED ? 'primary' : 'secondary'}
                        onClick={() => completeMutation.mutate()}
                        disabled={!isPlanApproved || completeMutation.isPending}
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {completeMutation.isPending ? 'Completing...' : 'Mark Visit Complete'}
                        </span>
                      </Button>
                    )}
                  </div>
                </Card>
              </>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}
