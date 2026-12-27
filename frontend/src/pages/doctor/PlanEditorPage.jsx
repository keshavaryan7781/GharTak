import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LoaderCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  approvePlan,
  completeVisit,
  submitPlanDictation,
  updatePlan,
} from '../../api/endpoints.js';
import { useVisitPolling } from '../../hooks/useVisitPolling.js';
import { useVisitUIStore } from '../../store/useVisitUIStore.js';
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
import { SkeletonCard } from '../../components/SkeletonCard.jsx';
import { AiDraftBadge } from '../../components/AiDraftBadge.jsx';
import { VoiceTextarea } from '../../components/VoiceTextarea.jsx';
import { SpeakButton } from '../../components/SpeakButton.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  AlertTriangleShakeIcon,
  ArrowLeftGlideIcon,
  CheckDrawIcon,
  LanguagesSwapIcon,
  LockGateIcon,
  PillCapsuleIcon,
  RefreshSpinIcon,
} from '../../components/icons/index.js';
import { Button, Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';
import { haptic } from '../../utils/haptics.js';

function isUnclearValue(val) {
  const s = String(val || '').trim().toLowerCase();
  return !s || s === 'unclear' || s.includes('unclear');
}

function lineMatchesMedicine(lineText, med) {
  if (!med || !lineText) return false;
  const trimmed = lineText.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  const medName = String(med.name || '').trim().toLowerCase();
  if (medName.length >= 3 && lower.includes(medName)) return true;
  const firstWord = medName.split(/\s+/)[0] || '';
  if (firstWord.length >= 4 && lower.includes(firstWord)) return true;
  return Boolean(med.native_instruction) && trimmed === med.native_instruction.trim();
}

export default function PlanEditorPage() {
  const { id: visitId } = useParams();
  const queryClient = useQueryClient();
  const isSpeaking = useVisitUIStore((s) => s.isSpeaking);
  const speakingId = useVisitUIStore((s) => s.speakingId);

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
  const [hoveredItemId, setHoveredItemId] = useState(null);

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
      haptic(35);
      const updatedVisit = data?.visit || data;
      queryClient.setQueryData(['visit', visitId], { visit: updatedVisit });
      queryClient.invalidateQueries({ queryKey: ['doctor-queue'] });
    },
    onError: () => {
      haptic([20, 40, 20]);
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => completeVisit(visitId),
    onSuccess: (data) => {
      haptic(35);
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

  const submitDictation = useCallback(() => {
    setDictationError('');
    dictationMutation.reset();

    if (!dictationText.trim()) {
      haptic([20, 40, 20]);
      setDictationError('Enter or dictate the English treatment plan first.');
      return;
    }
    haptic(15);
    dictationMutation.mutate({ dictation_text: dictationText.trim() });
  }, [dictationMutation, dictationText]);

  const handleGenerateFromDictation = (e) => {
    e.preventDefault();
    submitDictation();
  };

  const handleJumpToFirstUnclear = () => {
    haptic(15);
    const el = document.querySelector('[data-unclear="true"]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const box = document.getElementById('doctor-plan-dictation');
        if (box) {
          e.preventDefault();
          box.scrollIntoView({ behavior: 'smooth', block: 'center' });
          box.focus({ preventScroll: true });
        }
        return;
      }

      // Only from the dictation box: a new draft replaces the table, so from a table cell it would undo the doctor's edit.
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && target?.id === 'doctor-plan-dictation') {
        if (dictationText.trim() && !dictationMutation.isPending) {
          e.preventDefault();
          submitDictation();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dictationText, dictationMutation.isPending, submitDictation]);

  const hoveredMedInfo = useMemo(() => {
    if (!hoveredItemId) return null;
    const idx = medicines.findIndex((m, i) => (m.id || `med-${i}`) === hoveredItemId);
    return idx >= 0 ? { med: medicines[idx] } : null;
  }, [hoveredItemId, medicines]);

  const nativeLines = useMemo(
    () => String(visit?.plan?.native_plan_text || '').split('\n'),
    [visit?.plan?.native_plan_text]
  );

  const englishLines = useMemo(
    () => String(visit?.plan?.english_back_translation || '').split('\n'),
    [visit?.plan?.english_back_translation]
  );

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
          { to: `/doctor/visit/${visitId}/summary`, label: 'Pre-Visit Summary' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-4 text-sm font-semibold">
              <Link
                to="/doctor/queue"
                className="group inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-800 dark:text-slate-400 dark:hover:text-teal-300"
              >
                <ArrowLeftGlideIcon className="h-4 w-4" />
                <span>Queue</span>
              </Link>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
              <Link
                to={`/doctor/visit/${visitId}/summary`}
                className="text-teal-800 dark:text-teal-300 hover:underline underline-offset-4"
              >
                Pre-Visit Summary
              </Link>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">Plan Editor &amp; Approval</h1>
          </div>

          {visit ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                Token #{String(visit.token_number).padStart(2, '0')}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{visit.patient_name}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-semibold text-teal-800 dark:text-teal-300">{statusMeta.label}</span>
            </div>
          ) : null}
        </div>

        {visit?.plan && approvalBlockedByMismatch ? (
          <div
            role="alert"
            data-testid="plan-mismatch-blocker"
            className="sticky top-2 z-30 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-md space-y-2 motion-safe:animate-shake dark:border-red-700 dark:bg-red-950 dark:text-red-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangleShakeIcon className="mt-0.5 h-5 w-5 shrink-0 text-red-700 dark:text-red-300" isActive />
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold">
                    Plan Approval Blocked — Dose or Timing Mismatch Detected
                  </h3>
                  <span className="font-mono text-xs font-semibold text-red-800 dark:text-red-300">
                    422 PLAN_MISMATCH
                  </span>
                </div>
                <ul className="list-disc pl-5 text-sm space-y-1">
                  {mismatchCheck.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
                <p className="text-xs font-medium text-red-800 dark:text-red-300 pt-1">
                  Click &ldquo;Save &amp; Regenerate Translation&rdquo; below to sync the native translation with your verified table before approving.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {isLoading ? (
          <SkeletonCard lines={4} />
        ) : isError ? (
          <ErrorAlert error={error} onRetry={refetch} />
        ) : visit ? (
          <div className="space-y-6">

            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                    1. Dictate or Enter Treatment Plan (English)
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Include medicine names, doses, timing (Morning / Afternoon / Night), tests, and warning signs.
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Target patient language: <strong className="text-slate-900 dark:text-slate-100">{langMeta.englishName}</strong>
                </span>
              </div>

              {dictationError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 motion-safe:animate-shake dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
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
                  sampleWords={(s) => s.dictation}
                  label="Clinical Plan Dictation"
                  value={dictationText}
                  onChange={(e) => setDictationText(e.target.value)}
                  placeholder="Example: Paracetamol 500mg morning and night after food for 3 days. Azithromycin 500mg morning after food for 5 days. Complete Blood Count within 2 days. Return immediately if high fever or breathing difficulty."
                  rows={4}
                  large={false}
                />

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={dictationMutation.isPending}>
                    {dictationMutation.isPending ? (
                      <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>
                      {dictationMutation.isPending ? 'Structuring Draft...' : 'Generate Structured Plan Draft'}
                    </span>
                  </Button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Press <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800">/</kbd> to dictate ·{' '}
                    <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800">Ctrl+Enter</kbd> to draft
                  </span>
                </div>
              </form>
            </Card>

            {visit.plan ? (
              <>
                <Card className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                        2. Structured Plan Table (Verify &amp; Edit)
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Fields marked <span className="font-semibold text-amber-800 dark:text-amber-300">unclear</span> are highlighted in amber for clarification before approval.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {unclearIssues.length > 0 ? (
                        <button
                          type="button"
                          onClick={handleJumpToFirstUnclear}
                          data-testid="unclear-count-badge"
                          className="group sticky top-2 z-10 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 active:scale-[0.98] transition-all dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 cursor-pointer"
                        >
                          <AlertTriangleShakeIcon className="h-3.5 w-3.5" isActive />
                          <span>
                            {unclearIssues.length} unclear {unclearIssues.length === 1 ? 'field' : 'fields'} — Jump
                          </span>
                        </button>
                      ) : null}
                      <AiDraftBadge />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="group flex items-center justify-between">
                      <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-50">
                        <PillCapsuleIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                        <span>Medicines</span>
                      </h3>
                      <button
                        type="button"
                        onClick={addMedicineRow}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Medicine</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                            <th className="py-2.5 px-2">Medicine</th>
                            <th className="py-2.5 px-2">Dose</th>
                            <th className="py-2.5 px-2">Timing</th>
                            <th className="py-2.5 px-2">Duration</th>
                            <th className="py-2.5 px-2">Instruction</th>
                            <th className="py-2.5 px-2 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {medicines.map((med, idx) => {
                            const rowId = med.id || `med-${idx}`;
                            const isRowHovered = hoveredItemId === rowId;
                            return (
                              <tr
                                key={rowId}
                                onMouseEnter={() => setHoveredItemId(rowId)}
                                onMouseLeave={() => setHoveredItemId(null)}
                                className={cn(
                                  'transition-colors duration-150',
                                  isRowHovered && 'bg-teal-50 dark:bg-teal-950/50 ring-1 ring-inset ring-teal-500/20'
                                )}
                              >
                                {['name', 'dose', 'timing', 'duration', 'instruction'].map((field) => {
                                  const unclear = isUnclearValue(med[field]);
                                  return (
                                    <td key={field} className="py-2 px-1.5">
                                      <input
                                        type="text"
                                        data-unclear={unclear ? 'true' : undefined}
                                        aria-label={`Medicine ${idx + 1} ${field}`}
                                        value={med[field] || ''}
                                        onChange={(e) => updateMedicineField(idx, field, e.target.value)}
                                        className={cn(
                                          'h-10 w-full min-w-28 rounded-lg border px-2.5 text-sm focus:outline-none focus:ring-2',
                                          field === 'dose' && 'font-mono',
                                          unclear
                                            ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold focus:border-amber-600 focus:ring-amber-500/30 dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                                            : 'border-slate-300 bg-white text-slate-900 focus:border-teal-400 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50 dark:focus:border-teal-500'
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
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 border-t border-slate-200 dark:border-slate-800 pt-5">

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Tests Ordered</h3>
                        <button
                          type="button"
                          onClick={addTestRow}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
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
                              data-unclear={isUnclearValue(testItem.name) ? 'true' : undefined}
                              aria-label={`Test ${idx + 1} name`}
                              value={testItem.name || ''}
                              onChange={(e) => updateTestField(idx, 'name', e.target.value)}
                              placeholder="Test name"
                              className={cn(
                                'h-10 flex-1 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(testItem.name)
                                  ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                                  : 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50'
                              )}
                            />
                            <input
                              type="text"
                              data-unclear={isUnclearValue(testItem.when) ? 'true' : undefined}
                              aria-label={`Test ${idx + 1} timing`}
                              value={testItem.when || ''}
                              onChange={(e) => updateTestField(idx, 'when', e.target.value)}
                              placeholder="When"
                              className={cn(
                                'h-10 w-40 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(testItem.when)
                                  ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                                  : 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50'
                              )}
                            />
                            <button
                              type="button"
                              onClick={() => removeTestRow(idx)}
                              aria-label={`Remove test ${idx + 1}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Warning Signs</h3>
                        <button
                          type="button"
                          onClick={addWarningRow}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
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
                              data-unclear={isUnclearValue(w.text) ? 'true' : undefined}
                              aria-label={`Warning sign ${idx + 1}`}
                              value={w.text || ''}
                              onChange={(e) => updateWarningField(idx, e.target.value)}
                              placeholder="When should the patient return immediately?"
                              className={cn(
                                'h-10 flex-1 rounded-lg border px-2.5 text-sm',
                                isUnclearValue(w.text)
                                  ? 'border-amber-400 bg-amber-50 text-amber-900 font-semibold dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200'
                                  : 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50'
                              )}
                            />
                            <button
                              type="button"
                              onClick={() => removeWarningRow(idx)}
                              aria-label={`Remove warning ${idx + 1}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="flex-1">
                      <label htmlFor="follow-up-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      className="group"
                      onClick={handleSaveAndRegenerate}
                      disabled={patchPlanMutation.isPending}
                    >
                      <RefreshSpinIcon className="h-4 w-4 shrink-0" isLoading={patchPlanMutation.isPending} />
                      <span>
                        {patchPlanMutation.isPending ? 'Regenerating...' : 'Save & Regenerate Translation'}
                      </span>
                    </Button>
                  </div>

                  {patchPlanMutation.isError ? (
                    <ErrorAlert error={patchPlanMutation.error} onRetry={handleSaveAndRegenerate} />
                  ) : null}
                </Card>

                <Card className="p-5 sm:p-6 space-y-5">
                  <div className="group flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-50">
                        <LanguagesSwapIcon className="h-4.5 w-4.5 text-teal-700 dark:text-teal-400" />
                        <span>3. Verify Side-by-Side Translation &amp; Approve</span>
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Compare the patient-language instructions against the English back-translation before releasing to the patient.
                      </p>
                    </div>
                    <AiDraftBadge />
                  </div>

                  {approveMutation.isError && approveMutation.error?.code !== 'PLAN_MISMATCH' ? (
                    <ErrorAlert error={approveMutation.error} onRetry={() => approveMutation.mutate()} />
                  ) : null}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

                    <div
                      className={cn(
                        'rounded-xl border p-4 space-y-3 transition-all duration-200 ease-out motion-reduce:transition-none',
                        isSpeaking && speakingId === 'doctor-preview-native-plan'
                          ? 'border-teal-400 bg-teal-50 ring-2 ring-teal-500/25 dark:border-teal-400 dark:bg-teal-950/70 dark:ring-teal-400/30'
                          : 'border-teal-200 bg-teal-50/60 dark:border-teal-800 dark:bg-teal-950/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-teal-900 dark:text-teal-200">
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
                      <div className="space-y-1 font-sans text-lg text-slate-900 dark:text-slate-50 indic-text">
                        {nativeLines.map((line, lineIdx) => {
                          const matchedMedIdx = medicines.findIndex((m) => lineMatchesMedicine(line, m));
                          const lineMedId = matchedMedIdx >= 0 ? medicines[matchedMedIdx].id || `med-${matchedMedIdx}` : null;
                          const isMatched =
                            hoveredMedInfo &&
                            lineMatchesMedicine(line, hoveredMedInfo.med);
                          return line.trim() ? (
                            <div
                              key={lineIdx}
                              onMouseEnter={() => {
                                if (lineMedId) setHoveredItemId(lineMedId);
                              }}
                              onMouseLeave={() => {
                                if (lineMedId) setHoveredItemId(null);
                              }}
                              className={cn(
                                'rounded-md border border-transparent px-2 py-0.5 whitespace-pre-wrap transition-colors duration-150',
                                isMatched &&
                                  'bg-teal-100/90 border-teal-400 ring-1 ring-teal-500/20 dark:bg-teal-900/60 dark:border-teal-500'
                              )}
                            >
                              {line}
                            </div>
                          ) : (
                            <div key={lineIdx} className="h-2" />
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-700 dark:bg-slate-950/60">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        English Back-Translation (Verification)
                      </h3>
                      <div className="space-y-1 font-sans text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                        {englishLines.map((line, lineIdx) => {
                          const matchedMedIdx = medicines.findIndex((m) => lineMatchesMedicine(line, m));
                          const lineMedId = matchedMedIdx >= 0 ? medicines[matchedMedIdx].id || `med-${matchedMedIdx}` : null;
                          const isMatched =
                            hoveredMedInfo &&
                            lineMatchesMedicine(line, hoveredMedInfo.med);
                          return line.trim() ? (
                            <div
                              key={lineIdx}
                              onMouseEnter={() => {
                                if (lineMedId) setHoveredItemId(lineMedId);
                              }}
                              onMouseLeave={() => {
                                if (lineMedId) setHoveredItemId(null);
                              }}
                              className={cn(
                                'rounded-md border border-transparent px-2 py-0.5 whitespace-pre-wrap transition-colors duration-150',
                                isMatched &&
                                  'bg-teal-50 border-teal-400 ring-1 ring-teal-500/20 dark:bg-teal-950/50 dark:border-teal-500'
                              )}
                            >
                              {line}
                            </div>
                          ) : (
                            <div key={lineIdx} className="h-2" />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div
                    data-testid="sticky-approval-footer"
                    className={cn(
                      'sticky bottom-0 z-20 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 rounded-b-2xl backdrop-blur-sm border-t p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 transition-colors duration-150',
                      approvalBlockedByMismatch
                        ? 'motion-safe:animate-shake bg-red-50/95 border-t-red-300 dark:bg-red-950/90 dark:border-t-red-800'
                        : 'bg-white/95 border-t-slate-200 dark:bg-slate-900/95 dark:border-t-slate-800'
                    )}
                  >
                    <div className="text-sm">
                      {approvalBlockedByMismatch ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-red-800 dark:text-red-300">
                          <AlertTriangleShakeIcon className="h-4 w-4 shrink-0" isActive />
                          <span>Dose or timing mismatch detected — regenerate before approving.</span>
                        </span>
                      ) : isPlanApproved ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckDrawIcon className="h-4 w-4" isActive />
                          <span>Plan approved and sent to patient</span>
                        </span>
                      ) : hasLocalEdits ? (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          You have unsaved table edits — regenerate translation before approving.
                        </span>
                      ) : unclearIssues.length > 0 ? (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          Clarify {unclearIssues.length} amber unclear field(s) before approving.
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400">
                          Once approved, the plan becomes visible on the patient&apos;s screen.
                        </span>
                      )}
                    </div>

                    {approvalBlockedByMismatch ? (
                      <Button
                        type="button"
                        size="md"
                        variant="danger"
                        className="group"
                        onClick={handleSaveAndRegenerate}
                        disabled={patchPlanMutation.isPending}
                      >
                        <RefreshSpinIcon className="h-4 w-4 shrink-0" isLoading={patchPlanMutation.isPending} />
                        <span>
                          {patchPlanMutation.isPending
                            ? 'Regenerating Plan...'
                            : 'Mismatch Detected — Regenerate Plan'}
                        </span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="md"
                        className="group"
                        onClick={() => approveMutation.mutate()}
                        disabled={
                          approveMutation.isPending ||
                          hasLocalEdits ||
                          unclearIssues.length > 0 ||
                          isCompleted
                        }
                      >
                        {approveMutation.isPending ? (
                          <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                        ) : (
                          <LockGateIcon
                            className="h-4 w-4 shrink-0"
                            isUnlocked={
                              !approvalBlockedByMismatch &&
                              unclearIssues.length === 0 &&
                              !hasLocalEdits &&
                              !isCompleted
                            }
                          />
                        )}
                        <span>
                          {approveMutation.isPending
                            ? 'Approving...'
                            : isPlanApproved
                              ? 'Plan Approved'
                              : 'Approve Plan'}
                        </span>
                      </Button>
                    )}
                  </div>
                </Card>

                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                        4. Patient Comprehension &amp; Visit Completion
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Live patient audio playback, Quick-Check recall result, and final visit sign-off.
                      </p>
                    </div>

                    {visit.quick_check ? (
                      <span
                        data-testid="doctor-quickcheck-badge"
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-bold',
                          visit.quick_check.passed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        )}
                      >
                        {visit.quick_check.passed ? (
                          <CheckDrawIcon className="h-3.5 w-3.5" isActive />
                        ) : (
                          <AlertTriangleShakeIcon className="h-3.5 w-3.5" />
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
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Waiting for patient Quick-Check
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Plan Audio Plays</p>
                      <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                        {visit.play_count || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Patient Acceptance</p>
                      <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-50">
                        {visit.status === VISIT_STATUS.PLAN_ACCEPTED || isCompleted
                          ? 'Accepted ("Yes, I understood")'
                          : isPlanApproved
                            ? 'Reviewing plan'
                            : 'Not released yet'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Visit Status</p>
                      <p className="mt-0.5 font-semibold text-teal-800 dark:text-teal-300">{statusMeta.label}</p>
                    </div>
                  </div>

                  {completeMutation.isError ? (
                    <ErrorAlert error={completeMutation.error} onRetry={() => completeMutation.mutate()} />
                  ) : null}

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckDrawIcon className="h-4 w-4" isActive />
                        <span>Visit Marked Complete</span>
                      </span>
                    ) : (
                      <Button
                        type="button"
                        className="group"
                        variant={visit.status === VISIT_STATUS.PLAN_ACCEPTED ? 'primary' : 'secondary'}
                        onClick={() => completeMutation.mutate()}
                        disabled={!isPlanApproved || completeMutation.isPending}
                      >
                        {completeMutation.isPending ? (
                          <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckDrawIcon className="h-4 w-4 shrink-0" />
                        )}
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
