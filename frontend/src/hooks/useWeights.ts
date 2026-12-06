/**
 * Хуки TanStack Query для измерений веса.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { weightsApi } from "@/api/weights";
import { qk } from "@/api/queryKeys";
import type { WeightCreate, WeightUpdate } from "@/types";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useWeightsQuery(animalId: number | null) {
  return useQuery({
    queryKey: animalId ? qk.weights(animalId) : ["weights", "none"],
    queryFn: () => weightsApi.listByAnimal(animalId!),
    enabled: animalId !== null,
  });
}

export function useCreateWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: WeightCreate) => weightsApi.create(data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.weights(vars.animal_id) });
      message.success("Измерение добавлено");
    },
    onError: (e) => onMutationError(e, "Не удалось добавить измерение"),
  });
}

export function useUpdateWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: number;
      data: WeightUpdate;
      animalId: number;
    }) => weightsApi.update(vars.id, vars.data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.weights(vars.animalId) });
      message.success("Изменено");
    },
    onError: (e) => onMutationError(e, "Не удалось изменить измерение"),
  });
}

export function useDeleteWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: number; animalId: number }) =>
      weightsApi.remove(vars.id),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.weights(vars.animalId) });
      message.success("Удалено");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить измерение"),
  });
}
