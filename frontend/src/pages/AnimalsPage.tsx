/**
 * Страница животных:
 * — список с переключением (для контекста выбранного животного);
 * — форма создания/редактирования;
 * — архивирование (мягкое удаление);
 * — переключатель «показывать архив».
 */
import { useState } from "react";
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
  RightOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();

  const { data: animals, isLoading } = useAnimalsQuery(showArchived);
  const createM = useCreateAnimal();
  const updateM = useUpdateAnimal();
  const archiveM = useArchiveAnimal();
  const deleteM = useDeleteAnimal();

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (a: Animal) => {
    setEditing(a);
    setModalOpen(true);
  };

  const openAnimal = (a: Animal) => {
    setSelectedAnimalId(a.id);
    navigate(`/animals/${a.id}`);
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

  const handleDeleteAnimal = (a: Animal) => {
    modal.confirm({
      title: "Удалить карточку безвозвратно?",
      content: `Животное «${a.name}» будет удалено вместе со всеми данными.`,
      okText: "Удалить",
      cancelText: "Отмена",
      okButtonProps: { danger: true },
      onOk: () => {
        if (selectedAnimalId === a.id) setSelectedAnimalId(null);
        setModalOpen(false);
        deleteM.mutate(a.id);
      },
    });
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
                onClick={() => openAnimal(a)}
                actions={[
                  <Tooltip title="Открыть" key="open">
                    <Button
                      type="text"
                      icon={<RightOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        openAnimal(a);
                      }}
                    />
                  </Tooltip>,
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
          Нажмите на карточку, чтобы открыть страницу животного.
        </Text>
      )}

      <AnimalFormModal
        open={modalOpen}
        animal={editing}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        onDelete={handleDeleteAnimal}
        loading={
          createM.isPending || updateM.isPending || deleteM.isPending
        }
      />
    </AppLayout>
  );
}
