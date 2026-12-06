/**
 * Линейный график изменения веса (Recharts).
 * Визуальный стиль: бирюзовая линия, контрастные точки, значения над точками,
 * даты под точками, чёткая горизонтальная сетка, минимум шума.
 */
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from "recharts";
import { Empty } from "antd";
import { formatDate } from "@/utils/date";
import type { WeightMeasurement } from "@/types";

interface Props {
  data: WeightMeasurement[];
}

export function WeightChart({ data }: Props) {
  if (!data || data.length === 0) {
    return (
      <Empty description="Нет данных о весе" style={{ padding: 40 }} />
    );
  }

  const chartData = [...data]
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
    .map((d) => ({
      date: formatDate(d.measured_at),
      value: d.value_kg,
      raw: d.measured_at,
      id: d.id,
    }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart
        data={chartData}
        margin={{ top: 24, right: 24, bottom: 8, left: 8 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="#e8e8e8"
        />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 12, fill: "#666" }}
          tickLine={false}
          axisLine={{ stroke: "#d9d9d9" }}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#666" }}
          tickLine={false}
          axisLine={false}
          domain={["auto", "auto"]}
          width={48}
          unit=" кг"
        />
        <Tooltip
          formatter={(v: number) => [`${v} кг`, "Вес"]}
          contentStyle={{
            borderRadius: 8,
            border: "1px solid #d9d9d9",
            fontSize: 13,
          }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="#13c2c2"
          strokeWidth={2}
          dot={{
            r: 5,
            fill: "#fff",
            stroke: "#13c2c2",
            strokeWidth: 2,
          }}
          activeDot={{
            r: 7,
            fill: "#13c2c2",
            stroke: "#fff",
            strokeWidth: 2,
          }}
        >
          <LabelList
            dataKey="value"
            position="top"
            formatter={(v: number) => `${v} кг`}
            style={{ fontSize: 11, fill: "#666" }}
          />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}
