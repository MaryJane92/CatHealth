/**
 * API-сервис: справочник диагностики.
 */
import { apiClient } from "@/api/client";
import type {
  Diagnostic,
  DiagnosticCreate,
  DiagnosticUpdate,
  ReferenceImportResult,
} from "@/types";

export const diagnosticsApi = {
  list: (search?: string) =>
    apiClient
      .get<Diagnostic[]>("/diagnostics", { params: { search } })
      .then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Diagnostic>(`/diagnostics/${id}`).then((r) => r.data),

  create: (data: DiagnosticCreate) =>
    apiClient.post<Diagnostic>("/diagnostics", data).then((r) => r.data),

  update: (id: number, data: DiagnosticUpdate) =>
    apiClient.put<Diagnostic>(`/diagnostics/${id}`, data).then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/diagnostics/${id}`).then((r) => r.data),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient
      .post<ReferenceImportResult>("/diagnostics/import-csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
};
