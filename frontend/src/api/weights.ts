/**
 * API-сервис: измерения веса.
 */
import { apiClient } from "@/api/client";
import type { WeightMeasurement, WeightCreate, WeightUpdate } from "@/types";

export const weightsApi = {
  listByAnimal: (animalId: number) =>
    apiClient
      .get<WeightMeasurement[]>(`/animals/${animalId}/weights`)
      .then((r) => r.data),

  create: (data: WeightCreate) =>
    apiClient.post<WeightMeasurement>("/weights", data).then((r) => r.data),

  update: (id: number, data: WeightUpdate) =>
    apiClient.put<WeightMeasurement>(`/weights/${id}`, data).then((r) => r.data),

  remove: (id: number) =>
    apiClient.delete(`/weights/${id}`).then((r) => r.data),
};
