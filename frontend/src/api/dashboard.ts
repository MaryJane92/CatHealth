/**
 * API-сервис: настройки дашборда + данные для графиков.
 */
import { apiClient } from "@/api/client";
import type {
  DashboardSettings,
  DashboardState,
  Study,
} from "@/types";

export const dashboardApi = {
  getSettings: () =>
    apiClient.get<DashboardSettings>("/dashboard/settings").then((r) => r.data),

  saveSettings: (state: DashboardState) =>
    apiClient
      .put<DashboardSettings>("/dashboard/settings", state)
      .then((r) => r.data),

  getStudies: (params: {
    animal_id: number;
    metric_ids?: number[];
    date_from?: string | null;
    date_to?: string | null;
  }) =>
    apiClient
      .get<Study[]>("/dashboard/data", { params })
      .then((r) => r.data),
};
