/**
 * График отдельного показателя для дашборда.
 * Соответствует визуальным требованиям:
 * — светлый фон;
 * — бирюзовая линия;
 * — контрастные круглые точки;
 * — числовые значения над точками;
 * — даты под точками;
 * — чёткая горизонтальная сетка;
 * — референсный интервал визуально отделён;
 * — минимум шума;
 * — предупреждение, если референсные интервалы различаются;
 * — точки с несовместимыми единицами не соединяются;
 * — если для точки нет референса — не выдумываем диапазон;
 * — клик по точке → переход к исследованию.
 */
import { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
  ReferenceArea,
  ReferenceLine,
} from "recharts";
import { Alert, Empty, Typography } from "antd";
import { useNavigate } from "react-router-dom";
import { formatDate } from "@/utils/date";
import type { Study, MetricResult } from "@/types";

const { Text } = Typography;

interface Props {
  metricId: number;
  metricName: string;
  studies: Study[];
  /** Все результаты для этого показателя */
  results: Array<{
    result: MetricResult;
    study: Study;
  }>;
}

interface ChartPoint {
  date: string;
  dateLabel: string;
  value: number | null;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  lab: string | null;
  studyId: number;
  resultId: number;
}

export function MetricChart({ metricName, results }: Props) {
  const navigate = useNavigate();

  const { points, refVariation, unitGroups, commonRef } = useMemo(() => {
    // Сортируем по дате исследования
    const sorted = [...results].sort((a, b) => {
      const da = a.study.performed_at ?? a.study.collected_at ?? "";
      const db = b.study.performed_at ?? b.study.collected_at ?? "";
      return da.localeCompare(db);
    });

    const pts: ChartPoint[] = sorted.map(({ result, study }) => ({
      date: study.performed_at ?? study.collected_at ?? "",
      dateLabel: formatDate(study.performed_at ?? study.collected_at),
      value: result.value,
      unit: result.unit,
      refLow: result.ref_low,
      refHigh: result.ref_high,
      lab: study.laboratory ?? null,
      studyId: study.id,
      resultId: result.id,
    }));

    // Проверка вариации референсных интервалов
    const refPairs = pts
      .filter((p) => p.refLow != null || p.refHigh != null)
      .map((p) => `${p.refLow ?? ""}|${p.refHigh ?? ""}`);
    const uniqueRefs = new Set(refPairs);
    const hasVariation = uniqueRefs.size > 1;

    // Группы по единицам измерения
    const units = new Set(pts.map((p) => p.unit ?? ""));
    const hasMultipleUnits = units.size > 1;

    // Общий референс (если все одинаковые и есть хотя бы один)
    let common: { low: number | null; high: number | null } | null = null;
    if (!hasVariation && uniqueRefs.size === 1) {
      const [lowStr, highStr] = refPairs[0].split("|");
      common = {
        low: lowStr ? Number(lowStr) : null,
        high: highStr ? Number(highStr) : null,
      };
    }

    return {
      points: pts,
      refVariation: hasVariation,
      unitGroups: hasMultipleUnits ? [...units] : [],
      commonRef: common,
    };
  }, [results]);

  if (points.length === 0) {
    return (
      <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`Нет данных: ${metricName}`}
        />
      </div>
    );
  }

  // Если есть несколько единиц — разбиваем на сегменты по единицам.
  // Не соединяем значения с несовместимыми единицами на одной шкале.
  const renderLines = () => {
    if (unitGroups.length === 0) {
      return (
        <Line
          type="monotone"
          dataKey="value"
          stroke="#13c2c2"
          strokeWidth={2}
          connectNulls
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
            formatter={(v: number) => (v != null ? String(v) : "")}
            style={{ fontSize: 11, fill: "#666" }}
          />
        </Line>
      );
    }
    // Несколько единиц — отдельная линия для каждой группы.
    // Значения других единиц = null, чтобы линии не соединялись.
    return unitGroups.map((unit, idx) => {
      const color = ["#13c2c2", "#722ed1", "#fa8c16", "#52c41a"][idx % 4];
      return (
        <Line
          key={unit}
          type="monotone"
          dataKey={(p: ChartPoint) => (p.unit === unit ? p.value : null)}
          name={unit}
          stroke={color}
          strokeWidth={2}
          connectNulls={false}
          dot={{
            r: 5,
            fill: "#fff",
            stroke: color,
            strokeWidth: 2,
          }}
          activeDot={{
            r: 7,
            fill: color,
            stroke: "#fff",
            strokeWidth: 2,
          }}
        >
          <LabelList
            dataKey="value"
            position="top"
            formatter={(v: number) => (v != null ? String(v) : "")}
            style={{ fontSize: 11, fill: "#666" }}
          />
        </Line>
      );
    });
  };

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #f0f0f0",
        borderRadius: 8,
        padding: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <Text strong>{metricName}</Text>
        {unitGroups.length > 0 && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Единицы: {unitGroups.join(", ")}
          </Text>
        )}
      </div>

      {refVariation && (
        <Alert
          type="warning"
          showIcon
          message="Референсные интервалы различаются между исследованиями"
          style={{ marginBottom: 8, fontSize: 12 }}
        />
      )}

      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={points}
          margin={{ top: 24, right: 16, bottom: 8, left: 8 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e8e8e8"
          />
          <XAxis
            dataKey="dateLabel"
            tick={{ fontSize: 11, fill: "#666" }}
            tickLine={false}
            axisLine={{ stroke: "#d9d9d9" }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#666" }}
            tickLine={false}
            axisLine={false}
            domain={["auto", "auto"]}
            width={48}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const p = payload[0].payload as ChartPoint;
              const refText =
                p.refLow != null || p.refHigh != null
                  ? `${p.refLow ?? "—"} – ${p.refHigh ?? "—"} ${p.unit ?? ""}`
                  : "нет данных";
              return (
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #d9d9d9",
                    borderRadius: 8,
                    padding: "8px 12px",
                    fontSize: 12,
                  }}
                >
                  <div>
                    <strong>{p.dateLabel}</strong>
                  </div>
                  <div>
                    Значение: <strong>{p.value}</strong> {p.unit ?? ""}
                  </div>
                  <div>Референс: {refText}</div>
                  {p.lab && <div>Лаборатория: {p.lab}</div>}
                  <div style={{ marginTop: 4 }}>
                    <a onClick={() => navigate(`/studies/${p.studyId}`)}>
                      Перейти к исследованию →
                    </a>
                  </div>
                </div>
              );
            }}
          />
          {/* Общий референсный интервал — только если все одинаковые */}
          {commonRef &&
            !refVariation &&
            (commonRef.low != null || commonRef.high != null) && (
              <>
                {commonRef.low != null && commonRef.high != null && (
                  <ReferenceArea
                    y1={commonRef.low}
                    y2={commonRef.high}
                    fill="#13c2c2"
                    fillOpacity={0.06}
                    stroke="#13c2c2"
                    strokeOpacity={0.2}
                    strokeDasharray="3 3"
                  />
                )}
                {commonRef.low != null && (
                  <ReferenceLine
                    y={commonRef.low}
                    stroke="#13c2c2"
                    strokeDasharray="3 3"
                    strokeOpacity={0.4}
                  />
                )}
                {commonRef.high != null && (
                  <ReferenceLine
                    y={commonRef.high}
                    stroke="#13c2c2"
                    strokeDasharray="3 3"
                    strokeOpacity={0.4}
                  />
                )}
              </>
            )}
          {renderLines()}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
