/**
 * Страница справочника «Инфекции».
 */
import { BugOutlined } from "@ant-design/icons";
import { ReferenceBookPage } from "@/components/ReferenceBookPage";
import { infectionsApi } from "@/api/infections";
import type { Infection } from "@/types";

export function InfectionsPage() {
  return (
    <ReferenceBookPage<Infection>
      title="Инфекции"
      icon={<BugOutlined style={{ color: "#13c2c2" }} />}
      queryKey={["infections"]}
      api={infectionsApi}
      addLabel="Добавить инфекцию"
      newTitle="Новая инфекция"
      editTitle="Редактировать инфекцию"
      deleteTitle="Удалить инфекцию?"
      searchPlaceholder="Поиск по названию, синонимам или категории…"
      namePlaceholder="Панлейкопения кошек, токсоплазмоз…"
      synonymsPlaceholder="Feline panleukopenia, toxoplasmosis…"
      categoryPlaceholder="Вирусная инфекция кошек…"
      unitPlaceholder=""
      altUnitsPlaceholder=""
      csvDescription="Колонки: название; синонимы; категория; единица; альт. единицы. Разделитель — ; или запятая. Дубликаты пропускаются."
    />
  );
}
