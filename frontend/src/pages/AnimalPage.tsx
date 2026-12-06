/**
 * Карточка животного (отдельная страница) с вкладками:
 * — Дашборд (графики показателей);
 * — Исследования (список, добавление, импорт);
 * — Документы (архив документов).
 */
import { useEffect, useState } from "react";
import {
  Typography,
  Tabs,
  Tag,
  Space,
  Button,
  Spin,
  Empty,
  App,
} from "antd";
import {
  ArrowLeftOutlined,
  EditOutlined,
  DashboardOutlined,
  LineChartOutlined,
  ExperimentOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { AnimalFormModal } from "@/components/AnimalFormModal";
import { AnimalDashboard } from "@/components/AnimalDashboard";
import { AnimalWeight } from "@/components/AnimalWeight";
import { AnimalStudies } from "@/components/AnimalStudies";
import { AnimalDocuments } from "@/components/AnimalDocuments";
import {
  useAnimalQuery,
  useUpdateAnimal,
  useDeleteAnimal,
} from "@/hooks/useAnimals";
import { useSelectedAnimal } from "@/hooks/useSelectedAnimal";
import { formatDate, formatAge } from "@/utils/date";

const { Title, Text } = Typography;

export function AnimalPage() {
  const { id } = useParams();
  const animalId = id ? Number(id) : null;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") ?? "dashboard";
  const { modal } = App.useApp();
  const { setSelectedAnimalId } = useSelectedAnimal();

  const [editOpen, setEditOpen] = useState(false);

  const { data: animal, isLoading } = useAnimalQuery(animalId);
  const updateM = useUpdateAnimal();
  const deleteM = useDeleteAnimal();

  useEffect(() => {
    if (animalId) setSelectedAnimalId(animalId);
  }, [animalId, setSelectedAnimalId]);

  if (isLoading) {
    return (
      <AppLayout>
        <div style={{ textAlign: "center", padding: 60 }}>
          <Spin />
        </div>
      </AppLayout>
    );
  }

  if (!animal) {
    return (
      <AppLayout>
        <Empty description="Животное не найдено" />
        <Button onClick={() => navigate("/animals")} style={{ marginTop: 16 }}>
          К списку животных
        </Button>
      </AppLayout>
    );
  }

  const handleSubmit = (values: {
    name: string;
    birth_date: string | null;
    sex: "м" | "ж" | null;
    diagnoses: string | null;
  }) => {
    updateM.mutate(
      { id: animal.id, data: values },
      { onSuccess: () => setEditOpen(false) }
    );
  };

  const handleDelete = () => {
    modal.confirm({
      title: "Удалить животное?",
      content: `Карточка «${animal.name}» и все связанные данные будут удалены безвозвратно.`,
      okText: "Удалить",
      cancelText: "Отмена",
      okButtonProps: { danger: true },
      onOk: () =>
        deleteM.mutate(animal.id, {
          onSuccess: () => navigate("/animals"),
        }),
    });
  };

  return (
    <AppLayout>
      <div style={{ marginBottom: 24 }}>
        <div style={{ marginBottom: 16 }}>
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate("/animals")}
            >
              К списку
            </Button>
            <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
              Редактировать
            </Button>
          </Space>
        </div>

        <Title level={3} style={{ marginTop: 0, marginBottom: 8 }}>
          {animal.name}
          {animal.is_archived && <Tag color="default">архив</Tag>}
        </Title>

        <Space direction="vertical" size={2}>
          <Text type="secondary">
            Пол:{" "}
            {animal.sex === "ж"
              ? "♀ женский"
              : animal.sex === "м"
                ? "♂ мужской"
                : "не указан"}
          </Text>
          <Text type="secondary">
            Возраст: {formatAge(animal.birth_date)}
          </Text>
          <Text type="secondary">
            Дата рождения: {formatDate(animal.birth_date)}
          </Text>
          {animal.diagnoses && (
            <Text type="secondary">Диагнозы: {animal.diagnoses}</Text>
          )}
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={(key) =>
          setSearchParams(key === "dashboard" ? {} : { tab: key })
        }
        items={[
          {
            key: "dashboard",
            label: (
              <span>
                <DashboardOutlined /> Дашборд
              </span>
            ),
            children: <AnimalDashboard animalId={animal.id} />,
          },
          {
            key: "weight",
            label: (
              <span>
                <LineChartOutlined /> Вес
              </span>
            ),
            children: <AnimalWeight animalId={animal.id} />,
          },
          {
            key: "studies",
            label: (
              <span>
                <ExperimentOutlined /> Исследования
              </span>
            ),
            children: <AnimalStudies animalId={animal.id} />,
          },
          {
            key: "documents",
            label: (
              <span>
                <FolderOpenOutlined /> Документы
              </span>
            ),
            children: <AnimalDocuments animalId={animal.id} />,
          },
        ]}
      />

      <AnimalFormModal
        open={editOpen}
        animal={animal}
        onCancel={() => setEditOpen(false)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        loading={updateM.isPending || deleteM.isPending}
      />
    </AppLayout>
  );
}
