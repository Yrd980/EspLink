import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, DatePicker, Form, Input, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { adminApi } from '../../api';
import { AdminPage, CursorPager, ErrorAlert, JsonCard } from '../../components/AdminScaffold';
import type { AuditLog } from '../../types/contracts';
import { formatDateTime, formatNullable } from '../../utils/format';

const LIMIT = 20;

type AuditFilters = {
  actorUserId?: string;
  authingSubject?: string;
  permission?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  createdRange?: [Dayjs, Dayjs];
};

export default function AuditLogsPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [filters, setFilters] = useState<AuditFilters>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [form] = Form.useForm<AuditFilters>();
  const cursor = cursors.at(-1);

  const query = useQuery({
    queryKey: ['admin-audit-logs', cursor, filters],
    queryFn: () => adminApi.listAuditLogs({
      cursor,
      limit: LIMIT,
      actorUserId: filters.actorUserId,
      authingSubject: filters.authingSubject,
      permission: filters.permission,
      action: filters.action,
      targetType: filters.targetType,
      targetId: filters.targetId,
      createdFrom: filters.createdRange?.[0]?.toISOString(),
      createdTo: filters.createdRange?.[1]?.toISOString(),
    }),
  });

  const columns: ColumnsType<AuditLog> = [
    { title: 'Created', dataIndex: 'createdAt', render: formatDateTime },
    { title: 'Action', dataIndex: 'action', render: (value) => <Tag>{value}</Tag> },
    { title: 'Permission', dataIndex: 'permission', render: formatNullable },
    { title: 'Actor', dataIndex: 'authingSubject', render: formatNullable },
    { title: 'Target', render: (_, row) => `${row.targetType}:${row.targetId ?? '-'}` },
    { title: 'Request', dataIndex: 'requestId', render: formatNullable },
    { title: 'Action', render: (_, row) => <Button type="link" onClick={() => setExpanded(expanded === row.id ? null : row.id)}>Payload</Button> },
  ];

  return (
    <AdminPage title="Audit Logs">
      <Form
        form={form}
        layout="inline"
        onFinish={(values) => {
          setFilters(values);
          setCursors([undefined]);
        }}
        style={{ rowGap: 12 }}
      >
        <Form.Item name="authingSubject"><Input placeholder="Authing subject" allowClear /></Form.Item>
        <Form.Item name="permission"><Input placeholder="Permission" allowClear /></Form.Item>
        <Form.Item name="action"><Input placeholder="Action" allowClear /></Form.Item>
        <Form.Item name="targetType"><Input placeholder="Target type" allowClear /></Form.Item>
        <Form.Item name="targetId"><Input placeholder="Target id" allowClear /></Form.Item>
        <Form.Item name="createdRange"><DatePicker.RangePicker showTime /></Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">Filter</Button>
            <Button onClick={() => { form.resetFields(); setFilters({}); setCursors([undefined]); }}>Reset</Button>
          </Space>
        </Form.Item>
      </Form>
      <ErrorAlert error={query.error} />
      <Table
        rowKey="id"
        columns={columns}
        dataSource={query.data?.items ?? []}
        loading={query.isFetching}
        pagination={false}
        scroll={{ x: 1200 }}
        expandable={{
          expandedRowKeys: expanded ? [expanded] : [],
          onExpand: (_, row) => setExpanded(expanded === row.id ? null : row.id),
          expandedRowRender: (row) => (
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <JsonCard title="Before" value={row.before} />
              <JsonCard title="After" value={row.after} />
            </Space>
          ),
        }}
      />
      <CursorPager
        canPrev={cursors.length > 1}
        canNext={Boolean(query.data?.pageInfo.hasNextPage)}
        loading={query.isFetching}
        onPrev={() => setCursors((items) => items.slice(0, -1))}
        onNext={() => setCursors((items) => [...items, query.data?.pageInfo.nextCursor ?? undefined])}
      />
    </AdminPage>
  );
}
