/**
 * Вкладка «Документы» в карточке животного:
 * — список документов животного;
 * — встроенный просмотрщик PDF/изображений;
 * — экспорт результатов в CSV.
 */
import { useState } from "react";
import {
  Typography,
  Table,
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
  EyeOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  FileImageOutlined,
  ExportOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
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

function fileUrl(filename: string): string {
  return `/uploads/${filename}`;
}

interface Props {
  animalId: number;
}

export function AnimalDocuments({ animalId }: Props) {
  const navigate = useNavigate();
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);

  const { data: documents, isLoading } = useDocumentsQuery({
    animal_id: animalId,
  });
  const deleteM = useDeleteDocument();

  const handleExportCsv = async () => {
    try {
      const blob = await studiesApi.exportCsv({ animal_id: animalId });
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
      // ignore
    }
  };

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
    <div>
      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Title level={5} style={{ margin: 0 }}>
          Документы
        </Title>
        <Button icon={<ExportOutlined />} onClick={handleExportCsv}>
          Экспорт CSV
        </Button>
      </Space>

      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={documents}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="small"
        locale={{ emptyText: <Empty description="Нет документов" /> }}
      />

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
                src={fileUrl(previewDoc.filename)}
                alt={previewDoc.filename}
                style={{ maxWidth: "100%", maxHeight: "70vh" }}
              />
            )}
            {isPdf(previewDoc.filename) && (
              <iframe
                src={fileUrl(previewDoc.filename)}
                title={previewDoc.filename}
                style={{ width: "100%", height: "70vh", border: "none" }}
              />
            )}
            {!isImage(previewDoc.filename) && !isPdf(previewDoc.filename) && (
              <Card>
                <Text>Тип файла не поддерживается для предпросмотра.</Text>
                <br />
                <Button type="link" href={fileUrl(previewDoc.filename)} download>
                  Скачать
                </Button>
              </Card>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
