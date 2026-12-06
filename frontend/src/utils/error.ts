/**
 * Обработчик ошибок мутаций: показывает сообщение и логирует.
 */
import { message } from "antd";

export function onMutationError(err: unknown, fallbackMsg: string) {
  let msg = fallbackMsg;
  if (err && typeof err === "object") {
    const e = err as { response?: { data?: { detail?: string } }; message?: string };
    if (e.response?.data?.detail) {
      msg = e.response.data.detail;
    } else if (e.message) {
      msg = e.message;
    }
  }
  message.error(msg);
}
