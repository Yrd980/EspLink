import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Form, Input, InputNumber, Modal, Space, Table, Tabs, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi, describeApiError } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { AdminMediaAsset } from '../../types/contracts';
import { formatDateTime, formatNullable, optionalNullableNumber, optionalNullableString } from '../../utils/format';

const LIMIT = 20;

type MediaForm = {
  storageKey: string;
  url?: string;
  contentType: string;
  sizeBytes?: number | null;
  checksumSha256?: string | null;
};

export default function MediaAssetsPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<'external' | 'local'>('external');
  const [form] = Form.useForm<MediaForm>();
  const queryClient = useQueryClient();
  const cursor = cursors.at(-1);

  const query = useQuery({
    queryKey: ['admin-media-assets', cursor],
    queryFn: () => adminApi.listMediaAssets({ cursor, limit: LIMIT }),
  });

  const createMutation = useMutation({
    mutationFn: (values: MediaForm) => {
      const body = {
        ...values,
        sizeBytes: optionalNullableNumber(values.sizeBytes),
        checksumSha256: optionalNullableString(values.checksumSha256),
      };
      return mode === 'local'
        ? adminApi.createLocalMediaAsset(body)
        : adminApi.createMediaAsset({ ...body, url: values.url });
    },
    onSuccess: async () => {
      message.success('Media asset created');
      setModalOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['admin-media-assets'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const columns: ColumnsType<AdminMediaAsset> = [
    { title: 'Storage Key', dataIndex: 'storageKey' },
    { title: 'URL', dataIndex: 'url', render: (value) => <a href={value} target="_blank" rel="noreferrer">{value}</a> },
    { title: 'Content Type', dataIndex: 'contentType' },
    { title: 'Size', dataIndex: 'sizeBytes', render: formatNullable },
    { title: 'Checksum', dataIndex: 'checksumSha256', render: formatNullable },
    { title: 'Created', dataIndex: 'createdAt', render: formatDateTime },
  ];

  return (
    <AdminPage title="Media Assets" extra={<Button type="primary" onClick={() => setModalOpen(true)}>Create asset</Button>}>
      <ErrorAlert error={query.error} />
      <Table rowKey="id" columns={columns} dataSource={query.data?.items ?? []} loading={query.isFetching} pagination={false} scroll={{ x: 1200 }} />
      <CursorPager
        canPrev={cursors.length > 1}
        canNext={Boolean(query.data?.pageInfo.hasNextPage)}
        loading={query.isFetching}
        onPrev={() => setCursors((items) => items.slice(0, -1))}
        onNext={() => setCursors((items) => [...items, query.data?.pageInfo.nextCursor ?? undefined])}
      />
      <Modal
        title="Create media asset"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        width={680}
      >
        <Tabs activeKey={mode} onChange={(key) => setMode(key as typeof mode)} items={[
          { key: 'external', label: 'External URL' },
          { key: 'local', label: 'Local URL' },
        ]} />
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="storageKey" label="Storage key" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          {mode === 'external' ? (
            <Form.Item name="url" label="URL" rules={[{ required: true, type: 'url' }]}>
              <Input />
            </Form.Item>
          ) : null}
          <Form.Item name="contentType" label="Content type" rules={[{ required: true }]}>
            <Input placeholder="image/png" />
          </Form.Item>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="sizeBytes" label="Size bytes" style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="checksumSha256" label="SHA256" style={{ flex: 2 }}>
              <Input />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </AdminPage>
  );
}
