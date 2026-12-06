/**
 * API-сервис: резервное копирование.
 */
import { apiClient } from "@/api/client";
import type { BackupInfo } from "@/types";

export const backupApi = {
  /** Список доступных резервных копий */
  list: () =>
    apiClient.get<BackupInfo[]>("/backup/list").then((r) => r.data),

  /** Создать резервную копию */
  create: () =>
    apiClient.post<BackupInfo>("/backup/create").then((r) => r.data),

  /** Восстановить из резервной копии */
  restore: (filename: string) =>
    apiClient
      .post("/backup/restore", { filename })
      .then((r) => r.data),
};
