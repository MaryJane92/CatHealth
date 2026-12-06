/**
 * API-сервис: импорт файлов (PDF/изображения).
 */
import { apiClient } from "@/api/client";
import type { ImportPreview, ImportHistoryItem } from "@/types";

export const importApi = {
  /** Загрузить файл для предпросмотра распознавания */
  uploadForPreview: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient
      .post<ImportPreview>("/import/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  /** Подтвердить импорт (сохранить) */
  confirm: (preview: ImportPreview) =>
    apiClient.post("/import/confirm", preview).then((r) => r.data),

  /** История импорта */
  history: () =>
    apiClient
      .get<ImportHistoryItem[]>("/import/history")
      .then((r) => r.data),
};
