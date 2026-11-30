import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  RefreshCw,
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
import { ErrorAlert } from '../../components/ErrorAlert.jsx';
import { Card } from '../../components/ui/primitives.jsx';
import { cn } from '../../lib/utils.js';

export default function QueuePage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, error, refetch, isFetching } = useDoctorQueuePolling();

  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const doctorCode = data?.doctor_code || user?.doctor_code || 'DR-DEMO1';
  const rawQueue = data?.queue || [];

  const sortedQueue = useMemo(() => sortQueueByToken(rawQueue), [rawQueue]);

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
    try {
      await navigator.clipboard.writeText(doctorCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <SafetyBanner />
      <AppHeader
        navLinks={[
          { to: '/doctor/queue', label: 'OPD Queue' },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Doctor Profile & Copyable OPD Code Header */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">
              {user?.name || 'OPD Doctor Console'}
            </h1>
            <p className="text-sm text-slate-600">
              {[user?.department, user?.hospital].filter(Boolean).join(' · ') || 'Outpatient Department'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2">
              <div>
                <p className="text-xs font-medium text-teal-800">OPD Doctor Code</p>
                <p
                  data-testid="doctor-code-value"
                  className="font-mono text-lg font-bold text-slate-900 tabular-nums"
                >
                  {doctorCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label="Copy doctor code"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-green-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Scannable Queue Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
            <p className="text-xs font-medium text-slate-600">Total Patients Today</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{counts.total}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
            <p className="text-xs font-medium text-slate-600">Summary Ready</p>
            <p className="mt-1 font-mono text-2xl font-bold text-teal-800 tabular-nums">{counts.summaryReady}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
            <p className="text-xs font-medium text-slate-600">Plan In Progress</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-800 tabular-nums">{counts.planActive}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
            <p className="text-xs font-medium text-slate-600">Ready To Complete</p>
            <p className="mt-1 font-mono text-2xl font-bold text-green-700 tabular-nums">{counts.readyToComplete}</p>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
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
                    'min-h-9 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search queue by patient name or token"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or token..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                aria-label="Refresh patient queue"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {isError ? (
            <div className="p-5">
              <ErrorAlert error={error} onRetry={refetch} />
            </div>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 w-full rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">No patients match this view</p>
              <p className="text-sm text-slate-600">
                New patients who enter code <span className="font-mono font-semibold text-slate-900">{doctorCode}</span> appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 pl-5 pr-3">Token</th>
                    <th className="py-3 px-3">Patient</th>
                    <th className="py-3 px-3">Chief Complaint & Flags</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredQueue.map((visit) => {
                    const statusMeta = getVisitStatusMeta(visit.status);
                    const langMeta = getLanguageMeta(visit.patient_language);
                    const flagCount = visit.summary?.flags?.length || 0;

                    const statusBadgeClass =
                      statusMeta.tone === 'teal'
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : statusMeta.tone === 'success'
                          ? 'bg-green-100 text-green-700 border-green-200'
                          : statusMeta.tone === 'warning'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <tr key={visit.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 pl-5 pr-3 align-top">
                          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            #{String(visit.token_number).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <p className="font-semibold text-slate-900">{visit.patient_name}</p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {visit.patient_age}y · {visit.patient_sex} · {langMeta.englishName}
                            {visit.language_experimental ? ' (Experimental)' : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 align-top max-w-md">
                          <p className="text-slate-800 line-clamp-2">
                            {visit.summary?.chief_complaint || 'Waiting for patient symptom intake...'}
                          </p>
                          {flagCount > 0 || visit.quick_check ? (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                              {flagCount > 0 ? (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                  {flagCount} {flagCount === 1 ? 'flag to clarify' : 'flags to clarify'}
                                </span>
                              ) : null}
                              {visit.quick_check ? (
                                <span
                                  className={cn(
                                    'font-medium',
                                    visit.quick_check.passed ? 'text-green-700' : 'text-amber-800'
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
                              'inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                              statusBadgeClass
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Link
                              to={`/doctor/visit/${visit.id}/summary`}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Summary</span>
                            </Link>
                            <Link
                              to={`/doctor/visit/${visit.id}/plan`}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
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
