/**
 * Страница 404.
 */
import { Button, Result } from "antd";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <AppLayout>
      <Result
        status="404"
        title="404"
        subTitle="Страница не найдена."
        extra={
          <Button type="primary" onClick={() => navigate("/")}>
            На главную
          </Button>
        }
      />
    </AppLayout>
  );
}
