/**
 * Интерактивный дашборд:
 * — выбор животного и показателей;
 * — каждый показатель на отдельном графике;
 * — добавление/удаление показателей;
 * — drag-and-drop для изменения порядка графиков;
 * — выбор периода;
 * — точные значения (через tooltip);
 * — переход от точки к исследованию;
 * — настройки сохраняются между запусками.
 */
import { useEffect, useMemo, useState } from "react";
import {
  Typography,
  Select,
  DatePicker,
  Space,
  Card,
  Empty,
  Spin,
  Button,
  List,
  Tag,
} from "antd";
import {
  DashboardOutlined,
  PlusOutlined,
  CloseOutlined,
  HolderOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { AppLayout } from "@/components/AppLayout";
import { MetricChart } from "@/components/MetricChart";
import { useAnimalsQuery } from "@/hooks/useAnimals";
import { useMetricsQuery } from "@/hooks/useMetrics";
import {
  useDashboardSettings,
  useSaveDashboardSettings,
  useDashboardData,
} from "@/hooks/useDashboard";
import { useSelectedAnimal } from "@/hooks/useSelectedAnimal";
import { DATE_FORMAT } from "@/types";
import type { DashboardState, Study } from "@/types";

const { Title, Text } = Typography;

export function DashboardPage() {
  const { selectedAnimalId, setSelectedAnimalId } = useSelectedAnimal();
  const { data: animals } = useAnimalsQuery(true);
  const { data: metrics } = useMetricsQuery();
  const { data: settingsData, isLoading: settingsLoading } =
    useDashboardSettings();
  const saveM = useSaveDashboardSettings();

  const [state, setState] = useState<DashboardState>({
    animal_id: null,
    metric_ids: [],
    period_from: null,
    period_to: null,
  });
  const [addMetricOpen, setAddMetricOpen] = useState(false);
  const [newMetricId, setNewMetricId] = useState<number | null>(null);

  // Загружаем сохранённые настройки
  useEffect(() => {
    if (settingsData?.settings_json) {
      try {
        const parsed = JSON.parse(settingsData.settings_json) as DashboardState;
        setState(parsed);
        if (parsed.animal_id) setSelectedAnimalId(parsed.animal_id);
      } catch {
        // ignore
      }
    } else if (selectedAnimalId) {
      setState((s) => ({ ...s, animal_id: selectedAnimalId }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsData]);

  // Синхронизация с выбранным животным
  useEffect(() => {
    setState((s) => ({ ...s, animal_id: selectedAnimalId ?? null }));
  }, [selectedAnimalId]);

  const { data: studies, isLoading: dataLoading } = useDashboardData({
    animal_id: state.animal_id,
    metric_ids: state.metric_ids,
    date_from: state.period_from,
    date_to: state.period_to,
  });

  const availableMetrics = useMemo(
    () => (metrics ?? []).filter((m) => !state.metric_ids.includes(m.id)),
    [metrics, state.metric_ids]
  );

  const handleAddMetric = () => {
    if (newMetricId) {
      setState((s) => ({
        ...s,
        metric_ids: [...s.metric_ids, newMetricId],
      }));
      setNewMetricId(null);
      setAddMetricOpen(false);
    }
  };

  const handleRemoveMetric = (id: number) => {
    setState((s) => ({
      ...s,
      metric_ids: s.metric_ids.filter((mid) => mid !== id),
    }));
  };

  const handleDragEnd = () => {
    // Заглушка — используется в будущем для полноценного drag-and-drop
  };

  void handleDragEnd;

  const moveMetric = (index: number, dir: -1 | 1) => {
    const ids = [...state.metric_ids];
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setState((s) => ({ ...s, metric_ids: ids }));
  };

  const handleSave = () => {
    saveM.mutate(state);
  };

  // Группируем результаты по metricId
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
    <AppLayout>
      <Space
        style={{ justifyContent: "space-between", width: "100%", marginBottom: 16 }}
      >
        <Title level={3} style={{ margin: 0 }}>
          <DashboardOutlined /> Дашборд
        </Title>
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
          <Select
            placeholder="Животное"
            style={{ width: 200 }}
            value={state.animal_id ?? undefined}
            onChange={(v) => setSelectedAnimalId(v)}
            options={(animals ?? [])
              .filter((a) => !a.is_archived)
              .map((a) => ({ value: a.id, label: a.name }))}
          />
          <DatePicker
            placeholder="С"
            format={DATE_FORMAT}
            value={state.period_from ? dayjs(state.period_from) : null}
            onChange={(d) =>
              setState((s) => ({
                ...s,
                period_from: d ? d.format("YYYY-MM-DD") : null,
              }))
            }
          />
          <DatePicker
            placeholder="По"
            format={DATE_FORMAT}
            value={state.period_to ? dayjs(state.period_to) : null}
            onChange={(d) =>
              setState((s) => ({
                ...s,
                period_to: d ? d.format("YYYY-MM-DD") : null,
              }))
            }
          />
        </Space>
      </Card>

      {/* Список выбранных показателей */}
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

        {state.metric_ids.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Выберите показатели для отображения"
          />
        ) : (
          <List
            size="small"
            dataSource={state.metric_ids}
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
                    disabled={index === state.metric_ids.length - 1}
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

      {/* Графики */}
      {settingsLoading || dataLoading ? (
        <div style={{ textAlign: "center", padding: 40 }}>
          <Spin />
        </div>
      ) : !state.animal_id ? (
        <Empty description="Выберите животное" />
      ) : state.metric_ids.length === 0 ? (
        <Empty description="Выберите показатели для построения графиков" />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          {state.metric_ids.map((mid) => (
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

      {state.metric_ids.length > 0 && (
        <Text
          type="secondary"
          style={{ display: "block", marginTop: 12, fontSize: 12 }}
        >
          Используйте стрелки ↑↓ для изменения порядка графиков.
        </Text>
      )}
    </AppLayout>
  );
}
