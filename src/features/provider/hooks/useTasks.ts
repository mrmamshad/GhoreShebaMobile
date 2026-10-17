import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { providerApi } from '@features/provider/api';
import type { ListTasksParams } from '@features/provider/api';

export const providerQueryKeys = {
  all: ['provider'] as const,
  tasks: (params: ListTasksParams = {}) =>
    ['provider', 'tasks', params] as const,
  task: (id: number) => ['provider', 'task', id] as const,
  today: () => ['provider', 'today'] as const,
  schedule: (from?: string) =>
    ['provider', 'schedule', from ?? 'this-week'] as const,
  visits: (id: number, month: string) =>
    ['provider', 'visits', id, month] as const,
};

export const useMyTasks = (params: ListTasksParams = {}) =>
  useQuery({
    queryKey: providerQueryKeys.tasks(params),
    queryFn: () => providerApi.listTasks(params),
  });

export const useMyTask = (id: number | null) =>
  useQuery({
    queryKey: providerQueryKeys.task(id ?? 0),
    queryFn: () => providerApi.getTask(id as number),
    enabled: id !== null,
  });

export const useTodaySnapshot = () =>
  useQuery({
    queryKey: providerQueryKeys.today(),
    queryFn: () => providerApi.getToday(),
    refetchInterval: 60_000, // refresh every minute so countdown stays fresh
  });

export const useSchedule = (from?: string) =>
  useQuery({
    queryKey: providerQueryKeys.schedule(from),
    queryFn: () => providerApi.getSchedule(from),
  });

export const useSetAvailability = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isAvailable: boolean) =>
      providerApi.setAvailability(isAvailable),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: providerQueryKeys.today() });
    },
  });
};

/**
 * Accept an admin-assigned task. Invalidates every provider query so
 * the badges on lists, Today snapshot, and detail page all reflect the
 * new assignment_status immediately.
 */
export const useAcceptTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => providerApi.acceptTask(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: providerQueryKeys.all });
    },
  });
};

/**
 * Reject an admin-assigned task with an optional reason. On success the
 * backend clears `assigned_to`, so we invalidate the whole provider
 * cache so the task disappears from the provider's Jobs/Today lists.
 */
export const useRejectTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      providerApi.rejectTask(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: providerQueryKeys.all });
    },
  });
};

/** Attendance ticks (done days) for one assigned job, for a given month. */
export const useProviderVisits = (requestId: number | null, month: string) =>
  useQuery({
    queryKey: providerQueryKeys.visits(requestId ?? 0, month),
    queryFn: () => providerApi.getVisits(requestId as number, month),
    enabled: requestId !== null,
  });

/** Mark a service day as done on an assigned job. */
export const useAddVisit = (requestId: number, month: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (serviceDate: string) =>
      providerApi.addVisit(requestId, serviceDate),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: providerQueryKeys.visits(requestId, month),
      });
      qc.invalidateQueries({ queryKey: providerQueryKeys.all });
    },
  });
};
