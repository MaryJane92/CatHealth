/**
 * Страница справочника «Диагностика».
 */
import { MedicineBoxOutlined } from "@ant-design/icons";
import { ReferenceBookPage } from "@/components/ReferenceBookPage";
import { diagnosticsApi } from "@/api/diagnostics";
import type { Diagnostic } from "@/types";

export function DiagnosticsPage() {
  return (
    <ReferenceBookPage<Diagnostic>
      title="Диагностика"
      icon={<MedicineBoxOutlined style={{ color: "#13c2c2" }} />}
      queryKey={["diagnostics"]}
      api={diagnosticsApi}
      addLabel="Добавить исследование"
      newTitle="Новое исследование"
      editTitle="Редактировать исследование"
      deleteTitle="Удалить исследование?"
      searchPlaceholder="Поиск по названию, синонимам или категории…"
      namePlaceholder="Рентгенография, ПЦР, УЗИ…"
      synonymsPlaceholder="X-ray, PCR, ultrasound…"
      categoryPlaceholder="Лабораторная диагностика…"
      unitPlaceholder=""
      altUnitsPlaceholder=""
      csvDescription="Колонки: название; синонимы; категория; единица; альт. единицы. Разделитель — ; или запятая. Дубликаты пропускаются."
    />
  );
}
