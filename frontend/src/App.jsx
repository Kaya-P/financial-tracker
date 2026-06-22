import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { Layout, Dropdown, Button, Space } from "antd";
import {
  MenuOutlined,
  HomeOutlined,
  UploadOutlined,
  TableOutlined,
  LineChartOutlined,
} from "@ant-design/icons";
import Dashboard from "./pages/Dashboard.jsx";
import Import from "./pages/Import.jsx";
import ViewTransactions from "./pages/ViewTransactions.jsx";
import TrendsAnalysis from "./pages/TrendsAnalysis.jsx";

const { Header, Content } = Layout;

const NAV_ITEMS = [
  { key: "/", label: "Dashboard", icon: <HomeOutlined /> },
  { key: "/import", label: "Import", icon: <UploadOutlined /> },
  { key: "/transactions", label: "View Transactions", icon: <TableOutlined /> },
  { key: "/trends", label: "Trends & Analysis", icon: <LineChartOutlined /> },
];

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const currentLabel =
    NAV_ITEMS.find((i) => i.key === location.pathname)?.label || "Dashboard";

  const menuItems = NAV_ITEMS.map((item) => ({
    key: item.key,
    label: (
      <Space>
        {item.icon}
        {item.label}
      </Space>
    ),
  }));

  return (
    <Layout style={{ minHeight: "100vh", background: "#141414" }}>
      <Header
        style={{
          background: "#1f1f1f",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
          borderBottom: "1px solid #303030",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}
      >
        <span style={{ color: "#fff", fontSize: 18, fontWeight: 600 }}>
          Financial Tracker
        </span>
        <Dropdown
          menu={{
            items: menuItems,
            onClick: ({ key }) => navigate(key),
            selectedKeys: [location.pathname],
          }}
          trigger={["click"]}
        >
          <Button type="text" style={{ color: "#fff" }}>
            <Space>
              <MenuOutlined />
              {currentLabel}
            </Space>
          </Button>
        </Dropdown>
      </Header>
      <Content
        style={{
          padding: "24px",
          maxWidth: 1200,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/import" element={<Import />} />
          <Route path="/transactions" element={<ViewTransactions />} />
          <Route path="/trends" element={<TrendsAnalysis />} />
        </Routes>
      </Content>
    </Layout>
  );
}
