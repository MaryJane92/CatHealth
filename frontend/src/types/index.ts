/**
 * Общие типы для API Cat Health Tracker.
 * Соответствуют ORM-моделям backend.
 */

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
}

export interface HealthDbResponse {
  status: string;
  database: string;
}

/** Формат даты, используемый в приложении: ДД.ММ.ГГГГ */
export const DATE_FORMAT = "DD.MM.YYYY";

/** Формат даты для API (ISO): ГГГГ-ММ-ДД */
export const DATE_FORMAT_API = "YYYY-MM-DD";

// ── Животные ────────────────────────────────────────────────────────

export interface Animal {
  id: number;
  name: string;
  birth_date: string | null; // ISO YYYY-MM-DD
  sex: "м" | "ж" | null;
  diagnoses: string | null;
  is_archived: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AnimalCreate {
  name: string;
  birth_date?: string | null;
  sex?: "м" | "ж" | null;
  diagnoses?: string | null;
}

export interface AnimalUpdate extends Partial<AnimalCreate> {
  is_archived?: boolean;
}

// ── Вес ─────────────────────────────────────────────────────────────

export interface WeightMeasurement {
  id: number;
  animal_id: number;
  measured_at: string; // ISO YYYY-MM-DD
  value_kg: number;
}

export interface WeightCreate {
  animal_id: number;
  measured_at: string;
  value_kg: number;
}

export interface WeightUpdate {
  measured_at?: string;
  value_kg?: number;
}

// ── Показатели (справочник) ─────────────────────────────────────────

export interface Metric {
  id: number;
  name: string;
  synonyms: string | null;
  category: string | null;
  unit: string | null;
  alternative_units: string | null;
}

export interface MetricCreate {
  name: string;
  synonyms?: string | null;
  category?: string | null;
  unit?: string | null;
  alternative_units?: string | null;
}

export interface MetricUpdate extends Partial<MetricCreate> {}

export interface MetricImportResult {
  created: number;
  skipped: number;
  errors: string[];
}

// ── Справочники (диагностика, инфекции) ─────────────────────────────

export interface ReferenceRecord {
  id: number;
  name: string;
  synonyms: string | null;
  category: string | null;
  unit: string | null;
  alternative_units: string | null;
}

export interface ReferenceInput {
  name: string;
  synonyms?: string | null;
  category?: string | null;
  unit?: string | null;
  alternative_units?: string | null;
}

export interface ReferenceImportResult {
  created: number;
  skipped: number;
  errors: string[];
}

export type Diagnostic = ReferenceRecord;
export type Infection = ReferenceRecord;
export type DiagnosticCreate = ReferenceInput;
export type InfectionCreate = ReferenceInput;
export type DiagnosticUpdate = Partial<ReferenceInput>;
export type InfectionUpdate = Partial<ReferenceInput>;

// ── Результаты показателей ──────────────────────────────────────────

export interface MetricResult {
  id: number;
  study_id: number;
  metric_id: number;
  metric?: Metric;
  value: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  raw_value: string | null;
}

export interface MetricResultInput {
  metric_id: number;
  value: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  raw_value?: string | null;
}

// ── Исследования ────────────────────────────────────────────────────

export interface Study {
  id: number;
  animal_id: number;
  animal?: Animal;
  collected_at: string | null;
  performed_at: string | null;
  study_type: string | null;
  laboratory: string | null;
  comment: string | null;
  source_document: string | null;
  metric_results?: MetricResult[];
  documents?: Document[];
}

export interface StudyCreate {
  animal_id: number;
  collected_at?: string | null;
  performed_at?: string | null;
  study_type?: string | null;
  laboratory?: string | null;
  comment?: string | null;
  source_document?: string | null;
  results?: MetricResultInput[];
}

export interface StudyUpdate extends Partial<Omit<StudyCreate, "results">> {
  results?: MetricResultInput[];
}

// ── Документы ───────────────────────────────────────────────────────

export interface Document {
  id: number;
  animal_id: number;
  animal?: Animal;
  study_id: number | null;
  study?: Study;
  study_date: string | null;
  document_type: string | null;
  filename: string;
  created_at?: string;
}

// ── Дашборд ─────────────────────────────────────────────────────────

export interface DashboardSettings {
  id: number;
  settings_json: string | null;
}

export interface DashboardState {
  animal_id: number | null;
  metric_ids: number[];
  period_from: string | null;
  period_to: string | null;
}

// ── Импорт ──────────────────────────────────────────────────────────

export interface ImportPreviewResult {
  results: MetricResultInput[];
  confidence?: Record<number, "high" | "low">; // по индексу результата
}

export interface ImportAttachment {
  filename: string;
  temp_name: string;
  file_hash: string;
}

export interface ImportPreview {
  animal_id: number | null;
  animal_name: string | null;
  collected_at: string | null;
  performed_at: string | null;
  study_type: string | null;
  laboratory: string | null;
  comment: string | null;
  results: MetricResultInput[];
  confidence: Record<number, "high" | "low">;
  source_filename: string;
  temp_name?: string | null;
  attachments?: ImportAttachment[];
}

export interface ImportHistoryItem {
  id: number;
  filename: string;
  file_hash: string;
  status: string | null;
  message: string | null;
  study_id: number | null;
  animal_id: number | null;
  imported_at: string | null;
}

// ── Яндекс Почта ────────────────────────────────────────────────────

export interface MailAttachment {
  filename: string;
  size: number;
}

export interface MailMessage {
  uid: number;
  subject: string;
  from: string;
  date: string;
  has_attachments: boolean;
  attachments: MailAttachment[];
  processed: boolean;
}

export interface MailCheckResult {
  messages: MailMessage[];
  total: number;
}

// ── Резервное копирование ───────────────────────────────────────────

export interface BackupInfo {
  filename: string;
  size: number;
  created_at: string;
}
