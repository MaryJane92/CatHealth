/**
 * API-сервис: справочник показателей.
 */
import { apiClient } from "@/api/client";
import type { Metric, MetricCreate, MetricImportResult, MetricUpdate } from "@/types";

export const metricsApi = {
  list: (search?: string) =>
    apiClient
      .get<Metric[]>("/metrics", { params: { search } })
      .then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Metric>(`/metrics/${id}`).then((r) => r.data),

  create: (data: MetricCreate) =>
    apiClient.post<Metric>("/metrics", data).then((r) => r.data),

  update: (id: number, data: MetricUpdate) =>
    apiClient.put<Metric>(`/metrics/${id}`, data).then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/metrics/${id}`).then((r) => r.data),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient
      .post<MetricImportResult>("/metrics/import-csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
};
