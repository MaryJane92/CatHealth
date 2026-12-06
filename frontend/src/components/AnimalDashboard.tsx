/**
 * Дашборд конкретного животного (вкладка в карточке животного).
 * Животное фиксировано; доступны выбор показателей, периода и сохранение настроек.
 */
import { useEffect, useMemo, useState } from "react";
import {
  Typography,
  DatePicker,
  Select,
  Space,
  Card,
  Empty,
  Spin,
  Button,
  List,
  Tag,
} from "antd";
import {
  PlusOutlined,
  CloseOutlined,
  HolderOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { MetricChart } from "@/components/MetricChart";
import { useMetricsQuery } from "@/hooks/useMetrics";
import {
  useDashboardSettings,
  useSaveDashboardSettings,
  useDashboardData,
} from "@/hooks/useDashboard";
import { DATE_FORMAT } from "@/types";
import type { DashboardState, Study } from "@/types";

const { Text } = Typography;

interface Props {
  animalId: number;
}

export function AnimalDashboard({ animalId }: Props) {
  const { data: metrics } = useMetricsQuery();
  const { data: settingsData, isLoading: settingsLoading } =
    useDashboardSettings();
  const saveM = useSaveDashboardSettings();

  const [metricIds, setMetricIds] = useState<number[]>([]);
  const [periodFrom, setPeriodFrom] = useState<string | null>(null);
  const [periodTo, setPeriodTo] = useState<string | null>(null);
  const [addMetricOpen, setAddMetricOpen] = useState(false);
  const [newMetricId, setNewMetricId] = useState<number | null>(null);

  // Восстанавливаем выбор показателей и периода из сохранённых настроек
  useEffect(() => {
    if (settingsData?.settings_json) {
      try {
        const parsed = JSON.parse(settingsData.settings_json) as DashboardState;
        if (Array.isArray(parsed.metric_ids)) setMetricIds(parsed.metric_ids);
        setPeriodFrom(parsed.period_from ?? null);
        setPeriodTo(parsed.period_to ?? null);
      } catch {
        // ignore
      }
    }
  }, [settingsData]);

  const { data: studies, isLoading: dataLoading } = useDashboardData({
    animal_id: animalId,
    metric_ids: metricIds,
    date_from: periodFrom,
    date_to: periodTo,
  });

  const availableMetrics = useMemo(
    () => (metrics ?? []).filter((m) => !metricIds.includes(m.id)),
    [metrics, metricIds]
  );

  const handleAddMetric = () => {
    if (newMetricId) {
      setMetricIds((ids) => [...ids, newMetricId]);
      setNewMetricId(null);
      setAddMetricOpen(false);
    }
  };

  const handleRemoveMetric = (id: number) => {
    setMetricIds((ids) => ids.filter((mid) => mid !== id));
  };

  const moveMetric = (index: number, dir: -1 | 1) => {
    const ids = [...metricIds];
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setMetricIds(ids);
  };

  const handleSave = () => {
    saveM.mutate({
      animal_id: animalId,
      metric_ids: metricIds,
      period_from: periodFrom,
      period_to: periodTo,
    });
  };

  const resultsByMetric = useMemo(() => {
    const map = new Map<
      number,
      Array<{ result: NonNullable<Study["metric_results"]>[number]; study: Study }>
    >();
    studies?.forEach((study) => {
      study.metric_results?.forEach((result) => {
        const arr = map.get(result.metric_id) ?? [];
        arr.push({ result, study });
        map.set(result.metric_id, arr);
      });
    });
    return map;
  }, [studies]);

  const metricName = (id: number) =>
    metrics?.find((m) => m.id === id)?.name ?? `#${id}`;

  return (
    <div>
      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Text type="secondary">
          Выберите показатели и период для построения графиков.
        </Text>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          onClick={handleSave}
          loading={saveM.isPending}
        >
          Сохранить настройки
        </Button>
      </Space>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap>
          <DatePicker
            placeholder="С"
            format={DATE_FORMAT}
            value={periodFrom ? dayjs(periodFrom) : null}
            onChange={(d) => setPeriodFrom(d ? d.format("YYYY-MM-DD") : null)}
          />
          <DatePicker
            placeholder="По"
            format={DATE_FORMAT}
            value={periodTo ? dayjs(periodTo) : null}
            onChange={(d) => setPeriodTo(d ? d.format("YYYY-MM-DD") : null)}
          />
        </Space>
      </Card>

      <Card
        size="small"
        title="Показатели на графиках"
        style={{ marginBottom: 16 }}
        extra={
          <Button
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setAddMetricOpen(!addMetricOpen)}
          >
            Добавить
          </Button>
        }
      >
        {addMetricOpen && (
          <Space style={{ marginBottom: 12 }}>
            <Select
              showSearch
              placeholder="Выберите показатель"
              style={{ width: 300 }}
              value={newMetricId ?? undefined}
              options={availableMetrics.map((m) => ({
                value: m.id,
                label: `${m.name}${m.category ? ` (${m.category})` : ""}`,
              }))}
              filterOption={(input, option) =>
                (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
              }
              onChange={(v) => setNewMetricId(v)}
            />
            <Button type="primary" onClick={handleAddMetric} disabled={!newMetricId}>
              Добавить
            </Button>
          </Space>
        )}

        {metricIds.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Выберите показатели для отображения"
          />
        ) : (
          <List
            size="small"
            dataSource={metricIds}
            renderItem={(mid, index) => (
              <List.Item>
                <Space>
                  <HolderOutlined style={{ cursor: "grab", color: "#999" }} />
                  <Tag color="cyan">{metricName(mid)}</Tag>
                  <Button
                    size="small"
                    type="text"
                    disabled={index === 0}
                    onClick={() => moveMetric(index, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    size="small"
                    type="text"
                    disabled={index === metricIds.length - 1}
                    onClick={() => moveMetric(index, 1)}
                  >
                    ↓
                  </Button>
                  <Button
                    size="small"
                    type="text"
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => handleRemoveMetric(mid)}
                  />
                </Space>
              </List.Item>
            )}
          />
        )}
      </Card>

      {settingsLoading || dataLoading ? (
        <div style={{ textAlign: "center", padding: 40 }}>
          <Spin />
        </div>
      ) : metricIds.length === 0 ? (
        <Empty description="Выберите показатели для построения графиков" />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          {metricIds.map((mid) => (
            <MetricChart
              key={mid}
              metricId={mid}
              metricName={metricName(mid)}
              studies={studies ?? []}
              results={resultsByMetric.get(mid) ?? []}
            />
          ))}
        </Space>
      )}
    </div>
  );
}
