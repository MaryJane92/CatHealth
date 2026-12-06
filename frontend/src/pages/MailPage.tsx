/**
 * Модуль Яндекс Почты:
 * — кнопка «Проверить почту»;
 * — список найденных писем с вложениями;
 * — сопоставление документов с животными;
 * — предварительный просмотр распознанных данных (как в импорте);
 * — сохранение после подтверждения;
 * — индикация уже обработанных писем.
 */
import { useState } from "react";
import {
  Typography,
  Button,
  List,
  Space,
  Tag,
  Spin,
  Empty,
  Card,
  Modal,
  App,
} from "antd";
import {
  MailOutlined,
  ReloadOutlined,
  PaperClipOutlined,
  CheckCircleOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import { AppLayout } from "@/components/AppLayout";
import { ImportPreviewEditor } from "@/components/ImportPreviewEditor";
import {
  useMailCheck,
  useMailPreview,
  useConfirmMailImport,
  useMailProcessed,
} from "@/hooks/useMail";
import { formatDate } from "@/utils/date";
import type { ImportPreview, MailMessage } from "@/types";

const { Title, Text } = Typography;

export function MailPage() {
  const checkM = useMailCheck();
  const previewM = useMailPreview();
  const confirmM = useConfirmMailImport();
  const { data: processed } = useMailProcessed();
  const { message } = App.useApp();

  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [currentUid, setCurrentUid] = useState<number | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleCheck = () => {
    checkM.mutate(undefined, {
      onSuccess: (data) => {
        setMessages(data.messages);
        if (data.total === 0) {
          message.info("Нет новых писем с вложениями");
        }
      },
    });
  };

  const handlePreview = (uid: number, filename: string) => {
    setCurrentUid(uid);
    previewM.mutate(
      { uid, filename },
      {
        onSuccess: (data) => {
          setPreview(data);
          setPreviewOpen(true);
        },
      }
    );
  };

  const handleSave = () => {
    if (!preview || currentUid === null) return;
    if (!preview.animal_id) {
      message.warning("Выберите животное перед сохранением");
      return;
    }
    confirmM.mutate(
      { preview, uid: currentUid },
      {
        onSuccess: () => {
          setPreviewOpen(false);
          setPreview(null);
          setCurrentUid(null);
        },
      }
    );
  };

  const processedUids = new Set(processed?.uids ?? []);

  return (
    <AppLayout>
      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Title level={3} style={{ margin: 0 }}>
          <MailOutlined /> Яндекс.Почта
        </Title>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={handleCheck}
          loading={checkM.isPending}
        >
          Проверить почту
        </Button>
      </Space>

      {checkM.isPending && messages.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40 }}>
          <Spin tip="Проверка почты…" />
        </div>
      ) : messages.length === 0 ? (
        <Empty description="Нажмите «Проверить почту» для поиска писем с вложениями" />
      ) : (
        <List
          dataSource={messages}
          renderItem={(msg) => {
            const isProcessed = processedUids.has(msg.uid);
            return (
              <Card size="small" style={{ marginBottom: 8 }}>
                <Space
                  style={{ justifyContent: "space-between", width: "100%" }}
                >
                  <div style={{ flex: 1 }}>
                    <Space>
                      <Text strong>{msg.subject || "(без темы)"}</Text>
                      {isProcessed && (
                        <Tag icon={<CheckCircleOutlined />} color="success">
                          обработано
                        </Tag>
                      )}
                    </Space>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {msg.from} · {formatDate(msg.date)}
                    </Text>
                    <div style={{ marginTop: 8 }}>
                      {msg.attachments.map((att) => (
                        <Tag
                          key={att.filename}
                          icon={<PaperClipOutlined />}
                          style={{ marginBottom: 4 }}
                        >
                          {att.filename} ({(att.size / 1024).toFixed(0)} КБ)
                          {!isProcessed && (
                            <Button
                              type="link"
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() =>
                                handlePreview(msg.uid, att.filename)
                              }
                              style={{ marginLeft: 8, padding: 0 }}
                            >
                              Распознать
                            </Button>
                          )}
                        </Tag>
                      ))}
                    </div>
                  </div>
                </Space>
              </Card>
            );
          }}
        />
      )}

      {/* Предпросмотр распознанных данных */}
      <Modal
        open={previewOpen}
        title={
          preview ? `Распознавание: ${preview.source_filename}` : "Распознавание"
        }
        onCancel={() => setPreviewOpen(false)}
        width={800}
        footer={
          preview ? (
            <Space>
              <Button onClick={() => setPreviewOpen(false)}>Отмена</Button>
              <Button
                type="primary"
                onClick={handleSave}
                loading={confirmM.isPending}
              >
                Сохранить
              </Button>
            </Space>
          ) : null
        }
        destroyOnClose
      >
        {previewM.isPending ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <Spin tip="Распознавание…" />
          </div>
        ) : preview ? (
          <ImportPreviewEditor preview={preview} onChange={setPreview} />
        ) : (
          <Empty />
        )}
      </Modal>
    </AppLayout>
  );
}
