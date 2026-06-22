import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Table, Spin, Typography, Tag } from "antd";
import {
  DollarOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from "@ant-design/icons";
import { getDashboardSummary } from "../api/client";

const { Title } = Typography;

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboardSummary()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "100px auto" }} />;
  if (!data) return <Title level={4}>No data yet. Import some statements to get started.</Title>;

  const columns = [
    { title: "Date", dataIndex: "date", key: "date", width: 110 },
    { title: "Description", dataIndex: "description", key: "description", ellipsis: true },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: 120,
      render: (v) => (
        <span style={{ color: v > 0 ? "#ff4d4f" : "#52c41a" }}>
          {v > 0 ? "-" : "+"}${Math.abs(v).toFixed(2)}
        </span>
      ),
    },
    { title: "Category", dataIndex: "category", key: "category", width: 140, render: (v) => <Tag>{v}</Tag> },
    { title: "Source", dataIndex: "account_source", key: "source", width: 160, responsive: ["md"] },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        Dashboard
      </Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Spending This Month"
              value={data.total_spend}
              precision={2}
              prefix={<DollarOutlined />}
              valueStyle={{ color: "#ff4d4f" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Income This Month"
              value={data.total_income}
              precision={2}
              prefix={<DollarOutlined />}
              valueStyle={{ color: "#52c41a" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Net Cash Flow"
              value={data.net_cash_flow}
              precision={2}
              prefix={data.net_cash_flow >= 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
              valueStyle={{ color: data.net_cash_flow >= 0 ? "#52c41a" : "#ff4d4f" }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={10}>
          <Card title="Top Categories">
            {data.top_categories.map((c) => (
              <div
                key={c.category}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "8px 0",
                  borderBottom: "1px solid #303030",
                }}
              >
                <span>{c.category}</span>
                <span style={{ color: "#ff4d4f" }}>${c.total.toFixed(2)}</span>
              </div>
            ))}
            {data.top_categories.length === 0 && <span>No data</span>}
          </Card>
        </Col>
        <Col xs={24} md={14}>
          <Card title="Recent Transactions">
            <Table
              dataSource={data.recent_transactions}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 500 }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
