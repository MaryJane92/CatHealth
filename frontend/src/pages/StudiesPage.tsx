/**
 * Исследования:
 * — таблица с сортировкой по дате;
 * — фильтрация по животному и типу;
 * — кнопка «Добавить новое»;
 * — переход к просмотру/редактированию;
 * — удаление с подтверждением.
 */
import { useState, useMemo } from "react";
import {
  Typography,
  Table,
  Select,
  Space,
  Button,
  Popconfirm,
  Tag,
} from "antd";
import {
  FileSearchOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import {
  useStudiesQuery,
  useDeleteStudy,
} from "@/hooks/useStudies";
import { formatDate } from "@/utils/date";
import type { Study } from "@/types";

const { Title } = Typography;

export function StudiesPage() {
  const navigate = useNavigate();
  const [animalFilter, setAnimalFilter] = useState<number | undefined>();
  const [typeFilter, setTypeFilter] = useState<string>("");
  const { data: animals } = useAnimalsQuery(true);

  const params = useMemo(
    () => ({
      animal_id: animalFilter,
      study_type: typeFilter || undefined,
      sort: "performed_at_desc",
    }),
    [animalFilter, typeFilter]
  );

  const { data: studies, isLoading } = useStudiesQuery(params);
  const deleteM = useDeleteStudy();

  const animalName = (id: number) =>
    animals?.find((a) => a.id === id)?.name ?? `#${id}`;

  const typeOptions = useMemo(() => {
    const types = new Set<string>();
    studies?.forEach((s) => {
      if (s.study_type) types.add(s.study_type);
    });
    return [...types].map((t) => ({ value: t, label: t }));
  }, [studies]);

  const columns = [
    {
      title: "Дата выполнения",
      dataIndex: "performed_at",
      key: "performed_at",
      sorter: (a: Study, b: Study) =>
        (a.performed_at ?? "").localeCompare(b.performed_at ?? ""),
      defaultSortOrder: "descend" as const,
      render: (v: string | null) => formatDate(v),
    },
    {
      title: "Дата взятия",
      dataIndex: "collected_at",
      key: "collected_at",
      render: (v: string | null) => formatDate(v),
    },
    {
      title: "Животное",
      dataIndex: "animal_id",
      key: "animal_id",
      render: (id: number) => animalName(id),
      filters: (animals ?? []).map((a) => ({
        text: a.name,
        value: a.id,
      })),
      onFilter: (value: React.Key | boolean, record: Study) =>
        record.animal_id === value,
    },
    {
      title: "Тип",
      dataIndex: "study_type",
      key: "study_type",
      render: (v: string | null) => (v ? <Tag color="cyan">{v}</Tag> : "—"),
    },
    {
      title: "Лаборатория",
      dataIndex: "laboratory",
      key: "laboratory",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Показателей",
      key: "results_count",
      render: (_: unknown, s: Study) => s.metric_results?.length ?? 0,
    },
    {
      title: "",
      key: "actions",
      width: 140,
      render: (_: unknown, s: Study) => (
        <Space>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/studies/${s.id}`)}
          />
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => navigate(`/studies/${s.id}/edit`)}
          />
          <Popconfirm
            title="Удалить исследование?"
            description="Все результаты будут потеряны."
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteM.mutate(s.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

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
          <FileSearchOutlined /> Исследования
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() =>
            navigate(
              animalFilter ? `/studies/new?animal_id=${animalFilter}` : "/studies/new"
            )
          }
        >
          Добавить новое
        </Button>
      </Space>

      <Space style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder="Все животные"
          style={{ width: 200 }}
          value={animalFilter}
          onChange={(v) => setAnimalFilter(v)}
          options={(animals ?? []).map((a) => ({
            value: a.id,
            label: a.name,
          }))}
        />
        <Select
          allowClear
          placeholder="Все типы"
          style={{ width: 200 }}
          value={typeFilter || undefined}
          onChange={(v) => setTypeFilter(v ?? "")}
          options={typeOptions}
        />
      </Space>

      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={studies}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="small"
      />
    </AppLayout>
  );
}
