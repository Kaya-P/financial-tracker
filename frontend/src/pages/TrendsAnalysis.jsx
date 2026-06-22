import { useEffect, useState } from "react";
import { DatePicker, Card, Row, Col, Table, Spin, Typography, Empty } from "antd";
import dayjs from "dayjs";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  getSpendingByCategory,
  getMonthlyByCategory,
  getMonthlyByCard,
  getCashFlow,
} from "../api/client";

const { Title } = Typography;
const { RangePicker } = DatePicker;

const COLORS = [
  "#1677ff", "#52c41a", "#faad14", "#ff4d4f", "#722ed1",
  "#13c2c2", "#eb2f96", "#fa8c16", "#2f54eb", "#a0d911",
  "#597ef7", "#f759ab", "#36cfc9", "#ffc53d", "#ff7a45",
  "#9254de", "#73d13d", "#40a9ff", "#ff85c0", "#bae637",
];

export default function TrendsAnalysis() {
  const [range, setRange] = useState([
    dayjs().subtract(5, "month").startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [pieData, setPieData] = useState([]);
  const [monthCatData, setMonthCatData] = useState([]);
  const [monthCardData, setMonthCardData] = useState([]);
  const [cashFlowData, setCashFlowData] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = async () => {
    if (!range[0] || !range[1]) return;
    const from = range[0].startOf("month").format("YYYY-MM-DD");
    const to = range[1].endOf("month").format("YYYY-MM-DD");
    setLoading(true);
    try {
      const [pie, monthCat, monthCard, cf] = await Promise.all([
        getSpendingByCategory(from, to),
        getMonthlyByCategory(from, to),
        getMonthlyByCard(from, to),
        getCashFlow(from, to),
      ]);
      setPieData(pie);
      setMonthCatData(monthCat);
      setMonthCardData(monthCard);
      setCashFlowData(cf);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, [range]);

  const months = [...new Set(monthCatData.map((d) => d.month))].sort();
  const allCategories = [...new Set(monthCatData.map((d) => d.category))].sort();
  const allCards = [...new Set(monthCardData.map((d) => d.account_source))].sort();

  const catTableData = allCategories.map((cat) => {
    const row = { category: cat, key: cat };
    let total = 0;
    months.forEach((m) => {
      const entry = monthCatData.find((d) => d.month === m && d.category === cat);
      const val = entry?.total || 0;
      row[m] = val;
      total += val;
    });
    row.total = total;
    return row;
  }).sort((a, b) => b.total - a.total);

  const catTotalRow = { category: "TOTAL", key: "total" };
  let grandTotal = 0;
  months.forEach((m) => {
    const sum = catTableData.reduce((acc, r) => acc + (r[m] || 0), 0);
    catTotalRow[m] = sum;
    grandTotal += sum;
  });
  catTotalRow.total = grandTotal;

  const catTableColumns = [
    { title: "Category", dataIndex: "category", key: "category", fixed: "left", width: 150 },
    ...months.map((m) => ({
      title: m,
      dataIndex: m,
      key: m,
      width: 120,
      render: (v) => v ? `$${v.toFixed(2)}` : "-",
    })),
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      width: 120,
      render: (v) => <strong>${v?.toFixed(2)}</strong>,
    },
  ];

  const cardTableData = allCards.map((card) => {
    const row = { account_source: card, key: card };
    let total = 0;
    months.forEach((m) => {
      const entry = monthCardData.find((d) => d.month === m && d.account_source === card);
      const val = entry?.total || 0;
      row[m] = val;
      total += val;
    });
    row.total = total;
    return row;
  }).sort((a, b) => b.total - a.total);

  const cardTableColumns = [
    { title: "Card", dataIndex: "account_source", key: "account_source", fixed: "left", width: 180 },
    ...months.map((m) => ({
      title: m,
      dataIndex: m,
      key: m,
      width: 120,
      render: (v) => v ? `$${v.toFixed(2)}` : "-",
    })),
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      width: 120,
      render: (v) => <strong>${v?.toFixed(2)}</strong>,
    },
  ];

  const customTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background: "#1f1f1f", padding: "12px", border: "1px solid #303030", borderRadius: 6 }}>
        <p style={{ margin: 0, fontWeight: 600 }}>{label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ margin: "4px 0 0", color: p.color }}>
            {p.name}: ${Number(p.value).toFixed(2)}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <Title level={3} style={{ margin: 0 }}>Trends & Analysis</Title>
        <RangePicker
          picker="month"
          value={range}
          onChange={(dates) => dates && setRange(dates)}
        />
      </div>

      {loading ? (
        <Spin size="large" style={{ display: "block", margin: "100px auto" }} />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card title="Monthly Spending by Category">
                {pieData.length === 0 ? (
                  <Empty />
                ) : (
                  <ResponsiveContainer width="100%" height={350}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="total"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={120}
                        label={({ category, percent }) =>
                          `${category} ${(percent * 100).toFixed(0)}%`
                        }
                      >
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `$${Number(v).toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card title="Income vs Spending">
                {cashFlowData.length === 0 ? (
                  <Empty />
                ) : (
                  <ResponsiveContainer width="100%" height={350}>
                    <LineChart data={cashFlowData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#303030" />
                      <XAxis dataKey="month" stroke="#888" />
                      <YAxis stroke="#888" tickFormatter={(v) => `$${v}`} />
                      <Tooltip content={customTooltip} />
                      <Legend />
                      <Line type="monotone" dataKey="income" stroke="#52c41a" strokeWidth={2} dot={{ r: 5 }} activeDot={{ r: 8 }} />
                      <Line type="monotone" dataKey="spending" stroke="#ff4d4f" strokeWidth={2} dot={{ r: 5 }} activeDot={{ r: 8 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </Card>
            </Col>
          </Row>

          <Card title="Category Breakdown by Month" style={{ marginTop: 16 }}>
            <Table
              dataSource={[...catTableData, catTotalRow]}
              columns={catTableColumns}
              pagination={false}
              size="small"
              scroll={{ x: 150 + months.length * 120 + 120 }}
              rowClassName={(record) => record.key === "total" ? "total-row" : ""}
            />
          </Card>

          <Card title="Spending by Card per Month" style={{ marginTop: 16 }}>
            <Table
              dataSource={cardTableData}
              columns={cardTableColumns}
              pagination={false}
              size="small"
              scroll={{ x: 180 + months.length * 120 + 120 }}
            />
          </Card>
        </>
      )}
    </div>
  );
}
