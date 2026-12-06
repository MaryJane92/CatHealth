/**
 * API-сервис: документы.
 */
import { apiClient } from "@/api/client";
import type { Document } from "@/types";

export const documentsApi = {
  list: (params?: { animal_id?: number }) =>
    apiClient.get<Document[]>("/documents", { params }).then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Document>(`/documents/${id}`).then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/documents/${id}`).then((r) => r.data),
};
