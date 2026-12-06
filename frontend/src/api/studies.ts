/**
 * API-сервис: исследования (анализы).
 */
import { apiClient } from "@/api/client";
import type { Study, StudyCreate, StudyUpdate } from "@/types";

export const studiesApi = {
  list: (params?: {
    animal_id?: number;
    study_type?: string;
    date_from?: string;
    date_to?: string;
    sort?: string;
  }) =>
    apiClient.get<Study[]>("/studies", { params }).then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Study>(`/studies/${id}`).then((r) => r.data),

  create: (data: StudyCreate) =>
    apiClient.post<Study>("/studies", data).then((r) => r.data),

  update: (id: number, data: StudyUpdate) =>
    apiClient.put<Study>(`/studies/${id}`, data).then((r) => r.data),

  /** Добавить файлы к существующему исследованию */
  attachDocuments: (id: number, files: File[]) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    return apiClient
      .post(`/studies/${id}/documents`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  remove: (id: number) =>
    apiClient.delete(`/studies/${id}`).then((r) => r.data),

  exportCsv: (params?: {
    animal_id?: number;
    study_type?: string;
    date_from?: string;
    date_to?: string;
  }) =>
    apiClient
      .get("/studies/export/csv", {
        params,
        responseType: "blob",
      })
      .then((r) => r.data as Blob),
};
