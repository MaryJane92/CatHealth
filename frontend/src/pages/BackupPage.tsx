/**
 * Резервное копирование:
 * — создание резервной копии (БД + файлы);
 * — восстановление из резервной копии.
 */
import {
  Typography,
  Table,
  Button,
  Space,
  Popconfirm,
  Card,
  Empty,
} from "antd";
import {
  DatabaseOutlined,
  DownloadOutlined,
  UploadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { AppLayout } from "@/components/AppLayout";
import {
  useBackupsQuery,
  useCreateBackup,
  useRestoreBackup,
} from "@/hooks/useBackup";
import { formatDate } from "@/utils/date";
import { App } from "antd";
import type { BackupInfo } from "@/types";

const { Title, Text } = Typography;

export function BackupPage() {
  const { data: backups, isLoading } = useBackupsQuery();
  const createM = useCreateBackup();
  const restoreM = useRestoreBackup();
  const { modal } = App.useApp();

  const handleRestore = (filename: string) => {
    modal.confirm({
      title: "Восстановить из резервной копии?",
      content: `Файл: ${filename}. Текущие данные будут заменены.`,
      okText: "Восстановить",
      cancelText: "Отмена",
      okButtonProps: { danger: true },
      onOk: () => restoreM.mutate(filename),
    });
  };

  const columns = [
    {
      title: "Файл",
      dataIndex: "filename",
      key: "filename",
      render: (v: string) => <Text code>{v}</Text>,
    },
    {
      title: "Размер",
      dataIndex: "size",
      key: "size",
      render: (v: number) => {
        const mb = v / (1024 * 1024);
        return `${mb.toFixed(1)} МБ`;
      },
    },
    {
      title: "Дата создания",
      dataIndex: "created_at",
      key: "created_at",
      render: (v: string) => formatDate(v),
    },
    {
      title: "",
      key: "actions",
      width: 180,
      render: (_: unknown, b: BackupInfo) => (
        <Space>
          <Button
            size="small"
            icon={<DownloadOutlined />}
            href={`/api/backup/download?filename=${encodeURIComponent(b.filename)}`}
          >
            Скачать
          </Button>
          <Popconfirm
            title="Восстановить из этой копии?"
            description="Текущие данные будут заменены."
            okText="Восстановить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleRestore(b.filename)}
          >
            <Button
              size="small"
              danger
              icon={<UploadOutlined />}
              loading={restoreM.isPending}
            >
              Восстановить
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <AppLayout>
      <Title level={3} style={{ marginBottom: 16 }}>
        <DatabaseOutlined /> Резервное копирование
      </Title>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space>
          <SafetyCertificateOutlined style={{ color: "#13c2c2", fontSize: 20 }} />
          <div>
            <Text strong>Резервная копия включает базу данных и файлы.</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Рекомендуется создавать копию перед массовыми изменениями.
            </Text>
          </div>
        </Space>
      </Card>

      <Space style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          onClick={() => createM.mutate()}
          loading={createM.isPending}
        >
          Создать резервную копию
        </Button>
      </Space>

      <Table
        rowKey="filename"
        loading={isLoading}
        dataSource={backups}
        columns={columns}
        pagination={false}
        size="small"
        locale={{
          emptyText: <Empty description="Нет резервных копий" />,
        }}
      />
    </AppLayout>
  );
}
