/**
 * Учёт веса конкретного животного (вкладка в карточке животного).
 * Животное фиксировано: график изменения веса, таблица измерений,
 * добавление/редактирование/удаление.
 */
import { useState } from "react";
import {
  Typography,
  Card,
  Table,
  Button,
  Space,
  Modal,
  Form,
  DatePicker,
  InputNumber,
  Popconfirm,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { WeightChart } from "@/components/WeightChart";
import {
  useWeightsQuery,
  useCreateWeight,
  useUpdateWeight,
  useDeleteWeight,
} from "@/hooks/useWeights";
import { formatDate } from "@/utils/date";
import { DATE_FORMAT } from "@/types";
import type { WeightMeasurement } from "@/types";

const { Text } = Typography;

interface Props {
  animalId: number;
}

export function AnimalWeight({ animalId }: Props) {
  const { data: weights, isLoading } = useWeightsQuery(animalId);
  const createM = useCreateWeight();
  const updateM = useUpdateWeight();
  const deleteM = useDeleteWeight();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WeightMeasurement | null>(null);
  const [form] = Form.useForm();

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      measured_at: dayjs(),
      value_kg: undefined,
    });
    setModalOpen(true);
  };

  const openEdit = (w: WeightMeasurement) => {
    setEditing(w);
    form.setFieldsValue({
      measured_at: dayjs(w.measured_at),
      value_kg: w.value_kg,
    });
    setModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      const payload = {
        measured_at: (values.measured_at as dayjs.Dayjs).format("YYYY-MM-DD"),
        value_kg: values.value_kg,
      };
      if (editing) {
        updateM.mutate(
          { id: editing.id, data: payload, animalId: editing.animal_id },
          { onSuccess: () => setModalOpen(false) }
        );
      } else {
        createM.mutate(
          { animal_id: animalId, ...payload },
          { onSuccess: () => setModalOpen(false) }
        );
      }
    });
  };

  const sortedWeights = weights
    ? [...weights].sort((a, b) => b.measured_at.localeCompare(a.measured_at))
    : [];

  const columns = [
    {
      title: "Дата",
      dataIndex: "measured_at",
      key: "date",
      sorter: (a: WeightMeasurement, b: WeightMeasurement) =>
        a.measured_at.localeCompare(b.measured_at),
      render: (v: string) => formatDate(v),
    },
    {
      title: "Вес, кг",
      dataIndex: "value_kg",
      key: "value_kg",
      sorter: (a: WeightMeasurement, b: WeightMeasurement) =>
        a.value_kg - b.value_kg,
      render: (v: number) => <Text strong>{v}</Text>,
    },
    {
      title: "",
      key: "actions",
      width: 100,
      render: (_: unknown, w: WeightMeasurement) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => openEdit(w)}
          />
          <Popconfirm
            title="Удалить измерение?"
            okText="Удалить"
            cancelText="Отмена"
            okButtonProps={{ danger: true }}
            onConfirm={() =>
              deleteM.mutate({ id: w.id, animalId: w.animal_id })
            }
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space
        style={{ justifyContent: "flex-end", width: "100%", marginBottom: 16 }}
      >
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить измерение
        </Button>
      </Space>

      <Space direction="vertical" style={{ width: "100%" }} size="large">
        <Card title="График изменения веса" size="small">
          <WeightChart data={weights ?? []} />
        </Card>
        <Card size="small">
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={sortedWeights}
            columns={columns}
            pagination={false}
            size="small"
            locale={{ emptyText: "Нет измерений" }}
          />
        </Card>
      </Space>

      <Modal
        open={modalOpen}
        title={editing ? "Редактировать измерение" : "Новое измерение веса"}
        okText={editing ? "Сохранить" : "Добавить"}
        cancelText="Отмена"
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={createM.isPending || updateM.isPending}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="measured_at"
            label="Дата измерения"
            rules={[{ required: true, message: "Выберите дату" }]}
          >
            <DatePicker format={DATE_FORMAT} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="value_kg"
            label="Вес, кг"
            rules={[{ required: true, message: "Введите значение" }]}
          >
            <InputNumber
              min={0}
              max={50}
              step={0.1}
              style={{ width: "100%" }}
              placeholder="4.5"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
