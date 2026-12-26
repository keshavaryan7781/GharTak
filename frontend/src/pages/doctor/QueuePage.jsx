import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Search,
  ClipboardCheck,
} from 'lucide-react';
import { useDoctorQueuePolling } from '../../hooks/useVisitPolling.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import {
  VISIT_STATUS,
  getLanguageMeta,
  getVisitStatusMeta,
  sortQueueByToken,
} from '../../utils/clinicalLogic.js';
import { SafetyBanner } from '../../components/SafetyBanner.jsx';
import { AppHeader } from '../../components/AppHeader.jsx';
import { LiveSyncBadge } from '../../components/LiveSyncBadge.jsx';
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import {
  AlertTriangleShakeIcon,
  CheckDrawIcon,
  CopySheetIcon,
  RefreshSpinIcon,
  SparklesIcon,
  UsersQueueIcon,
} from '../../components/icons/index.js';
import { Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';
import { haptic } from '../../utils/haptics.js';

export default function QueuePage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, error, refetch, isFetching } = useDoctorQueuePolling();

  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [highlightedIds, setHighlightedIds] = useState(() => new Set());
  const prevSnapshotRef = useRef(null);
  const flashTimersRef = useRef(new Map());

  const doctorCode = data?.doctor_code || user?.doctor_code || 'DR-DEMO1';
  const rawQueue = data?.queue || [];

  const sortedQueue = useMemo(() => sortQueueByToken(rawQueue), [rawQueue]);

  useEffect(() => {
    if (!data?.queue) return;
    const nextSnapshot = new Map(sortedQueue.map((v) => [v.id, v.status]));
    const prevSnapshot = prevSnapshotRef.current;

    if (prevSnapshot !== null) {
      const changed = [];
      for (const [id, status] of nextSnapshot.entries()) {
        if (!prevSnapshot.has(id) || prevSnapshot.get(id) !== status) {
          changed.push(id);
        }
      }
      if (changed.length > 0) {
        setHighlightedIds((prev) => {
          const next = new Set(prev);
          changed.forEach((id) => next.add(id));
          return next;
        });
        changed.forEach((id) => {
          const existing = flashTimersRef.current.get(id);
          if (existing) clearTimeout(existing);
          const timer = setTimeout(() => {
            setHighlightedIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
            flashTimersRef.current.delete(id);
          }, 2000);
          flashTimersRef.current.set(id, timer);
        });
      }
    }
    prevSnapshotRef.current = nextSnapshot;
  }, [data?.queue, sortedQueue]);

  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const counts = useMemo(() => {
    const summaryReady = sortedQueue.filter((v) => v.status === VISIT_STATUS.SUMMARY_READY).length;
    const planActive = sortedQueue.filter(
      (v) => v.status === VISIT_STATUS.PLAN_DRAFT || v.status === VISIT_STATUS.PLAN_APPROVED
    ).length;
    const readyToComplete = sortedQueue.filter((v) => v.status === VISIT_STATUS.PLAN_ACCEPTED).length;
    return { total: sortedQueue.length, summaryReady, planActive, readyToComplete };
  }, [sortedQueue]);

  const filteredQueue = useMemo(() => {
    return sortedQueue.filter((v) => {
      if (filter === 'summary_ready' && v.status !== VISIT_STATUS.SUMMARY_READY) return false;
      if (
        filter === 'in_progress' &&
        ![VISIT_STATUS.CREATED, VISIT_STATUS.INTAKE_DRAFT, VISIT_STATUS.PLAN_DRAFT, VISIT_STATUS.PLAN_APPROVED].includes(v.status)
      ) {
        return false;
      }
      if (
        filter === 'done' &&
        ![VISIT_STATUS.PLAN_ACCEPTED, VISIT_STATUS.COMPLETED].includes(v.status)
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = String(v.patient_name || '').toLowerCase().includes(q);
        const matchToken = String(v.token_number || '').includes(q);
        const matchComplaint = String(v.summary?.chief_complaint || '').toLowerCase().includes(q);
        return matchName || matchToken || matchComplaint;
      }
      return true;
    });
  }, [sortedQueue, filter, search]);

  const handleCopyCode = async () => {
    haptic(15);
    try {
      await navigator.clipboard.writeText(doctorCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-150">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">

        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                {user?.name || 'OPD Doctor Console'}
              </h1>
              <LiveSyncBadge label="Live · updates every 3s" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {[user?.department, user?.hospital].filter(Boolean).join(' · ') || 'Outpatient Department'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 dark:border-teal-800 dark:bg-teal-950/60">
              <div>
                <p className="text-xs font-medium text-teal-800 dark:text-teal-300">OPD Doctor Code</p>
                <p
                  data-testid="doctor-code-value"
                  className="font-mono text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums"
                >
                  {doctorCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label="Copy doctor code"
                className="group inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 dark:border-teal-700 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-teal-900/60 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CopySheetIcon
                  isCopied={copied}
                  className={cn('h-3.5 w-3.5', copied && 'text-emerald-700 dark:text-emerald-300')}
                />
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="group rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 transition-colors hover:border-teal-300 dark:hover:border-teal-700">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              <UsersQueueIcon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span>Total Patients Today</span>
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">{counts.total}</p>
          </div>
          <div className="group rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 transition-colors hover:border-teal-300 dark:hover:border-teal-700">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              <SparklesIcon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Summary Ready</span>
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-teal-800 dark:text-teal-300 tabular-nums">{counts.summaryReady}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Plan In Progress</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-800 dark:text-amber-300 tabular-nums">{counts.planActive}</p>
          </div>
          <div className="group rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 transition-colors hover:border-emerald-300 dark:hover:border-emerald-700">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              <CheckDrawIcon className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>Ready To Complete</span>
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{counts.readyToComplete}</p>
          </div>
        </section>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {[
                { id: 'all', label: 'All Tokens' },
                { id: 'summary_ready', label: 'Summary Ready' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'done', label: 'Accepted / Completed' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    'group inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap shrink-0 cursor-pointer',
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  )}
                >
                  {tab.id === 'summary_ready' ? <SparklesIcon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" /> : null}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search queue by patient name or token"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or token..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
                />
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                aria-label="Refresh patient queue"
                className="group inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshSpinIcon className="h-3.5 w-3.5" isLoading={isFetching} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {isError ? (
            <div className="p-5">
              <ErrorAlert error={error} onRetry={refetch} />
            </div>
          ) : isLoading ? (
            <div className="p-6 space-y-3" role="status" aria-label="Loading queue">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
              ))}
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-50">No patients waiting in HUMDUM yet</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                New patients who enter code <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{doctorCode}</span> appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3">Token</th>
                    <th className="py-3 px-3">Patient</th>
                    <th className="py-3 px-3">Chief Complaint &amp; Flags</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filteredQueue.map((visit) => {
                    const statusMeta = getVisitStatusMeta(visit.status);
                    const langMeta = getLanguageMeta(visit.patient_language);
                    const flagCount = visit.summary?.flags?.length || 0;

                    const statusBadgeClass =
                      statusMeta.tone === 'teal'
                        ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                        : statusMeta.tone === 'success'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                          : statusMeta.tone === 'warning'
                            ? 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

                    const isHighlighted = highlightedIds.has(visit.id);
                    return (
                      <tr
                        key={visit.id}
                        data-highlighted={isHighlighted ? 'true' : undefined}
                        className={cn(
                          'hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors duration-150',
                          isHighlighted &&
                            'motion-safe:animate-row-flash shadow-[inset_3px_0_0_#0d9488] dark:shadow-[inset_3px_0_0_#2dd4bf]'
                        )}
                      >
                        <td className="py-3.5 pl-5 pr-3 align-top">
                          <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                            #{String(visit.token_number).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <p className="font-semibold text-slate-900 dark:text-slate-50">{visit.patient_name}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {visit.patient_age}y · {visit.patient_sex} · {langMeta.englishName}
                            {visit.language_experimental ? ' (Experimental)' : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 align-top max-w-md">
                          <p className="text-slate-800 dark:text-slate-200 line-clamp-2">
                            {visit.summary?.chief_complaint || 'Waiting for patient symptom intake...'}
                          </p>
                          {flagCount > 0 || visit.quick_check ? (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                              {flagCount > 0 ? (
                                <span className="group inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                                  <AlertTriangleShakeIcon className="h-3.5 w-3.5" />
                                  {flagCount} {flagCount === 1 ? 'flag to clarify' : 'flags to clarify'}
                                </span>
                              ) : null}
                              {visit.quick_check ? (
                                <span
                                  className={cn(
                                    'font-medium',
                                    visit.quick_check.passed
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-amber-800 dark:text-amber-300'
                                  )}
                                >
                                  Quick-Check: {visit.quick_check.correct_count}/{visit.quick_check.total}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <span
                            className={cn(
                              'group inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              statusBadgeClass
                            )}
                          >
                            {visit.status === VISIT_STATUS.SUMMARY_READY ? (
                              <SparklesIcon className="h-3.5 w-3.5" />
                            ) : visit.status === VISIT_STATUS.PLAN_ACCEPTED ||
                              visit.status === VISIT_STATUS.COMPLETED ? (
                              <CheckDrawIcon className="h-3.5 w-3.5" />
                            ) : null}
                            <span>{statusMeta.label}</span>
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Link
                              to={`/doctor/visit/${visit.id}/summary`}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:border-teal-700 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap"
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Summary</span>
                            </Link>
                            <Link
                              to={`/doctor/visit/${visit.id}/plan`}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-all duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none whitespace-nowrap"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Plan Editor</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
