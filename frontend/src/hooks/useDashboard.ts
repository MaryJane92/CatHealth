/**
 * Хуки TanStack Query для дашборда.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardApi } from "@/api/dashboard";
import { qk } from "@/api/queryKeys";
import type { DashboardState } from "@/types";
import { onMutationError } from "@/utils/error";

export function useDashboardSettings() {
  return useQuery({
    queryKey: qk.dashboardSettings,
    queryFn: () => dashboardApi.getSettings(),
  });
}

export function useSaveDashboardSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (state: DashboardState) => dashboardApi.saveSettings(state),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.dashboardSettings });
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить настройки"),
  });
}

export function useDashboardData(params: {
  animal_id: number | null;
  metric_ids: number[];
  date_from?: string | null;
  date_to?: string | null;
}) {
  return useQuery({
    queryKey: qk.dashboardData(params),
    queryFn: () =>
      dashboardApi.getStudies({
        animal_id: params.animal_id!,
        metric_ids: params.metric_ids,
        date_from: params.date_from,
        date_to: params.date_to,
      }),
    enabled: params.animal_id !== null,
  });
}
