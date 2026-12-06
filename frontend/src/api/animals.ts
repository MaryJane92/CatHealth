/**
 * API-сервис: животные.
 */
import { apiClient } from "@/api/client";
import type { Animal, AnimalCreate, AnimalUpdate } from "@/types";

export const animalsApi = {
  list: (includeArchived = false) =>
    apiClient
      .get<Animal[]>("/animals", { params: { include_archived: includeArchived } })
      .then((r) => r.data),

  getById: (id: number) =>
    apiClient.get<Animal>(`/animals/${id}`).then((r) => r.data),

  create: (data: AnimalCreate) =>
    apiClient.post<Animal>("/animals", data).then((r) => r.data),

  update: (id: number, data: AnimalUpdate) =>
    apiClient.put<Animal>(`/animals/${id}`, data).then((r) => r.data),

  archive: (id: number, archived: boolean) =>
    apiClient
      .patch<Animal>(`/animals/${id}/archive`, { is_archived: archived })
      .then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/animals/${id}`).then((r) => r.data),
};
