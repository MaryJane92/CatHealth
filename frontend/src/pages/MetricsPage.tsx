/**
 * Справочник показателей:
 * — таблица с поиском;
 * — CRUD: название, синонимы, категория, единица, альтернативные единицы;
 * — добавление собственных показателей.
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
  AppstoreOutlined,
  SearchOutlined,
  UploadOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { AppLayout } from "@/components/AppLayout";
import {
  useMetricsQuery,
  useCreateMetric,
  useUpdateMetric,
  useDeleteMetric,
  useImportMetricsCsv,
} from "@/hooks/useMetrics";
import type { Metric, MetricImportResult } from "@/types";

const { Title, Text } = Typography;
const { Dragger } = Upload;

interface FormValues {
  name: string;
  synonyms?: string;
  category?: string;
  unit?: string;
  alternative_units?: string;
}

export function MetricsPage() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Metric | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvResult, setCsvResult] = useState<MetricImportResult | null>(null);
  const [form] = Form.useForm<FormValues>();
  const { message } = App.useApp();

  const { data: metrics, isLoading } = useMetricsQuery(search || undefined);
  const createM = useCreateMetric();
  const updateM = useUpdateMetric();
  const deleteM = useDeleteMetric();
  const importCsvM = useImportMetricsCsv();

  const csvProps: UploadProps = {
    accept: ".csv",
    multiple: false,
    showUploadList: false,
    beforeUpload: (file) => {
      const isCsv = file.name.toLowerCase().endsWith(".csv");
      if (!isCsv) {
        message.error("Поддерживаются только CSV-файлы");
        return Upload.LIST_IGNORE;
      }
      setCsvResult(null);
      importCsvM.mutate(file, {
        onSuccess: (res) => setCsvResult(res),
      });
      return false;
    },
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (m: Metric) => {
    setEditing(m);
    form.setFieldsValue({
      name: m.name,
      synonyms: m.synonyms ?? "",
      category: m.category ?? "",
      unit: m.unit ?? "",
      alternative_units: m.alternative_units ?? "",
    });
    setModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      const payload = {
        name: values.name,
        synonyms: values.synonyms || null,
        category: values.category || null,
        unit: values.unit || null,
        alternative_units: values.alternative_units || null,
      };
      if (editing) {
        updateM.mutate(
          { id: editing.id, data: payload },
          { onSuccess: () => setModalOpen(false) }
        );
      } else {
        createM.mutate(payload, {
          onSuccess: () => setModalOpen(false),
        });
      }
    });
  };

  const columns = [
    {
      title: "Название",
      dataIndex: "name",
      key: "name",
      sorter: (a: Metric, b: Metric) => a.name.localeCompare(b.name),
      render: (v: string) => <strong>{v}</strong>,
    },
    {
      title: "Синонимы",
      dataIndex: "synonyms",
      key: "synonyms",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Категория",
      dataIndex: "category",
      key: "category",
      filters: [
        ...new Set(metrics?.map((m) => m.category).filter(Boolean) as string[]),
      ].map((c) => ({ text: c, value: c })),
      onFilter: (value: React.Key | boolean, record: Metric) =>
        record.category === value,
      render: (v: string | null) =>
        v ? <Tag color="cyan">{v}</Tag> : "—",
    },
    {
      title: "Единица",
      dataIndex: "unit",
      key: "unit",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Альт. единицы",
      dataIndex: "alternative_units",
      key: "alternative_units",
      render: (v: string | null) => v || "—",
    },
    {
      title: "",
      key: "actions",
      width: 100,
      render: (_: unknown, m: Metric) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => openEdit(m)}
          />
          <Popconfirm
            title="Удалить показатель?"
            description="Удаление возможно, только если показатель не используется в результатах исследований."
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteM.mutate(m.id)}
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
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Title level={3} style={{ margin: 0 }}>
          <AppstoreOutlined /> Справочник показателей
        </Title>
        <Space>
          <Button
            icon={<UploadOutlined />}
            onClick={() => {
              setCsvResult(null);
              setCsvOpen(true);
            }}
          >
            Импорт CSV
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Добавить показатель
          </Button>
        </Space>
      </Space>

      <Input
        placeholder="Поиск по названию, синонимам, категории…"
        prefix={<SearchOutlined />}
        allowClear
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 16 }}
      />

      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={metrics}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="small"
      />

      <Modal
        open={modalOpen}
        title={editing ? "Редактировать показатель" : "Новый показатель"}
        okText={editing ? "Сохранить" : "Добавить"}
        cancelText="Отмена"
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={createM.isPending || updateM.isPending}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="Название"
            rules={[{ required: true, message: "Введите название" }]}
          >
            <Input placeholder="АЛТ, Глюкоза…" />
          </Form.Item>
          <Form.Item name="synonyms" label="Синонимы">
            <Input.TextArea
              rows={2}
              placeholder="АЛАТ, аланинаминотрансфераза…"
            />
          </Form.Item>
          <Form.Item name="category" label="Категория">
            <Input placeholder="Биохимия, ОАК, ОАМ…" />
          </Form.Item>
          <Form.Item name="unit" label="Единица измерения">
            <Input placeholder="Ед/л, ммоль/л, г/л…" />
          </Form.Item>
          <Form.Item name="alternative_units" label="Альтернативные единицы">
            <Input.TextArea rows={2} placeholder="U/L, mg/dL…" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={csvOpen}
        title="Импорт показателей из CSV"
        footer={null}
        onCancel={() => setCsvOpen(false)}
      >
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          <Text type="secondary">
            Колонки (с заголовком или в порядке следования):{" "}
            <Text code>название</Text>, <Text code>синонимы</Text>,{" "}
            <Text code>категория</Text>, <Text code>единица</Text>,{" "}
            <Text code>альт. единицы</Text>. Разделитель — точка с запятой
            или запятая. Дубликаты названий пропускаются.
          </Text>

          <Dragger {...csvProps} disabled={importCsvM.isPending}>
            {importCsvM.isPending ? (
              <div style={{ padding: 16 }}>
                <Text>Импорт…</Text>
              </div>
            ) : (
              <>
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">
                  Перетащите CSV-файл сюда или нажмите для выбора
                </p>
              </>
            )}
          </Dragger>

          {csvResult && (
            <Alert
              type={csvResult.errors.length > 0 ? "warning" : "success"}
              showIcon
              message={`Создано: ${csvResult.created}, пропущено (дубликаты): ${csvResult.skipped}`}
              description={
                csvResult.errors.length > 0 ? (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {csvResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                ) : undefined
              }
            />
          )}
        </Space>
      </Modal>
    </AppLayout>
  );
}
