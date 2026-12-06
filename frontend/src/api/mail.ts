/**
 * API-сервис: Яндекс Почта.
 */
import { apiClient } from "@/api/client";
import type { MailCheckResult, ImportPreview } from "@/types";

export const mailApi = {
  /** Проверить почту — получить список писем с вложениями */
  check: () =>
    apiClient.get<MailCheckResult>("/mail/check").then((r) => r.data),

  /** Получить распознанные данные из вложения письма */
  previewAttachment: (uid: number, filename: string) =>
    apiClient
      .get<ImportPreview>(`/mail/preview`, {
        params: { uid, filename },
      })
      .then((r) => r.data),

  /** Отметить письмо как обработанное */
  markProcessed: (uid: number) =>
    apiClient
      .post(`/mail/processed`, { uid })
      .then((r) => r.data),

  /** Список уже обработанных писем (UIDs) */
  processedList: () =>
    apiClient
      .get<{ uids: number[] }>("/mail/processed")
      .then((r) => r.data),
};
