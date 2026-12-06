/**
 * Модальная форма создания/редактирования животного.
 */
import { useEffect } from "react";
import { Modal, Form, Input, DatePicker, Radio, App } from "antd";
import dayjs from "dayjs";
import type { Animal } from "@/types";
import { DATE_FORMAT } from "@/types";

interface Props {
  open: boolean;
  animal: Animal | null; // null = создание
  onCancel: () => void;
  onSubmit: (values: {
    name: string;
    birth_date: string | null;
    sex: "м" | "ж" | null;
    diagnoses: string | null;
  }) => void;
  loading?: boolean;
}

export function AnimalFormModal({
  open,
  animal,
  onCancel,
  onSubmit,
  loading,
}: Props) {
  const [form] = Form.useForm();
  const { modal } = App.useApp();

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: animal?.name ?? "",
        birth_date: animal?.birth_date ? dayjs(animal.birth_date) : null,
        sex: animal?.sex ?? undefined,
        diagnoses: animal?.diagnoses ?? "",
      });
    }
  }, [open, animal, form]);

  const handleOk = () => {
    form.validateFields().then((values) => {
      onSubmit({
        name: values.name,
        birth_date: values.birth_date
          ? (values.birth_date as dayjs.Dayjs).format("YYYY-MM-DD")
          : null,
        sex: values.sex ?? null,
        diagnoses: values.diagnoses || null,
      });
    });
  };

  const handleDelete = () => {
    if (!animal) return;
    modal.confirm({
      title: "Удалить карточку безвозвратно?",
      content: `Животное «${animal.name}» будет удалено вместе со всеми данными.`,
      okText: "Удалить",
      cancelText: "Отмена",
      okButtonProps: { danger: true },
      onOk: () => {
        form.resetFields();
        onCancel();
        // Сигнал родителю через событие
        window.dispatchEvent(
          new CustomEvent("animal-delete", { detail: animal.id })
        );
      },
    });
  };

  return (
    <Modal
      open={open}
      title={animal ? "Редактировать животное" : "Новое животное"}
      okText={animal ? "Сохранить" : "Добавить"}
      cancelText="Отмена"
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      destroyOnClose
      footer={(_, { OkBtn, CancelBtn }) => (
        <>
          <CancelBtn />
          {animal && (
            <a
              style={{ marginRight: "auto", color: "#ff4d4f" }}
              onClick={handleDelete}
            >
              Удалить
            </a>
          )}
          <OkBtn />
        </>
      )}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label="Имя"
          rules={[{ required: true, message: "Введите имя" }]}
        >
          <Input placeholder="Имя животного" />
        </Form.Item>
        <Form.Item name="birth_date" label="Дата рождения">
          <DatePicker
            format={DATE_FORMAT}
            style={{ width: "100%" }}
            placeholder="ДД.ММ.ГГГГ"
          />
        </Form.Item>
        <Form.Item name="sex" label="Пол">
          <Radio.Group>
            <Radio value="ж">♀ жен.</Radio>
            <Radio value="м">♂ муж.</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item name="diagnoses" label="Диагнозы">
          <Input.TextArea
            rows={3}
            placeholder="Диагнозы и особенности здоровья"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
