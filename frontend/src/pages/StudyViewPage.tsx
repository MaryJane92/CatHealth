/**
 * Страница просмотра исследования:
 * — метаданные исследования;
 * — таблица результатов с референсными интервалами;
 * — подсветка значений вне нормы;
 * — ссылка на исходный документ (если есть);
 * — кнопка редактирования.
 */
import {
  Typography,
  Descriptions,
  Table,
  Button,
  Space,
  Tag,
  Spin,
  Empty,
  List,
  Divider,
} from "antd";
import {
  ArrowLeftOutlined,
  EditOutlined,
  FileOutlined,
  FilePdfOutlined,
  FileImageOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams, Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { FilePickerButton } from "@/components/FilePickerButton";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import { useStudyQuery, useAttachStudyDocuments } from "@/hooks/useStudies";
import { formatDate } from "@/utils/date";
import type { MetricResult } from "@/types";

const { Title } = Typography;

function isImage(filename: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|bmp|tiff)$/i.test(filename);
}

function valueStatus(r: MetricResult): "normal" | "high" | "low" | "unknown" {
  if (r.value == null) return "unknown";
  if (r.ref_low != null && r.value < r.ref_low) return "low";
  if (r.ref_high != null && r.value > r.ref_high) return "high";
  if (r.ref_low != null || r.ref_high != null) return "normal";
  return "unknown";
}

export function StudyViewPage() {
  const { id } = useParams();
  const studyId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { data: animals } = useAnimalsQuery(true);

  const { data: study, isLoading } = useStudyQuery(studyId);
  const attachM = useAttachStudyDocuments();

  if (isLoading) {
    return (
      <AppLayout>
        <div style={{ textAlign: "center", padding: 60 }}>
          <Spin />
        </div>
      </AppLayout>
    );
  }

  if (!study) {
    return (
      <AppLayout>
        <Empty description="Исследование не найдено" />
        <Button onClick={() => navigate("/studies")} style={{ marginTop: 16 }}>
          К списку
        </Button>
      </AppLayout>
    );
  }

  const animalName = animals?.find((a) => a.id === study.animal_id)?.name;

  const columns = [
    {
      title: "Показатель",
      key: "name",
      render: (_: unknown, r: MetricResult) => r.metric?.name ?? `#${r.metric_id}`,
    },
    {
      title: "Значение",
      key: "value",
      render: (_: unknown, r: MetricResult) => {
        const status = valueStatus(r);
        const color =
          status === "high"
            ? "volcano"
            : status === "low"
            ? "orange"
            : status === "normal"
            ? "green"
            : "default";
        return (
          <Tag color={color}>
            {r.value ?? r.raw_value ?? "—"} {r.unit ?? ""}
          </Tag>
        );
      },
    },
    {
      title: "Референс",
      key: "ref",
      render: (_: unknown, r: MetricResult) =>
        r.ref_low != null || r.ref_high != null
          ? `${r.ref_low ?? "—"} – ${r.ref_high ?? "—"} ${r.unit ?? ""}`
          : "—",
    },
    {
      title: "Статус",
      key: "status",
      render: (_: unknown, r: MetricResult) => {
        const status = valueStatus(r);
        if (status === "unknown") return "—";
        const map = {
          normal: { color: "green", text: "в норме" },
          high: { color: "volcano", text: "повышен" },
          low: { color: "orange", text: "понижен" },
        };
        const m = map[status];
        return <Tag color={m.color}>{m.text}</Tag>;
      },
    },
  ];

  return (
    <AppLayout>
      <Space style={{ marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() =>
            navigate(`/animals/${study.animal_id}?tab=studies`)
          }
        >
          К списку
        </Button>
        <Button
          type="primary"
          icon={<EditOutlined />}
          onClick={() => navigate(`/studies/${study.id}/edit`)}
        >
          Редактировать
        </Button>
      </Space>

      <Title level={3} style={{ marginBottom: 16 }}>
        Исследование {study.study_type && `«${study.study_type}»`}
      </Title>

      <Descriptions
        bordered
        size="small"
        column={2}
        style={{ marginBottom: 24 }}
      >
        <Descriptions.Item label="Животное">
          {animalName ?? `#${study.animal_id}`}
        </Descriptions.Item>
        <Descriptions.Item label="Тип">
          {study.study_type ?? "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Дата взятия материала">
          {formatDate(study.collected_at)}
        </Descriptions.Item>
        <Descriptions.Item label="Дата выполнения">
          {formatDate(study.performed_at)}
        </Descriptions.Item>
        <Descriptions.Item label="Лаборатория">
          {study.laboratory ?? "—"}
        </Descriptions.Item>
        <Descriptions.Item label="Исходный документ">
          {study.source_document ? (
            <Link to="/documents">
              <FileOutlined /> {study.source_document}
            </Link>
          ) : (
            "—"
          )}
        </Descriptions.Item>
        {study.comment && (
          <Descriptions.Item label="Комментарий" span={2}>
            {study.comment}
          </Descriptions.Item>
        )}
      </Descriptions>

      <Title level={5}>Результаты</Title>
      <Table
        rowKey="id"
        dataSource={study.metric_results ?? []}
        columns={columns}
        pagination={false}
        size="small"
        locale={{ emptyText: "Нет показателей" }}
      />

      <Divider style={{ margin: "24px 0 16px" }} />

      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 12 }}
      >
        <Title level={5} style={{ margin: 0 }}>
          Документы и снимки
        </Title>
        <FilePickerButton
          accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp,.webp"
          multiple
          loading={attachM.isPending}
          onFiles={(files) => attachM.mutate({ id: study.id, files })}
        >
          Добавить файлы
        </FilePickerButton>
      </Space>

      <List
        size="small"
        bordered
        dataSource={study.documents ?? []}
        locale={{ emptyText: "Нет прикреплённых файлов" }}
        renderItem={(d) => (
          <List.Item
            actions={[
              <a
                key="open"
                href={`/api/documents/${d.id}/file`}
                target="_blank"
                rel="noreferrer"
              >
                Открыть
              </a>,
              <a key="download" href={`/api/documents/${d.id}/file`} download>
                Скачать
              </a>,
            ]}
          >
            <List.Item.Meta
              avatar={
                isImage(d.filename) ? (
                  <FileImageOutlined style={{ fontSize: 18 }} />
                ) : (
                  <FilePdfOutlined style={{ fontSize: 18 }} />
                )
              }
              title={d.filename}
              description={
                d.document_type
                  ? `${d.document_type} · ${formatDate(d.study_date)}`
                  : formatDate(d.study_date)
              }
            />
          </List.Item>
        )}
      />
    </AppLayout>
  );
}
