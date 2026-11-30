import { useQuery } from '@tanstack/react-query';
import { getDoctorQueue, getVisit } from '../api/endpoints.js';

/**
 * Polls GET /api/visits/:id every 3 seconds when enabled.
 */
export function useVisitPolling(visitId, { poll = true, enabled = true } = {}) {
  return useQuery({
    queryKey: ['visit', visitId],
    queryFn: () => getVisit(visitId),
    enabled: Boolean(visitId) && enabled,
    refetchInterval: poll ? 3000 : false,
    refetchIntervalInBackground: false,
    select: (data) => data?.visit ?? data,
  });
}

/**
 * Polls GET /api/doctor/queue every 3 seconds.
 */
export function useDoctorQueuePolling({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['doctor-queue'],
    queryFn: () => getDoctorQueue(),
    enabled,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });
}
