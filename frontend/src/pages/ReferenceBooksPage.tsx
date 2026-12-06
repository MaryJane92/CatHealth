/**
 * Справочники — список справочников приложения.
 */
import { Typography, Row, Col, Card, Space } from "antd";
import {
  LineChartOutlined,
  MedicineBoxOutlined,
  BugOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/AppLayout";
import { useMetricsQuery } from "@/hooks/useMetrics";
import { diagnosticsApi } from "@/api/diagnostics";
import { infectionsApi } from "@/api/infections";

const { Title, Text } = Typography;

export function ReferenceBooksPage() {
  const navigate = useNavigate();
  const { data: metrics } = useMetricsQuery();
  const { data: diagnostics } = useQuery({
    queryKey: ["diagnostics"],
    queryFn: () => diagnosticsApi.list(),
  });
  const { data: infections } = useQuery({
    queryKey: ["infections"],
    queryFn: () => infectionsApi.list(),
  });

  const books = [
    {
      key: "metrics",
      title: "Показатели",
      description: "Показатели крови, мочи и других исследований",
      icon: <LineChartOutlined style={{ fontSize: 24, color: "#13c2c2" }} />,
      count: metrics?.length,
    },
    {
      key: "diagnostics",
      title: "Диагностика",
      description: "Методы и виды диагностических исследований",
      icon: <MedicineBoxOutlined style={{ fontSize: 24, color: "#13c2c2" }} />,
      count: diagnostics?.length,
    },
    {
      key: "infections",
      title: "Инфекции",
      description: "Инфекционные заболевания и возбудители",
      icon: <BugOutlined style={{ fontSize: 24, color: "#13c2c2" }} />,
      count: infections?.length,
    },
  ];

  const routes: Record<string, string> = {
    metrics: "/references/indicators",
    diagnostics: "/references/diagnostics",
    infections: "/references/infections",
  };

  const handleOpen = (book: (typeof books)[number]) => {
    navigate(routes[book.key]);
  };

  return (
    <AppLayout>
      <Title level={3} style={{ marginTop: 0 }}>
        Справочники
      </Title>
      <Text type="secondary" style={{ display: "block", marginBottom: 24 }}>
        Выберите справочник для просмотра и редактирования.
      </Text>

      <Row gutter={[16, 16]}>
        {books.map((book) => (
          <Col key={book.key} xs={24} sm={12} lg={8}>
            <Card
              hoverable
              onClick={() => handleOpen(book)}
              style={{ height: "100%", cursor: "pointer" }}
            >
              <Space direction="vertical" size={8} style={{ width: "100%" }}>
                <Space align="center">
                  {book.icon}
                  <Text strong style={{ fontSize: 16 }}>
                    {book.title}
                  </Text>
                </Space>
                <Text type="secondary">{book.description}</Text>
                <Space
                  style={{
                    justifyContent: "space-between",
                    width: "100%",
                  }}
                >
                  <Text type="secondary">Записей: {book.count ?? "—"}</Text>
                  <Text type="secondary">
                    Открыть <RightOutlined />
                  </Text>
                </Space>
              </Space>
            </Card>
          </Col>
        ))}
      </Row>
    </AppLayout>
  );
}
