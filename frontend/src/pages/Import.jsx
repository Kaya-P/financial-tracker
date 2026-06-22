import { useState, useEffect } from "react";
import {
  Select,
  Upload,
  Button,
  Table,
  Tag,
  message,
  Typography,
  Card,
  Space,
  Alert,
} from "antd";
import { UploadOutlined, CheckOutlined } from "@ant-design/icons";
import { getAccountSources, previewImport, commitImport } from "../api/client";

const { Title } = Typography;

export default function Import() {
  const [sources, setSources] = useState([]);
  const [selectedSource, setSelectedSource] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [commitResult, setCommitResult] = useState(null);

  useEffect(() => {
    getAccountSources().then(setSources).catch(console.error);
  }, []);

  const handlePreview = async () => {
    if (!selectedSource || !file) {
      message.warning("Select an account source and upload a file");
      return;
    }
    setLoading(true);
    setCommitResult(null);
    try {
      const result = await previewImport(file, selectedSource);
      setPreview(result);
    } catch (err) {
      message.error(`Parse error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setLoading(true);
    try {
      const result = await commitImport(preview.transactions);
      setCommitResult(result);
      setPreview(null);
      setFile(null);
      message.success(
        `Imported ${result.imported} transactions. ${result.duplicates_skipped} duplicates skipped.`
      );
    } catch (err) {
      message.error(`Import error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { title: "Date", dataIndex: "date", key: "date", width: 110 },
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
      width: 150,
      render: (v) => <Tag>{v}</Tag>,
    },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        Import Statements
      </Title>

      <Card>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div>
            <label style={{ display: "block", marginBottom: 8 }}>
              Account Source
            </label>
            <Select
              placeholder="Select account"
              style={{ width: "100%", maxWidth: 400 }}
              options={sources.map((s) => ({ label: s, value: s }))}
              value={selectedSource}
              onChange={setSelectedSource}
            />
          </div>

          <div>
            <label style={{ display: "block", marginBottom: 8 }}>
              Statement File
            </label>
            <Upload
              beforeUpload={(f) => {
                setFile(f);
                return false;
              }}
              maxCount={1}
              fileList={file ? [file] : []}
              onRemove={() => setFile(null)}
              accept=".csv,.pdf"
            >
              <Button icon={<UploadOutlined />}>Select File</Button>
            </Upload>
          </div>

          <Button
            type="primary"
            onClick={handlePreview}
            loading={loading && !preview}
            disabled={!selectedSource || !file}
          >
            Parse & Preview
          </Button>
        </Space>
      </Card>

      {preview && (
        <Card style={{ marginTop: 16 }}>
          <Space
            direction="vertical"
            size="middle"
            style={{ width: "100%" }}
          >
            <Alert
              message={`${preview.total} transactions parsed from ${file?.name}`}
              type="info"
              showIcon
            />
            <Table
              dataSource={preview.transactions.map((t, i) => ({
                ...t,
                key: i,
              }))}
              columns={columns}
              size="small"
              scroll={{ x: 500 }}
              pagination={{ pageSize: 25 }}
            />
            <Button
              type="primary"
              icon={<CheckOutlined />}
              onClick={handleCommit}
              loading={loading}
              size="large"
            >
              Confirm & Import
            </Button>
          </Space>
        </Card>
      )}

      {commitResult && (
        <Alert
          style={{ marginTop: 16 }}
          message="Import Complete"
          description={`${commitResult.imported} new transactions imported. ${commitResult.duplicates_skipped} duplicates skipped.`}
          type="success"
          showIcon
        />
      )}
    </div>
  );
}
