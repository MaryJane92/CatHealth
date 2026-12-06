/**
 * Хуки TanStack Query для импорта файлов.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { importApi } from "@/api/importApi";
import { qk } from "@/api/queryKeys";
import type { ImportPreview } from "@/types";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useUploadForPreview() {
  return useMutation({
    mutationFn: (file: File) => importApi.uploadForPreview(file),
    onError: (e) => onMutationError(e, "Не удалось распознать файл"),
  });
}

export function useUploadAttachments() {
  return useMutation({
    mutationFn: (files: File[]) => importApi.attachFiles(files),
    onError: (e) => onMutationError(e, "Не удалось загрузить файлы"),
  });
}

export function useConfirmImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (preview: ImportPreview) => importApi.confirm(preview),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.studies });
      qc.invalidateQueries({ queryKey: qk.documents });
      qc.invalidateQueries({ queryKey: qk.importHistory });
      message.success("Импорт сохранён");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить импорт"),
  });
}

export function useImportHistory() {
  return useQuery({
    queryKey: qk.importHistory,
    queryFn: () => importApi.history(),
  });
}
