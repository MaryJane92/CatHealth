/**
 * Импорт PDF и изображений:
 * — drag-and-drop или кнопка выбора файла;
 * — поддержка PDF и изображений (jpg, png);
 * — предварительный просмотр распознавания (редактируемая таблица);
 * — подсветка полей с низкой уверенностью;
 * — выбор животного;
 * — подтверждение импорта — кнопка «Сохранить».
 */
import { useState } from "react";
import {
  Typography,
  Upload,
  Card,
  Button,
  Space,
  Empty,
  Spin,
  App,
  Tag,
  Collapse,
  Table,
} from "antd";
import {
  CloudUploadOutlined,
  InboxOutlined,
  SaveOutlined,
  FileOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import { AppLayout } from "@/components/AppLayout";
import { ImportPreviewEditor } from "@/components/ImportPreviewEditor";
import {
  useUploadForPreview,
  useConfirmImport,
  useImportHistory,
} from "@/hooks/useImport";
import { formatDate } from "@/utils/date";
import type { ImportPreview } from "@/types";

const { Title, Text } = Typography;
const { Dragger } = Upload;

const ACCEPTED = ".pdf,.jpg,.jpeg,.png";

export function ImportPage() {
  const uploadM = useUploadForPreview();
  const confirmM = useConfirmImport();
  const { data: history, isLoading: historyLoading } = useImportHistory();
  const { message } = App.useApp();

  const [preview, setPreview] = useState<ImportPreview | null>(null);

  const draggerProps: UploadProps = {
    accept: ACCEPTED,
    multiple: false,
    showUploadList: false,
    beforeUpload: (file) => {
      // Проверка типа
      const isValid =
        file.type === "application/pdf" ||
        file.type === "image/jpeg" ||
        file.type === "image/png" ||
        file.name.toLowerCase().endsWith(".pdf") ||
        /\.(jpg|jpeg|png)$/i.test(file.name);
      if (!isValid) {
        message.error("Поддерживаются только PDF, JPG, PNG");
        return Upload.LIST_IGNORE;
      }
      uploadM.mutate(file, {
        onSuccess: (data) => setPreview(data),
      });
      return false; // предотвращаем автоматическую загрузку
    },
  };

  const handleSave = () => {
    if (!preview) return;
    if (!preview.animal_id) {
      message.warning("Выберите животное перед сохранением");
      return;
    }
    confirmM.mutate(preview, {
      onSuccess: () => setPreview(null),
    });
  };

  return (
    <AppLayout>
      <Title level={3} style={{ marginBottom: 16 }}>
        <CloudUploadOutlined /> Импорт документов
      </Title>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Dragger {...draggerProps} disabled={uploadM.isPending}>
          {uploadM.isPending ? (
            <div style={{ padding: 20 }}>
              <Spin>
                <Text>Распознавание…</Text>
              </Spin>
            </div>
          ) : (
            <>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                Перетащите файл сюда или нажмите для выбора
              </p>
              <p className="ant-upload-hint">
                Поддерживаются PDF, JPG, PNG
              </p>
            </>
          )}
        </Dragger>
      </Card>

      {preview && (
        <Card
          size="small"
          title={
            <Space>
              <FileOutlined />
              <Text strong>{preview.source_filename}</Text>
            </Space>
          }
          extra={
            <Space>
              <Button onClick={() => setPreview(null)}>Отмена</Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={confirmM.isPending}
                onClick={handleSave}
              >
                Сохранить
              </Button>
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          <ImportPreviewEditor preview={preview} onChange={setPreview} />
        </Card>
      )}

      {!preview && !uploadM.isPending && (
        <Empty
          description="Загрузите документ для распознавания"
          style={{ padding: 40 }}
        />
      )}

      {/* История импорта */}
      <Collapse
        items={[
          {
            key: "history",
            label: "История импорта",
            children: (
              <Table
                rowKey="id"
                loading={historyLoading}
                dataSource={history ?? []}
                size="small"
                pagination={false}
                columns={[
                  {
                    title: "Файл",
                    dataIndex: "filename",
                    key: "filename",
                    render: (v: string) => (
                      <Space>
                        <FileOutlined />
                        {v}
                      </Space>
                    ),
                  },
                  {
                    title: "Статус",
                    dataIndex: "status",
                    key: "status",
                    render: (v: string | null) =>
                      v ? (
                        <Tag color={v === "ok" ? "green" : "orange"}>
                          {v}
                        </Tag>
                      ) : (
                        "—"
                      ),
                  },
                  {
                    title: "Дата",
                    dataIndex: "imported_at",
                    key: "imported_at",
                    render: (v: string | null) => formatDate(v),
                  },
                  {
                    title: "Сообщение",
                    dataIndex: "message",
                    key: "message",
                    render: (v: string | null) => v || "—",
                  },
                ]}
              />
            ),
          },
        ]}
        style={{ marginTop: 16 }}
      />
    </AppLayout>
  );
}
