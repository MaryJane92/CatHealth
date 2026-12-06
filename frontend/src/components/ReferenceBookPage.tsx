/**
 * Универсальная страница справочника (диагностика, инфекции).
 *
 * Реализует таблицу с поиском, сортировкой, фильтром по категории, CRUD и
 * массовый импорт из CSV. Конкретный справочник задаётся через пропсы.
 */
import { useState } from "react";
import {
  Typography,
  Table,
  Button,
  Space,
  Input,
  Modal,
  Form,
  Popconfirm,
  Tag,
  Upload,
  Alert,
  App,
} from "antd";
import type { UploadProps } from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  UploadOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/AppLayout";
import { onMutationError } from "@/utils/error";
import type {
  ReferenceImportResult,
  ReferenceInput,
  ReferenceRecord,
} from "@/types";

const { Title, Text } = Typography;
const { Dragger } = Upload;

export interface ReferenceApi<T extends ReferenceRecord> {
  list: (search?: string) => Promise<T[]>;
  create: (data: ReferenceInput) => Promise<T>;
  update: (id: number, data: Partial<ReferenceInput>) => Promise<T>;
  remove: (id: number) => Promise<unknown>;
  importCsv: (file: File) => Promise<ReferenceImportResult>;
}

export interface ReferenceBookPageProps<T extends ReferenceRecord> {
  title: string;
  icon: React.ReactNode;
  queryKey: readonly string[];
  api: ReferenceApi<T>;
  addLabel: string;
  newTitle: string;
  editTitle: string;
  deleteTitle: string;
  searchPlaceholder: string;
  namePlaceholder: string;
  synonymsPlaceholder: string;
  categoryPlaceholder: string;
  unitPlaceholder: string;
  altUnitsPlaceholder: string;
  csvDescription: string;
}

interface FormValues {
  name: string;
  synonyms?: string;
  category?: string;
  unit?: string;
  alternative_units?: string;
}

export function ReferenceBookPage<T extends ReferenceRecord>({
  title,
  icon,
  queryKey,
  api,
  addLabel,
  newTitle,
  editTitle,
  deleteTitle,
  searchPlaceholder,
  namePlaceholder,
  synonymsPlaceholder,
  categoryPlaceholder,
  unitPlaceholder,
  altUnitsPlaceholder,
  csvDescription,
}: ReferenceBookPageProps<T>) {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvResult, setCsvResult] = useState<ReferenceImportResult | null>(null);
  const [form] = Form.useForm<FormValues>();
  const { message } = App.useApp();
  const qc = useQueryClient();

  const { data: records, isLoading } = useQuery({
    queryKey: [...queryKey, { search }],
    queryFn: () => api.list(search || undefined),
  });

  const createMutation = useMutation({
    mutationFn: (data: ReferenceInput) => api.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      message.success("Запись добавлена");
    },
    onError: (e) => onMutationError(e, "Не удалось создать запись"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: ReferenceInput }) =>
      api.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      message.success("Изменения сохранены");
    },
    onError: (e) => onMutationError(e, "Не удалось сохранить изменения"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey });
      message.success("Запись удалена");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить запись"),
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => api.importCsv(file),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey });
      setCsvResult(res);
    },
    onError: (e) => onMutationError(e, "Не удалось импортировать CSV"),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (record: T) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      synonyms: record.synonyms ?? undefined,
      category: record.category ?? undefined,
      unit: record.unit ?? undefined,
      alternative_units: record.alternative_units ?? undefined,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: values });
    } else {
      createMutation.mutate(values);
    }
    setModalOpen(false);
  };

  const categories: string[] = [
    ...new Set((records ?? []).map((r) => r.category).filter(Boolean) as string[]),
  ];

  const columns = [
    {
      title: "Название",
      dataIndex: "name",
      key: "name",
      sorter: (a: T, b: T) => a.name.localeCompare(b.name, "ru"),
      render: (value: string, record: T) => (
        <div>
          <Text strong>{value}</Text>
          {record.synonyms ? (
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {record.synonyms}
              </Text>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: "Категория",
      dataIndex: "category",
      key: "category",
      width: 240,
      filters: categories.map((c) => ({ text: c, value: c })),
      onFilter: (value: React.Key | boolean, record: T) =>
        record.category === value,
      render: (value: string | null) =>
        value ? <Tag color="cyan">{value}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: "Единица",
      dataIndex: "unit",
      key: "unit",
      width: 140,
      render: (value: string | null) => value || <Text type="secondary">—</Text>,
    },
    {
      title: "Действия",
      key: "actions",
      width: 120,
      render: (_: unknown, record: T) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => openEdit(record)}
          />
          <Popconfirm
            title={deleteTitle}
            okText="Удалить"
            cancelText="Отмена"
            onConfirm={() => deleteMutation.mutate(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const uploadProps: UploadProps = {
    accept: ".csv,.txt",
    showUploadList: false,
    beforeUpload: (file) => {
      setCsvResult(null);
      importMutation.mutate(file);
      return false;
    },
  };

  return (
    <AppLayout>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <Title level={3} style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
          {icon} {title}
        </Title>
        <Space>
          <Button icon={<UploadOutlined />} onClick={() => setCsvOpen(true)}>
            Импорт CSV
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            {addLabel}
          </Button>
        </Space>
      </div>

      <Input
        prefix={<SearchOutlined />}
        placeholder={searchPlaceholder}
        allowClear
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 16, maxWidth: 480 }}
      />

      <Table<T>
        rowKey="id"
        loading={isLoading}
        dataSource={records}
        columns={columns}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
      />

      {/* Модальное окно добавления / редактирования */}
      <Modal
        title={editing ? editTitle : newTitle}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okText="Сохранить"
        cancelText="Отмена"
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Название"
            rules={[{ required: true, message: "Укажите название" }]}
          >
            <Input placeholder={namePlaceholder} />
          </Form.Item>
          <Form.Item name="synonyms" label="Синонимы (через запятую)">
            <Input.TextArea
              rows={2}
              placeholder={synonymsPlaceholder}
            />
          </Form.Item>
          <Form.Item name="category" label="Категория">
            <Input placeholder={categoryPlaceholder} />
          </Form.Item>
          <Form.Item name="unit" label="Единица измерения">
            <Input placeholder={unitPlaceholder} />
          </Form.Item>
          <Form.Item name="alternative_units" label="Альтернативные единицы">
            <Input placeholder={altUnitsPlaceholder} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно импорта CSV */}
      <Modal
        title="Импорт из CSV"
        open={csvOpen}
        footer={null}
        onCancel={() => {
          setCsvOpen(false);
          setCsvResult(null);
        }}
      >
        <Dragger {...uploadProps} disabled={importMutation.isPending}>
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">Нажмите или перетащите файл CSV</p>
          <p className="ant-upload-hint">{csvDescription}</p>
        </Dragger>

        {importMutation.isPending ? (
          <Alert style={{ marginTop: 16 }} type="info" message="Импорт…" />
        ) : null}

        {csvResult ? (
          <div style={{ marginTop: 16 }}>
            <Alert
              type="success"
              message={`Импорт завершён: создано ${csvResult.created}, пропущено ${csvResult.skipped}`}
              showIcon
            />
            {csvResult.errors.length > 0 ? (
              <Alert
                style={{ marginTop: 8 }}
                type="warning"
                message="Ошибки"
                description={
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {csvResult.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                }
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
    </AppLayout>
  );
}
