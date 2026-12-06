/**
 * Хуки TanStack Query для показателей (справочник).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { metricsApi } from "@/api/metrics";
import { qk } from "@/api/queryKeys";
import type { MetricCreate, MetricUpdate } from "@/types";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useMetricsQuery(search?: string) {
  return useQuery({
    queryKey: qk.metricsSearch(search),
    queryFn: () => metricsApi.list(search),
  });
}

export function useCreateMetric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: MetricCreate) => metricsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.metrics });
      message.success("Показатель добавлен");
    },
    onError: (e) => onMutationError(e, "Не удалось создать показатель"),
  });
}

export function useUpdateMetric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: MetricUpdate }) =>
      metricsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.metrics });
      message.success("Изменения сохранены");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить"),
  });
}

export function useDeleteMetric() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => metricsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.metrics });
      message.success("Показатель удалён");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить показатель"),
  });
}

export function useImportMetricsCsv() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => metricsApi.importCsv(file),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: qk.metrics });
      if (res.created > 0) {
        message.success(`Импортировано показателей: ${res.created}`);
      }
    },
    onError: (e) => onMutationError(e, "Не удалось импортировать CSV"),
  });
}
