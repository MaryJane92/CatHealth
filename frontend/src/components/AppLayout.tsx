/**
 * Базовый layout приложения: боковая навигация + контент.
 */
import { useMemo } from "react";
import { Layout, Menu, theme } from "antd";
import {
  HeartOutlined,
  DashboardOutlined,
  ExperimentOutlined,
  FileSearchOutlined,
  AppstoreOutlined,
  CloudUploadOutlined,
  FolderOpenOutlined,
  MailOutlined,
  DatabaseOutlined,
} from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";

const { Sider, Content } = Layout;

const menuItems = [
  { key: "/animals", icon: <HeartOutlined />, label: "Животные" },
  { key: "/weight", icon: <DashboardOutlined />, label: "Вес" },
  { key: "/studies/new", icon: <ExperimentOutlined />, label: "Ввод анализов" },
  { key: "/metrics", icon: <AppstoreOutlined />, label: "Показатели" },
  { key: "/studies", icon: <FileSearchOutlined />, label: "История" },
  { key: "/dashboard", icon: <DashboardOutlined />, label: "Дашборд" },
  { key: "/import", icon: <CloudUploadOutlined />, label: "Импорт" },
  { key: "/documents", icon: <FolderOpenOutlined />, label: "Документы" },
  { key: "/backup", icon: <DatabaseOutlined />, label: "Бэкап" },
  { key: "/mail", icon: <MailOutlined />, label: "Яндекс.Почта" },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    token: { colorBgContainer },
  } = theme.useToken();

  const selectedKey = useMemo(() => {
    // Точное совпадение или самый длинный префикс
    const sorted = [...menuItems].sort(
      (a, b) => b.key.length - a.key.length
    );
    return (
      sorted.find((m) => location.pathname.startsWith(m.key))?.key ??
      "/animals"
    );
  }, [location.pathname]);

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        breakpoint="lg"
        collapsedWidth={0}
        style={{ overflow: "auto", height: "100vh", position: "sticky", top: 0 }}
      >
        <div
          style={{
            color: "#fff",
            fontSize: 16,
            fontWeight: 700,
            padding: "16px 24px",
            whiteSpace: "nowrap",
          }}
        >
          🐱 Cat Health
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Content style={{ padding: 24 }}>
          <div
            style={{
              maxWidth: 1200,
              margin: "0 auto",
              background: colorBgContainer,
              borderRadius: 8,
              padding: 24,
              minHeight: "calc(100vh - 48px)",
            }}
          >
            {children}
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
