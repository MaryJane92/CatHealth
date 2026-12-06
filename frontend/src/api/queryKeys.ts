/**
 * Централизованные query keys для инвалидации кэша.
 */
export const qk = {
  animals: ["animals"] as const,
  animalsAll: (archived: boolean) => ["animals", { archived }] as const,
  animal: (id: number) => ["animals", id] as const,

  weights: (animalId: number) => ["weights", animalId] as const,

  metrics: ["metrics"] as const,
  metricsSearch: (search?: string) => ["metrics", { search }] as const,
  metric: (id: number) => ["metrics", id] as const,

  diagnostics: ["diagnostics"] as const,
  diagnosticsSearch: (search?: string) => ["diagnostics", { search }] as const,

  infections: ["infections"] as const,
  infectionsSearch: (search?: string) => ["infections", { search }] as const,

  studies: ["studies"] as const,
  studiesList: (params?: Record<string, unknown>) =>
    ["studies", "list", params ?? {}] as const,
  study: (id: number) => ["studies", id] as const,

  documents: ["documents"] as const,
  documentsList: (params?: Record<string, unknown>) =>
    ["documents", params ?? {}] as const,
  document: (id: number) => ["documents", id] as const,

  dashboardSettings: ["dashboard", "settings"] as const,
  dashboardData: (params: Record<string, unknown>) =>
    ["dashboard", "data", params] as const,

  importHistory: ["import", "history"] as const,

  mailProcessed: ["mail", "processed"] as const,

  backups: ["backups"] as const,
};
