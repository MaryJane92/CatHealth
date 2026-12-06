/**
 * Страница животных:
 * — список с переключением (для контекста выбранного животного);
 * — форма создания/редактирования;
 * — архивирование (мягкое удаление);
 * — переключатель «показывать архив».
 */
import { useEffect, useState } from "react";
import {
  Typography,
  Button,
  Card,
  List,
  Tag,
  Space,
  Switch,
  Empty,
  App,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  InboxOutlined,
  HeartOutlined,
} from "@ant-design/icons";
import { AppLayout } from "@/components/AppLayout";
import { AnimalFormModal } from "@/components/AnimalFormModal";
import {
  useAnimalsQuery,
  useCreateAnimal,
  useUpdateAnimal,
  useArchiveAnimal,
  useDeleteAnimal,
} from "@/hooks/useAnimals";
import { useSelectedAnimal } from "@/hooks/useSelectedAnimal";
import { formatDate, formatAge } from "@/utils/date";
import type { Animal } from "@/types";

const { Title, Text } = Typography;

export function AnimalsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Animal | null>(null);
  const { selectedAnimalId, setSelectedAnimalId } = useSelectedAnimal();
  const { modal } = App.useApp();

  const { data: animals, isLoading } = useAnimalsQuery(showArchived);
  const createM = useCreateAnimal();
  const updateM = useUpdateAnimal();
  const archiveM = useArchiveAnimal();
  const deleteM = useDeleteAnimal();

  // Слушаем событие удаления из модалки (кнопка «Удалить»)
  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<number>).detail;
      modal.confirm({
        title: "Подтвердите удаление",
        content: "Действие необратимо. Все данные животного будут потеряны.",
        okText: "Удалить",
        okButtonProps: { danger: true },
        cancelText: "Отмена",
        onOk: () => {
          deleteM.mutate(id);
          if (selectedAnimalId === id) setSelectedAnimalId(null);
        },
      });
    };
    window.addEventListener("animal-delete", handler);
    return () => window.removeEventListener("animal-delete", handler);
  }, [deleteM, selectedAnimalId, setSelectedAnimalId, modal]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (a: Animal) => {
    setEditing(a);
    setModalOpen(true);
  };

  const handleSubmit = (values: {
    name: string;
    birth_date: string | null;
    sex: "м" | "ж" | null;
    diagnoses: string | null;
  }) => {
    if (editing) {
      updateM.mutate(
        { id: editing.id, data: values },
        { onSuccess: () => setModalOpen(false) }
      );
    } else {
      createM.mutate(values, {
        onSuccess: (created) => {
          setSelectedAnimalId(created.id);
          setModalOpen(false);
        },
      });
    }
  };

  const handleArchiveToggle = (a: Animal) => {
    archiveM.mutate({ id: a.id, archived: !a.is_archived });
  };

  return (
    <AppLayout>
      <Space
        style={{
          justifyContent: "space-between",
          width: "100%",
          marginBottom: 16,
        }}
      >
        <Title level={3} style={{ margin: 0 }}>
          <HeartOutlined /> Животные
        </Title>
        <Space>
          <Text type="secondary">Архив</Text>
          <Switch checked={showArchived} onChange={setShowArchived} />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Добавить
          </Button>
        </Space>
      </Space>

      <Card loading={isLoading}>
        {!animals || animals.length === 0 ? (
          <Empty description="Нет животных. Добавьте первое." />
        ) : (
          <List
            dataSource={animals}
            renderItem={(a) => (
              <List.Item
                style={{
                  cursor: "pointer",
                  background:
                    selectedAnimalId === a.id ? "#e6fffb" : undefined,
                  paddingLeft: 12,
                  paddingRight: 12,
                  borderRadius: 6,
                  border: "1px solid transparent",
                  borderColor:
                    selectedAnimalId === a.id ? "#87e8de" : "transparent",
                  marginBottom: 4,
                }}
                onClick={() => setSelectedAnimalId(a.id)}
                actions={[
                  <Tooltip title="Редактировать" key="edit">
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(a);
                      }}
                    />
                  </Tooltip>,
                  <Tooltip
                    title={a.is_archived ? "Восстановить" : "В архив"}
                    key="archive"
                  >
                    <Button
                      type="text"
                      icon={<InboxOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleArchiveToggle(a);
                      }}
                    />
                  </Tooltip>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <Text strong>{a.name}</Text>
                      {a.sex && (
                        <Tag color={a.sex === "ж" ? "magenta" : "blue"}>
                          {a.sex === "ж" ? "♀" : "♂"}
                        </Tag>
                      )}
                      {a.is_archived && <Tag color="default">архив</Tag>}
                    </Space>
                  }
                  description={
                    <Space split={<span style={{ color: "#d9d9d9" }}>·</span>}>
                      <span>Возраст: {formatAge(a.birth_date)}</span>
                      <span>Рожд.: {formatDate(a.birth_date)}</span>
                      {a.diagnoses && (
                        <span style={{ color: "#999" }}>
                          Диагнозы: {a.diagnoses}
                        </span>
                      )}
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>

      {selectedAnimalId && animals && (
        <Text
          type="secondary"
          style={{ display: "block", marginTop: 12, textAlign: "center" }}
        >
          Выбрано для работы в разделах «Вес», «Анализы», «Дашборд»:{" "}
          <Text strong>
            {animals.find((a) => a.id === selectedAnimalId)?.name}
          </Text>
        </Text>
      )}

      <AnimalFormModal
        open={modalOpen}
        animal={editing}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        loading={
          createM.isPending || updateM.isPending || deleteM.isPending
        }
      />
    </AppLayout>
  );
}
