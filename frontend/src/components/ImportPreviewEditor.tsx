/**
 * Редактируемая таблица распознанных данных с подсветкой полей
 * с низкой уверенностью распознавания.
 */
import { useMemo } from "react";
import {
  Form,
  DatePicker,
  Input,
  Select,
  InputNumber,
  Button,
  Table,
  Space,
  Tag,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import { useMetricsQuery } from "@/hooks/useMetrics";
import { parseValueInput, valueToDisplay } from "@/utils/value";
import { DATE_FORMAT } from "@/types";
import type { ImportPreview, MetricResultInput } from "@/types";

const { Text } = Typography;

interface Props {
  preview: ImportPreview;
  onChange: (preview: ImportPreview) => void;
  /** Если задано — животное фиксировано (селектор скрыт). */
  fixedAnimalId?: number | null;
}

/** Стиль поля с низкой уверенностью */
const lowConfStyle: React.CSSProperties = {
  background: "#fff7e6",
  borderColor: "#ffd591",
  borderRadius: 4,
};

export function ImportPreviewEditor({ preview, onChange, fixedAnimalId }: Props) {
  const { data: animals } = useAnimalsQuery(true);
  const { data: metrics } = useMetricsQuery();

  const metricOptions = useMemo(
    () =>
      (metrics ?? []).map((m) => ({
        value: m.id,
        label: `${m.name}${m.unit ? ` (${m.unit})` : ""}`,
        unit: m.unit ?? "",
      })),
    [metrics]
  );

  const updateField = <K extends keyof ImportPreview>(
    key: K,
    value: ImportPreview[K]
  ) => {
    onChange({ ...preview, [key]: value });
  };

  const updateResult = (index: number, patch: Partial<MetricResultInput>) => {
    const next = [...preview.results];
    next[index] = { ...next[index], ...patch };
    onChange({ ...preview, results: next });
  };

  const addResult = () => {
    onChange({
      ...preview,
      results: [
        ...preview.results,
        {
          metric_id: 0,
          value: null,
          unit: null,
          ref_low: null,
          ref_high: null,
          raw_value: null,
        },
      ],
    });
  };

  const removeResult = (index: number) => {
    onChange({
      ...preview,
      results: preview.results.filter((_, i) => i !== index),
    });
  };

  const resultColumns = [
    {
      title: "Показатель",
      key: "metric_id",
      width: 220,
      render: (_: unknown, r: MetricResultInput, index: number) => (
        <Select
          showSearch
          size="small"
          placeholder="Поиск…"
          style={{ width: "100%" }}
          value={r.metric_id || undefined}
          filterOption={(input, option) =>
            (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
          }
          options={metricOptions}
          onChange={(metricId: number) => {
            const opt = metricOptions.find((o) => o.value === metricId);
            updateResult(index, {
              metric_id: metricId,
              unit: opt?.unit ?? r.unit,
            });
          }}
        />
      ),
    },
    {
      title: "Значение",
      key: "value",
      width: 100,
      render: (_: unknown, r: MetricResultInput, index: number) => (
        <Input
          size="small"
          value={valueToDisplay(r.raw_value, r.value)}
          placeholder="0.0 / 30:1"
          style={{
            width: "100%",
            ...(preview.confidence[index] === "low" ? lowConfStyle : {}),
          }}
          onChange={(e) => {
            const text = e.target.value;
            const num = parseValueInput(text);
            if (text.trim() === "") {
              updateResult(index, { value: null, raw_value: null });
            } else {
              updateResult(index, { value: num, raw_value: text });
            }
          }}
        />
      ),
    },
    {
      title: "Единица",
      key: "unit",
      width: 80,
      render: (_: unknown, r: MetricResultInput, index: number) => (
        <Input
          size="small"
          value={r.unit ?? ""}
          style={{
            ...(preview.confidence[index] === "low" ? lowConfStyle : {}),
          }}
          onChange={(e) => updateResult(index, { unit: e.target.value })}
        />
      ),
    },
    {
      title: "Нижн.",
      key: "ref_low",
      width: 90,
      render: (_: unknown, r: MetricResultInput, index: number) => (
        <InputNumber
          size="small"
          value={r.ref_low ?? undefined}
          step={0.01}
          style={{
            width: "100%",
            ...(preview.confidence[index] === "low" ? lowConfStyle : {}),
          }}
          onChange={(v) => updateResult(index, { ref_low: v ?? null })}
        />
      ),
    },
    {
      title: "Верхн.",
      key: "ref_high",
      width: 90,
      render: (_: unknown, r: MetricResultInput, index: number) => (
        <InputNumber
          size="small"
          value={r.ref_high ?? undefined}
          step={0.01}
          style={{
            width: "100%",
            ...(preview.confidence[index] === "low" ? lowConfStyle : {}),
          }}
          onChange={(v) => updateResult(index, { ref_high: v ?? null })}
        />
      ),
    },
    {
      title: "",
      key: "actions",
      width: 40,
      render: (_: unknown, _r: MetricResultInput, index: number) => (
        <Button
          size="small"
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => removeResult(index)}
        />
      ),
    },
  ];

  return (
    <Space direction="vertical" style={{ width: "100%" }} size="middle">
      <div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Поля с низкой уверенностью распознавания выделены{" "}
          <span style={{ background: "#fff7e6", padding: "0 4px" }}>
            жёлтым
          </span>
          .
        </Text>
      </div>

      <Form layout="vertical" size="small">
        {fixedAnimalId == null && (
          <Form.Item label="Животное">
            <Select
              placeholder="Выберите животное"
              value={preview.animal_id ?? undefined}
              options={(animals ?? [])
                .filter((a) => !a.is_archived)
                .map((a) => ({ value: a.id, label: a.name }))}
              onChange={(v) => updateField("animal_id", v)}
            />
          </Form.Item>
        )}
        <Space style={{ width: "100%" }}>
          <Form.Item label="Дата взятия" style={{ flex: 1 }}>
            <DatePicker
              format={DATE_FORMAT}
              style={{ width: "100%" }}
              value={preview.collected_at ? dayjs(preview.collected_at) : null}
              onChange={(d) =>
                updateField(
                  "collected_at",
                  d ? d.format("YYYY-MM-DD") : null
                )
              }
            />
          </Form.Item>
          <Form.Item label="Дата выполнения" style={{ flex: 1 }}>
            <DatePicker
              format={DATE_FORMAT}
              style={{ width: "100%" }}
              value={preview.performed_at ? dayjs(preview.performed_at) : null}
              onChange={(d) =>
                updateField(
                  "performed_at",
                  d ? d.format("YYYY-MM-DD") : null
                )
              }
            />
          </Form.Item>
        </Space>
        <Space style={{ width: "100%" }}>
          <Form.Item label="Тип" style={{ flex: 1 }}>
            <Input
              value={preview.study_type ?? ""}
              onChange={(e) => updateField("study_type", e.target.value)}
            />
          </Form.Item>
          <Form.Item label="Лаборатория" style={{ flex: 1 }}>
            <Input
              value={preview.laboratory ?? ""}
              onChange={(e) => updateField("laboratory", e.target.value)}
            />
          </Form.Item>
        </Space>
        <Form.Item label="Комментарий">
          <Input.TextArea
            rows={2}
            value={preview.comment ?? ""}
            onChange={(e) => updateField("comment", e.target.value)}
          />
        </Form.Item>
      </Form>

      <div>
        <Space
          style={{ justifyContent: "space-between", width: "100%", marginBottom: 8 }}
        >
          <Text strong>Распознанные показатели</Text>
          <Button
            size="small"
            type="dashed"
            icon={<PlusOutlined />}
            onClick={addResult}
          >
            Добавить
          </Button>
        </Space>
        <Table
          rowKey={(_, i) => String(i)}
          dataSource={preview.results}
          columns={resultColumns}
          pagination={false}
          size="small"
          scroll={{ x: 600 }}
        />
      </div>

      {Object.values(preview.confidence).includes("low") && (
        <Tag color="orange">
          Часть полей распознана с низкой уверенностью — проверьте выделенные
          значения.
        </Tag>
      )}
    </Space>
  );
}
