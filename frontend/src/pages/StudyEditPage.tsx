/**
 * Страница создания/редактирования исследования (ручной ввод анализов).
 * — Поля: животное, дата взятия материала, дата выполнения, тип, лаборатория, комментарий.
 * — Добавление нескольких показателей через ResultsEditor.
 * — Сохранение → редирект на просмотр исследования.
 */
import { useEffect, useState } from "react";
import {
  Typography,
  Form,
  DatePicker,
  Input,
  Select,
  Button,
  Space,
  Card,
  Divider,
} from "antd";
import { ExperimentOutlined, SaveOutlined } from "@ant-design/icons";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import { AppLayout } from "@/components/AppLayout";
import { ResultsEditor } from "@/components/ResultsEditor";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import { useMetricsQuery } from "@/hooks/useMetrics";
import {
  useCreateStudy,
  useUpdateStudy,
  useStudyQuery,
} from "@/hooks/useStudies";
import { useSelectedAnimal } from "@/hooks/useSelectedAnimal";
import { DATE_FORMAT } from "@/types";
import type { MetricResultInput } from "@/types";

const { Title } = Typography;

interface FormValues {
  animal_id: number;
  collected_at?: dayjs.Dayjs;
  performed_at?: dayjs.Dayjs;
  study_type?: string;
  laboratory?: string;
  comment?: string;
}

export function StudyEditPage() {
  const { id } = useParams();
  const studyId = id ? Number(id) : null;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryAnimalId = searchParams.get("animal_id")
    ? Number(searchParams.get("animal_id"))
    : null;
  const { selectedAnimalId, setSelectedAnimalId } = useSelectedAnimal();
  const { data: animals } = useAnimalsQuery(true);
  // Загружаем метрики заранее, чтобы ResultsEditor имел кэш
  useMetricsQuery();

  const isEdit = studyId !== null;
  const { data: existing } = useStudyQuery(studyId);
  const createM = useCreateStudy();
  const updateM = useUpdateStudy();

  const [form] = Form.useForm<FormValues>();
  const [results, setResults] = useState<MetricResultInput[]>([]);

  useEffect(() => {
    if (isEdit && existing) {
      form.setFieldsValue({
        animal_id: existing.animal_id,
        collected_at: existing.collected_at ? dayjs(existing.collected_at) : undefined,
        performed_at: existing.performed_at ? dayjs(existing.performed_at) : undefined,
        study_type: existing.study_type ?? undefined,
        laboratory: existing.laboratory ?? undefined,
        comment: existing.comment ?? undefined,
      });
      setResults(
        (existing.metric_results ?? []).map((r) => ({
          metric_id: r.metric_id,
          value: r.value,
          unit: r.unit,
          ref_low: r.ref_low,
          ref_high: r.ref_high,
          raw_value: r.raw_value,
        }))
      );
    } else if (!isEdit) {
      const initialAnimalId = queryAnimalId ?? selectedAnimalId ?? undefined;
      if (initialAnimalId) setSelectedAnimalId(initialAnimalId);
      form.setFieldsValue({
        animal_id: initialAnimalId,
        collected_at: dayjs(),
        performed_at: dayjs(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing, isEdit]);

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      const payload = {
        animal_id: values.animal_id,
        collected_at: values.collected_at
          ? (values.collected_at as dayjs.Dayjs).format("YYYY-MM-DD")
          : null,
        performed_at: values.performed_at
          ? (values.performed_at as dayjs.Dayjs).format("YYYY-MM-DD")
          : null,
        study_type: values.study_type || null,
        laboratory: values.laboratory || null,
        comment: values.comment || null,
        results: results.filter((r) => r.metric_id > 0),
      };
      if (isEdit && studyId !== null) {
        updateM.mutate(
          { id: studyId, data: payload },
          { onSuccess: () => navigate(`/studies/${studyId}`) }
        );
      } else {
        createM.mutate(payload, {
          onSuccess: (created) => {
            setSelectedAnimalId(created.animal_id);
            navigate(`/studies/${created.id}`);
          },
        });
      }
    });
  };

  return (
    <AppLayout>
      <Title level={3} style={{ marginBottom: 16 }}>
        <ExperimentOutlined />{" "}
        {isEdit ? "Редактировать исследование" : "Новое исследование"}
      </Title>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Form form={form} layout="vertical">
          <Form.Item
            name="animal_id"
            label="Животное"
            rules={[{ required: true, message: "Выберите животное" }]}
          >
            <Select
              placeholder="Выберите животное"
              options={(animals ?? [])
                .filter((a) => !a.is_archived)
                .map((a) => ({ value: a.id, label: a.name }))}
              onChange={(v) => setSelectedAnimalId(v)}
            />
          </Form.Item>
          <Space style={{ width: "100%" }} size="middle">
            <Form.Item
              name="collected_at"
              label="Дата взятия материала"
              style={{ flex: 1 }}
            >
              <DatePicker format={DATE_FORMAT} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item
              name="performed_at"
              label="Дата выполнения"
              style={{ flex: 1 }}
            >
              <DatePicker format={DATE_FORMAT} style={{ width: "100%" }} />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size="middle">
            <Form.Item name="study_type" label="Тип" style={{ flex: 1 }}>
              <Input placeholder="Биохимия крови, ОАК…" />
            </Form.Item>
            <Form.Item name="laboratory" label="Лаборатория" style={{ flex: 1 }}>
              <Input placeholder="Название лаборатории" />
            </Form.Item>
          </Space>
          <Form.Item name="comment" label="Комментарий">
            <Input.TextArea rows={2} placeholder="Дополнительные сведения" />
          </Form.Item>
        </Form>
      </Card>

      <Divider>Показатели</Divider>
      <ResultsEditor value={results} onChange={setResults} />

      <Space style={{ marginTop: 24 }}>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          onClick={handleSubmit}
          loading={createM.isPending || updateM.isPending}
        >
          {isEdit ? "Сохранить" : "Создать исследование"}
        </Button>
        <Button onClick={() => navigate(-1)}>Отмена</Button>
      </Space>
    </AppLayout>
  );
}
