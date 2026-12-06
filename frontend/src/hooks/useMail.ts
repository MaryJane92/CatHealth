/**
 * Хуки TanStack Query для Яндекс Почты.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mailApi } from "@/api/mail";
import { qk } from "@/api/queryKeys";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useMailCheck() {
  return useMutation({
    mutationFn: () => mailApi.check(),
    onError: (e) => onMutationError(e, "Не удалось проверить почту"),
  });
}

export function useMailPreview() {
  return useMutation({
    mutationFn: ({ uid, filename }: { uid: number; filename: string }) =>
      mailApi.previewAttachment(uid, filename),
    onError: (e) => onMutationError(e, "Не удалось распознать вложение"),
  });
}

export function useConfirmMailImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      preview,
      uid,
    }: {
      preview: ImportPreview;
      uid: number;
    }) =>
      importApi.confirm(preview).then(() =>
        mailApi.markProcessed(uid)
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.studies });
      qc.invalidateQueries({ queryKey: qk.documents });
      qc.invalidateQueries({ queryKey: qk.mailProcessed });
      message.success("Сохранено и отмечено как обработанное");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить"),
  });
}

export function useMailProcessed() {
  return useQuery({
    queryKey: qk.mailProcessed,
    queryFn: () => mailApi.processedList(),
  });
}

// Импорт типов и API
import { importApi } from "@/api/importApi";
import type { ImportPreview } from "@/types";
