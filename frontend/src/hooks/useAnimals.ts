/**
 * Хуки TanStack Query для животных.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { animalsApi } from "@/api/animals";
import { qk } from "@/api/queryKeys";
import type { AnimalCreate, AnimalUpdate } from "@/types";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useAnimalsQuery(includeArchived = false) {
  return useQuery({
    queryKey: qk.animalsAll(includeArchived),
    queryFn: () => animalsApi.list(includeArchived),
  });
}

export function useAnimalQuery(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? qk.animal(id) : ["animals", "none"],
    queryFn: () => animalsApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateAnimal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AnimalCreate) => animalsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.animals });
      message.success("Животное добавлено");
    },
    onError: (e) => onMutationError(e, "Не удалось создать животное"),
  });
}

export function useUpdateAnimal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: AnimalUpdate }) =>
      animalsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.animals });
      message.success("Изменения сохранены");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить изменения"),
  });
}

export function useArchiveAnimal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
      animalsApi.archive(id, archived),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.animals });
      message.success(vars.archived ? "Карточка архивирована" : "Восстановлено из архива");
    },
    onError: (e) => onMutationError(e, "Не удалось изменить архивный статус"),
  });
}

export function useDeleteAnimal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => animalsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.animals });
      message.success("Животное удалено");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить животное"),
  });
}
