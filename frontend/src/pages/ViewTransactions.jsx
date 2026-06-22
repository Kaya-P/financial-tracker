import { useEffect, useState, useCallback } from "react";
import {
  Table,
  Select,
  Input,
  DatePicker,
  InputNumber,
  Button,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Modal,
  message,
  Card,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import {
  getTransactions,
  getTransactionSources,
  getCategories,
  updateTransactionCategory,
  bulkUpdateCategory,
  createCategory,
} from "../api/client";

const { Title } = Typography;
const { RangePicker } = DatePicker;

export default function ViewTransactions() {
  const [data, setData] = useState({ items: [], total: 0, page: 1, page_size: 50 });
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [bulkCategory, setBulkCategory] = useState(null);
  const [newCatModal, setNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [filters, setFilters] = useState({
    page: 1,
    page_size: window.innerWidth < 768 ? 25 : 50,
    account_sources: undefined,
    categories: undefined,
    date_from: undefined,
    date_to: undefined,
    amount_min: undefined,
    amount_max: undefined,
    search: undefined,
    sort_by: "date",
    sort_order: "desc",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") {
          if (k === "account_sources" || k === "categories") {
            if (Array.isArray(v) && v.length > 0) params[k] = v.join(",");
          } else {
            params[k] = v;
          }
        }
      });
      const result = await getTransactions(params);
      setData(result);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    getTransactionSources().then(setSources).catch(() => {});
    getCategories().then((cats) => setCategories(cats.map((c) => c.name))).catch(() => {});
  }, []);

  const handleCategoryChange = async (id, category) => {
    try {
      await updateTransactionCategory(id, category);
      setData((prev) => ({
        ...prev,
        items: prev.items.map((t) =>
          t.id === id ? { ...t, category, category_override: true } : t
        ),
      }));
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleBulkUpdate = async () => {
    if (!bulkCategory || selectedRows.length === 0) return;
    try {
      await bulkUpdateCategory(selectedRows, bulkCategory);
      message.success(`Updated ${selectedRows.length} transactions`);
      setSelectedRows([]);
      setBulkCategory(null);
      fetchData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      await createCategory(newCatName.trim());
      setCategories((prev) => [...prev, newCatName.trim()].sort());
      setNewCatName("");
      setNewCatModal(false);
      message.success(`Category "${newCatName.trim()}" created`);
    } catch (err) {
      message.error(err.message);
    }
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 110,
      sorter: true,
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: 120,
      sorter: true,
      render: (v) => (
        <span style={{ color: v > 0 ? "#ff4d4f" : "#52c41a" }}>
          {v > 0 ? "-" : "+"}${Math.abs(v).toFixed(2)}
        </span>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      width: 180,
      render: (val, record) => (
        <Select
          value={val}
          size="small"
          style={{ width: "100%" }}
          onChange={(v) => handleCategoryChange(record.id, v)}
          options={categories.map((c) => ({ label: c, value: c }))}
          showSearch
          optionFilterProp="label"
        />
      ),
    },
    {
      title: "Source",
      dataIndex: "account_source",
      key: "account_source",
      width: 170,
      responsive: ["lg"],
      render: (v) => <Tag>{v}</Tag>,
    },
  ];

  const handleTableChange = (pagination, _filters, sorter) => {
    setFilters((prev) => ({
      ...prev,
      page: pagination.current,
      page_size: pagination.pageSize,
      sort_by: sorter.field || "date",
      sort_order: sorter.order === "ascend" ? "asc" : "desc",
    }));
  };

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        View Transactions
      </Title>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} md={6}>
            <Select
              mode="multiple"
              placeholder="Account source"
              style={{ width: "100%" }}
              options={sources.map((s) => ({ label: s, value: s }))}
              value={filters.account_sources}
              onChange={(v) => setFilters((p) => ({ ...p, account_sources: v, page: 1 }))}
              allowClear
              maxTagCount="responsive"
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              mode="multiple"
              placeholder="Category"
              style={{ width: "100%" }}
              options={categories.map((c) => ({ label: c, value: c }))}
              value={filters.categories}
              onChange={(v) => setFilters((p) => ({ ...p, categories: v, page: 1 }))}
              allowClear
              maxTagCount="responsive"
              showSearch
              optionFilterProp="label"
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <RangePicker
              style={{ width: "100%" }}
              onChange={(dates) =>
                setFilters((p) => ({
                  ...p,
                  date_from: dates?.[0]?.format("YYYY-MM-DD"),
                  date_to: dates?.[1]?.format("YYYY-MM-DD"),
                  page: 1,
                }))
              }
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Input.Search
              placeholder="Search description"
              onSearch={(v) => setFilters((p) => ({ ...p, search: v || undefined, page: 1 }))}
              allowClear
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <InputNumber
              placeholder="Min $"
              style={{ width: "100%" }}
              onChange={(v) => setFilters((p) => ({ ...p, amount_min: v, page: 1 }))}
            />
          </Col>
          <Col xs={12} sm={6} md={3}>
            <InputNumber
              placeholder="Max $"
              style={{ width: "100%" }}
              onChange={(v) => setFilters((p) => ({ ...p, amount_max: v, page: 1 }))}
            />
          </Col>
        </Row>
      </Card>

      <Space style={{ marginBottom: 16 }} wrap>
        {selectedRows.length > 0 && (
          <>
            <Select
              placeholder="Bulk change category"
              style={{ width: 200 }}
              options={categories.map((c) => ({ label: c, value: c }))}
              value={bulkCategory}
              onChange={setBulkCategory}
              showSearch
              optionFilterProp="label"
            />
            <Button type="primary" onClick={handleBulkUpdate} disabled={!bulkCategory}>
              Apply to {selectedRows.length} selected
            </Button>
          </>
        )}
        <Button icon={<PlusOutlined />} onClick={() => setNewCatModal(true)}>
          New Category
        </Button>
      </Space>

      <Table
        dataSource={data.items}
        columns={columns}
        rowKey="id"
        loading={loading}
        size="small"
        scroll={{ x: 600 }}
        onChange={handleTableChange}
        rowSelection={{
          selectedRowKeys: selectedRows,
          onChange: setSelectedRows,
        }}
        pagination={{
          current: data.page,
          pageSize: data.page_size,
          total: data.total,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          showSizeChanger: false,
        }}
      />

      <Modal
        title="Create New Category"
        open={newCatModal}
        onOk={handleCreateCategory}
        onCancel={() => {
          setNewCatModal(false);
          setNewCatName("");
        }}
      >
        <Input
          placeholder="Category name"
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          onPressEnter={handleCreateCategory}
        />
      </Modal>
    </div>
  );
}
