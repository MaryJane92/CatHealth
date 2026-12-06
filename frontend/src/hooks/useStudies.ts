/**
 * Хуки TanStack Query для исследований.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { studiesApi } from "@/api/studies";
import { qk } from "@/api/queryKeys";
import type { StudyCreate, StudyUpdate } from "@/types";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useStudiesQuery(params?: {
  animal_id?: number;
  study_type?: string;
  date_from?: string;
  date_to?: string;
  sort?: string;
}) {
  return useQuery({
    queryKey: qk.studiesList(params),
    queryFn: () => studiesApi.list(params),
  });
}

export function useStudyQuery(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? qk.study(id) : ["studies", "none"],
    queryFn: () => studiesApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateStudy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: StudyCreate) => studiesApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.studies });
      message.success("Исследование сохранено");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить исследование"),
  });
}

export function useUpdateStudy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: StudyUpdate }) =>
      studiesApi.update(id, data),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.studies });
      qc.invalidateQueries({ queryKey: qk.study(vars.id) });
      message.success("Изменения сохранены");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить"),
  });
}

export function useAttachStudyDocuments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, files }: { id: number; files: File[] }) =>
      studiesApi.attachDocuments(id, files),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: qk.study(vars.id) });
      qc.invalidateQueries({ queryKey: qk.documents });
      qc.invalidateQueries({ queryKey: qk.importHistory });
      message.success("Файлы добавлены");
    },
    onError: (e) => onMutationError(e, "Не удалось добавить файлы"),
  });
}

export function useDeleteStudy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => studiesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.studies });
      message.success("Исследование удалено");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить"),
  });
}
