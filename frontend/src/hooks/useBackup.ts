/**
 * Хуки TanStack Query для резервного копирования.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backupApi } from "@/api/backup";
import { qk } from "@/api/queryKeys";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useBackupsQuery() {
  return useQuery({
    queryKey: qk.backups,
    queryFn: () => backupApi.list(),
  });
}

export function useCreateBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => backupApi.create(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.backups });
      message.success("Резервная копия создана");
    },
    onError: (e) => onMutationError(e, "Не удалось создать резервную копию"),
  });
}

export function useRestoreBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (filename: string) => backupApi.restore(filename),
    onSuccess: () => {
      qc.invalidateQueries();
      message.success("Восстановление выполнено");
    },
    onError: (e) => onMutationError(e, "Не удалось восстановить"),
  });
}
