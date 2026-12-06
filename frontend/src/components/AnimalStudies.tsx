/**
 * Вкладка «Исследования» в карточке животного:
 * — кнопка «Добавить новое» (переход на страницу ввода нового исследования);
 * — импорт результатов из PDF/изображений;
 * — таблица исследований животного с просмотром/редактированием/удалением.
 */
import { useState } from "react";
import {
  Typography,
  Table,
  Space,
  Button,
  Popconfirm,
  Tag,
  Card,
  Empty,
  Spin,
  Upload,
  Collapse,
  App,
  Divider,
} from "antd";
import {
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  InboxOutlined,
  SaveOutlined,
  FileOutlined,
  CloudUploadOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import { useNavigate } from "react-router-dom";
import { ImportPreviewEditor } from "@/components/ImportPreviewEditor";
import { FilePickerButton } from "@/components/FilePickerButton";
import { useStudiesQuery, useDeleteStudy } from "@/hooks/useStudies";
import {
  useUploadForPreview,
  useUploadAttachments,
  useConfirmImport,
  useImportHistory,
} from "@/hooks/useImport";
import { formatDate } from "@/utils/date";
import type { Study, ImportPreview } from "@/types";

const { Title, Text } = Typography;
const { Dragger } = Upload;

const ACCEPTED = ".pdf,.jpg,.jpeg,.png";

interface Props {
  animalId: number;
}

export function AnimalStudies({ animalId }: Props) {
  const navigate = useNavigate();
  const { message } = App.useApp();

  const { data: studies, isLoading } = useStudiesQuery({
    animal_id: animalId,
    sort: "performed_at_desc",
  });
  const deleteM = useDeleteStudy();

  const uploadM = useUploadForPreview();
  const attachM = useUploadAttachments();
  const confirmM = useConfirmImport();
  const { data: history, isLoading: historyLoading } = useImportHistory();

  const [preview, setPreview] = useState<ImportPreview | null>(null);

  const draggerProps: UploadProps = {
    accept: ACCEPTED,
    multiple: false,
    showUploadList: false,
    beforeUpload: (file) => {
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
        onSuccess: (data) =>
          setPreview({ ...data, animal_id: data.animal_id ?? animalId }),
      });
      return false;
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
    <div>
      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Title level={5} style={{ margin: 0 }}>
          Исследования
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate(`/studies/new?animal_id=${animalId}`)}
        >
          Добавить новое
        </Button>
      </Space>

      {/* Импорт результатов */}
      <Card
        size="small"
        title={
          <Space>
            <CloudUploadOutlined />
            <Text>Импорт результатов из документа</Text>
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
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
              <p className="ant-upload-hint">Поддерживаются PDF, JPG, PNG</p>
            </>
          )}
        </Dragger>

        {preview && (
          <Card
            size="small"
            style={{ marginTop: 16 }}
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
          >
            <ImportPreviewEditor
              preview={preview}
              onChange={setPreview}
              fixedAnimalId={animalId}
            />

            <Divider style={{ margin: "16px 0 8px" }} />

            <Space direction="vertical" style={{ width: "100%" }} size={8}>
              <Space wrap>
                <Text strong>
                  Прикреплённые файлы (скриншоты/фото)
                </Text>
                <FilePickerButton
                  accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp,.webp"
                  multiple
                  loading={attachM.isPending}
                  onFiles={(files) =>
                    attachM.mutate(files, {
                      onSuccess: (added) =>
                        setPreview((p) =>
                          p
                            ? {
                                ...p,
                                attachments: [
                                  ...(p.attachments ?? []),
                                  ...added,
                                ],
                              }
                            : p,
                        ),
                    })
                  }
                >
                  Добавить файлы
                </FilePickerButton>
              </Space>

              {(preview.attachments ?? []).length > 0 && (
                <Space wrap>
                  {(preview.attachments ?? []).map((att) => (
                    <Tag
                      key={att.temp_name}
                      closable
                      onClose={() =>
                        setPreview((p) =>
                          p
                            ? {
                                ...p,
                                attachments: (p.attachments ?? []).filter(
                                  (a) => a.temp_name !== att.temp_name,
                                ),
                              }
                            : p,
                        )
                      }
                      icon={<FileOutlined />}
                    >
                      {att.filename}
                    </Tag>
                  ))}
                </Space>
              )}
            </Space>
          </Card>
        )}
      </Card>

      {/* Таблица исследований */}
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={studies}
        columns={columns}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        size="small"
        locale={{
          emptyText: (
            <Empty description="Нет исследований. Добавьте новое или импортируйте документ." />
          ),
        }}
      />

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
                        <Tag color={v === "ok" ? "green" : "orange"}>{v}</Tag>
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
    </div>
  );
}
