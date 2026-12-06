/**
 * Редактор списка показателей исследования.
 * — Поиск показателя по справочнику (Select с поддержкой поиска).
 * — Поля: название (metric_id), значение, единица, нижняя/верхняя граница.
 * — Добавление/удаление строк.
 * — Если показатель выбран из справочника, единица подставляется автоматически.
 */
import { Table, Button, InputNumber, Input, Select, Space, Empty } from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { useMetricsQuery } from "@/hooks/useMetrics";
import { parseValueInput, valueToDisplay } from "@/utils/value";
import type { MetricResultInput } from "@/types";

interface Props {
  value: MetricResultInput[];
  onChange: (value: MetricResultInput[]) => void;
}

export function ResultsEditor({ value, onChange }: Props) {
  const { data: metrics } = useMetricsQuery();

  const metricOptions = (metrics ?? []).map((m) => ({
    value: m.id,
    label: `${m.name}${m.unit ? ` (${m.unit})` : ""}`,
    unit: m.unit ?? "",
  }));

  const updateRow = (index: number, patch: Partial<MetricResultInput>) => {
    const next = [...value];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const addRow = () => {
    onChange([
      ...value,
      {
        metric_id: 0,
        value: null,
        unit: null,
        ref_low: null,
        ref_high: null,
        raw_value: null,
      },
    ]);
  };

  const removeRow = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const columns = [
    {
      title: "Показатель",
      dataIndex: "metric_id",
      key: "metric_id",
      width: 260,
      render: (_: unknown, row: MetricResultInput, index: number) => (
        <Select
          showSearch
          placeholder="Поиск показателя…"
          style={{ width: "100%" }}
          value={row.metric_id || undefined}
          filterOption={(input, option) =>
            (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
          }
          options={metricOptions}
          onChange={(metricId: number) => {
            const opt = metricOptions.find((o) => o.value === metricId);
            updateRow(index, {
              metric_id: metricId,
              unit: opt?.unit ?? row.unit,
            });
          }}
        />
      ),
    },
    {
      title: "Значение",
      dataIndex: "value",
      key: "value",
      width: 120,
      render: (_: unknown, row: MetricResultInput, index: number) => (
        <Input
          value={valueToDisplay(row.raw_value, row.value)}
          style={{ width: "100%" }}
          placeholder="0.0 / 30:1"
          onChange={(e) => {
            const text = e.target.value;
            const num = parseValueInput(text);
            if (text.trim() === "") {
              updateRow(index, { value: null, raw_value: null });
            } else {
              updateRow(index, { value: num, raw_value: text });
            }
          }}
        />
      ),
    },
    {
      title: "Единица",
      dataIndex: "unit",
      key: "unit",
      width: 100,
      render: (_: unknown, row: MetricResultInput, index: number) => (
        <Input
          value={row.unit ?? ""}
          style={{ width: "100%" }}
          placeholder="г/л"
          onChange={(e) => updateRow(index, { unit: e.target.value })}
        />
      ),
    },
    {
      title: "Нижняя граница",
      dataIndex: "ref_low",
      key: "ref_low",
      width: 120,
      render: (_: unknown, row: MetricResultInput, index: number) => (
        <InputNumber
          value={row.ref_low ?? undefined}
          step={0.01}
          style={{ width: "100%" }}
          placeholder="—"
          onChange={(v) => updateRow(index, { ref_low: v ?? null })}
        />
      ),
    },
    {
      title: "Верхняя граница",
      dataIndex: "ref_high",
      key: "ref_high",
      width: 120,
      render: (_: unknown, row: MetricResultInput, index: number) => (
        <InputNumber
          value={row.ref_high ?? undefined}
          step={0.01}
          style={{ width: "100%" }}
          placeholder="—"
          onChange={(v) => updateRow(index, { ref_high: v ?? null })}
        />
      ),
    },
    {
      title: "",
      key: "actions",
      width: 48,
      render: (_: unknown, _row: MetricResultInput, index: number) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => removeRow(index)}
        />
      ),
    },
  ];

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Table
        rowKey={(_, i) => String(i)}
        dataSource={value}
        columns={columns}
        pagination={false}
        size="small"
        locale={{ emptyText: <Empty description="Показатели не добавлены" /> }}
      />
      <Button type="dashed" icon={<PlusOutlined />} onClick={addRow} block>
        Добавить показатель
      </Button>
    </Space>
  );
}
