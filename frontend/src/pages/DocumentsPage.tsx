/**
 * Архив документов для каждого животного:
 * — список документов с фильтрацией по животному;
 * — просмотр PDF и изображений внутри приложения (встроенный просмотрщик);
 * — метаданные: дата исследования, тип документа, дата добавления, связь с исследованием;
 * — удаление с подтверждением;
 * — экспорт результатов в CSV.
 */
import { useState } from "react";
import {
  Typography,
  Table,
  Select,
  Space,
  Button,
  Popconfirm,
  Tag,
  Modal,
  Empty,
  Tooltip,
  Card,
} from "antd";
import {
  FolderOpenOutlined,
  EyeOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  FileImageOutlined,
  ExportOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import { useDocumentsQuery, useDeleteDocument } from "@/hooks/useDocuments";
import { studiesApi } from "@/api/studies";
import { formatDate } from "@/utils/date";
import type { Document } from "@/types";

const { Title, Text } = Typography;

function isImage(filename: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp)$/i.test(filename);
}

function isPdf(filename: string): boolean {
  return /\.pdf$/i.test(filename);
}

function fileUrl(docId: number): string {
  // Файлы отдаются backend через API (прокси Vite /api → backend)
  return `/api/documents/${docId}/file`;
}

export function DocumentsPage() {
  const navigate = useNavigate();
  const [animalFilter, setAnimalFilter] = useState<number | undefined>();
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);

  const { data: animals } = useAnimalsQuery(true);
  const { data: documents, isLoading } = useDocumentsQuery({
    animal_id: animalFilter,
  });
  const deleteM = useDeleteDocument();

  // Для экспорта CSV
  const exportParams = animalFilter ? { animal_id: animalFilter } : undefined;

  const handleExportCsv = async () => {
    try {
      const blob = await studiesApi.exportCsv(exportParams);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `results_${formatDate(new Date().toISOString()).replace(
        /\./g,
        ""
      )}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // fallback: не удалось
    }
  };

  const animalName = (id: number) =>
    animals?.find((a) => a.id === id)?.name ?? `#${id}`;

  const columns = [
    {
      title: "Документ",
      dataIndex: "filename",
      key: "filename",
      render: (v: string) => (
        <Space>
          {isPdf(v) ? <FilePdfOutlined /> : <FileImageOutlined />}
          <Text style={{ fontSize: 13 }}>{v}</Text>
        </Space>
      ),
    },
    {
      title: "Животное",
      dataIndex: "animal_id",
      key: "animal_id",
      render: (id: number) => animalName(id),
    },
    {
      title: "Дата исследования",
      dataIndex: "study_date",
      key: "study_date",
      render: (v: string | null) => formatDate(v),
    },
    {
      title: "Тип документа",
      dataIndex: "document_type",
      key: "document_type",
      render: (v: string | null) => (v ? <Tag>{v}</Tag> : "—"),
    },
    {
      title: "Связь с исследованием",
      key: "study_link",
      render: (_: unknown, d: Document) =>
        d.study_id ? (
          <Button
            type="link"
            size="small"
            style={{ padding: 0 }}
            onClick={() => navigate(`/studies/${d.study_id}`)}
          >
            #{d.study_id}
          </Button>
        ) : (
          "—"
        ),
    },
    {
      title: "Дата добавления",
      dataIndex: "created_at",
      key: "created_at",
      render: (v: string | null) => formatDate(v),
    },
    {
      title: "",
      key: "actions",
      width: 100,
      render: (_: unknown, d: Document) => (
        <Space>
          <Tooltip title="Просмотр">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => setPreviewDoc(d)}
            />
          </Tooltip>
          <Popconfirm
            title="Удалить документ?"
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteM.mutate(d.id)}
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
          <FolderOpenOutlined /> Архив документов
        </Title>
        <Button
          icon={<ExportOutlined />}
          onClick={handleExportCsv}
          title="Экспорт результатов в CSV"
        >
          Экспорт CSV
        </Button>
      </Space>

      <Select
        allowClear
        placeholder="Все животные"
        style={{ width: 220, marginBottom: 16 }}
        value={animalFilter}
        onChange={(v) => setAnimalFilter(v)}
        options={(animals ?? []).map((a) => ({ value: a.id, label: a.name }))}
      />

      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={documents}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="small"
        locale={{ emptyText: <Empty description="Нет документов" /> }}
      />

      {/* Встроенный просмотрщик */}
      <Modal
        open={!!previewDoc}
        title={previewDoc?.filename}
        onCancel={() => setPreviewDoc(null)}
        footer={null}
        width={800}
        destroyOnClose
      >
        {previewDoc && (
          <div style={{ textAlign: "center" }}>
            {isImage(previewDoc.filename) && (
              <img
                src={fileUrl(previewDoc.id)}
                alt={previewDoc.filename}
                style={{ maxWidth: "100%", maxHeight: "70vh" }}
              />
            )}
            {isPdf(previewDoc.filename) && (
              <iframe
                src={fileUrl(previewDoc.id)}
                title={previewDoc.filename}
                style={{ width: "100%", height: "70vh", border: "none" }}
              />
            )}
            {!isImage(previewDoc.filename) && !isPdf(previewDoc.filename) && (
              <Card>
                <Text>Тип файла не поддерживается для предпросмотра.</Text>
                <br />
                <Button
                  type="link"
                  href={fileUrl(previewDoc.id)}
                  download
                >
                  Скачать
                </Button>
              </Card>
            )}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
