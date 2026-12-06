/**
 * API-сервис: справочник инфекций.
 */
import { apiClient } from "@/api/client";
import type {
  Infection,
  InfectionCreate,
  InfectionUpdate,
  ReferenceImportResult,
} from "@/types";

export const infectionsApi = {
  list: (search?: string) =>
    apiClient
      .get<Infection[]>("/infections", { params: { search } })
      .then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Infection>(`/infections/${id}`).then((r) => r.data),

  create: (data: InfectionCreate) =>
    apiClient.post<Infection>("/infections", data).then((r) => r.data),

  update: (id: number, data: InfectionUpdate) =>
    apiClient.put<Infection>(`/infections/${id}`, data).then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/infections/${id}`).then((r) => r.data),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient
      .post<ReferenceImportResult>("/infections/import-csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
};
