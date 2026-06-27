import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi, describeApiError } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { AdminMallRecommendation, PublicationLifecycleStatus, RecommendationCtaType } from '../../types/contracts';
import { formatDateTime, formatNullable, optionalNullableString, optionalNumber, statusColor } from '../../utils/format';

const LIMIT = 20;
const lifecycleOptions: PublicationLifecycleStatus[] = ['draft', 'published', 'disabled', 'archived'];
const ctaOptions: RecommendationCtaType[] = ['external_url', 'contact_text', 'contact_qr'];

type RecommendationForm = {
  slug?: string;
  title: string;
  description?: string | null;
  imageMediaAssetId?: string | null;
  sortOrder?: number;
  lifecycleStatus: PublicationLifecycleStatus;
  ctaType: RecommendationCtaType;
  ctaValue: string;
};

export default function MallRecommendationsPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [editing, setEditing] = useState<AdminMallRecommendation | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<RecommendationForm>();
  const queryClient = useQueryClient();
  const cursor = cursors.at(-1);

  const query = useQuery({
    queryKey: ['admin-mall-recommendations', cursor],
    queryFn: () => adminApi.listMallRecommendations({ cursor, limit: LIMIT }),
  });

  useEffect(() => {
    if (!modalOpen) {
      return;
    }
    form.setFieldsValue(editing
      ? {
          title: editing.title,
          description: editing.description,
          imageMediaAssetId: editing.imageMediaAssetId,
          sortOrder: editing.sortOrder,
          lifecycleStatus: editing.lifecycleStatus,
          ctaType: editing.cta.type,
          ctaValue: editing.cta.value,
        }
      : { lifecycleStatus: 'draft', ctaType: 'external_url', sortOrder: 0 });
  }, [editing, form, modalOpen]);

  const saveMutation = useMutation({
    mutationFn: (values: RecommendationForm) => {
      const body = {
        ...values,
        description: optionalNullableString(values.description),
        imageMediaAssetId: optionalNullableString(values.imageMediaAssetId),
        sortOrder: optionalNumber(values.sortOrder),
      };
      return editing
        ? adminApi.updateMallRecommendation(editing.slug, body)
        : adminApi.createMallRecommendation(body);
    },
    onSuccess: async () => {
      message.success('Mall recommendation saved');
      setModalOpen(false);
      setEditing(null);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['admin-mall-recommendations'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const columns: ColumnsType<AdminMallRecommendation> = [
    { title: 'Sort', dataIndex: 'sortOrder', width: 80 },
    { title: 'Title', dataIndex: 'title' },
    { title: 'Slug', dataIndex: 'slug' },
    { title: 'Status', dataIndex: 'lifecycleStatus', render: (value: PublicationLifecycleStatus) => <Tag color={statusColor(value)}>{value}</Tag> },
    { title: 'CTA', render: (_, row) => `${row.cta.type}: ${row.cta.value}` },
    { title: 'Image Asset', dataIndex: 'imageMediaAssetId', render: formatNullable },
    { title: 'Published', dataIndex: 'publishedAt', render: formatDateTime },
    { title: 'Action', render: (_, row) => <Button type="link" onClick={() => { setEditing(row); setModalOpen(true); }}>Edit</Button> },
  ];

  return (
    <AdminPage title="Mall Recommendations" extra={<Button type="primary" onClick={() => { setEditing(null); setModalOpen(true); }}>Create recommendation</Button>}>
      <ErrorAlert error={query.error} />
      <Table rowKey="id" columns={columns} dataSource={query.data?.items ?? []} loading={query.isFetching} pagination={false} scroll={{ x: 1300 }} />
      <CursorPager
        canPrev={cursors.length > 1}
        canNext={Boolean(query.data?.pageInfo.hasNextPage)}
        loading={query.isFetching}
        onPrev={() => setCursors((items) => items.slice(0, -1))}
        onNext={() => setCursors((items) => [...items, query.data?.pageInfo.nextCursor ?? undefined])}
      />
      <Modal title={editing ? 'Edit recommendation' : 'Create recommendation'} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} confirmLoading={saveMutation.isPending} width={760}>
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          {!editing ? <Form.Item name="slug" label="Slug" rules={[{ required: true }]}><Input /></Form.Item> : null}
          <Form.Item name="title" label="Title" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="description" label="Description"><Input.TextArea rows={4} /></Form.Item>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="sortOrder" label="Sort order" style={{ flex: 1 }}><InputNumber style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="lifecycleStatus" label="Status" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select options={lifecycleOptions.map((value) => ({ value, label: value }))} />
            </Form.Item>
          </Space>
          <Form.Item name="imageMediaAssetId" label="Image media asset id"><Input /></Form.Item>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="ctaType" label="CTA type" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select options={ctaOptions.map((value) => ({ value, label: value }))} />
            </Form.Item>
            <Form.Item name="ctaValue" label="CTA value" rules={[{ required: true }]} style={{ flex: 2 }}><Input /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </AdminPage>
  );
}
