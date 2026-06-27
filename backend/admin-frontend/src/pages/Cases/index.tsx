import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Descriptions, Drawer, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi, describeApiError } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { AdminCase, AdminCaseVersion, PublicationLifecycleStatus } from '../../types/contracts';
import { formatDateTime, formatNullable, optionalNullableString, splitCsv, statusColor } from '../../utils/format';

const LIMIT = 20;
const lifecycleOptions: PublicationLifecycleStatus[] = ['draft', 'published', 'disabled', 'archived'];

type CaseForm = {
  slug?: string;
  title: string;
  summary?: string | null;
  description?: string | null;
  lifecycleStatus: PublicationLifecycleStatus;
};

type VersionForm = {
  version: string;
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  sizeBytes: number;
  contentType: string;
  supportedBoardTypes: string;
  requiredCapabilities?: string;
  minimumFirmwareVersion?: string | null;
  recommendedFirmwareVersion?: string | null;
};

type ImagesForm = {
  imageIds?: string;
};

export default function CasesPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [imagesModalOpen, setImagesModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<AdminCase | null>(null);
  const [caseForm] = Form.useForm<CaseForm>();
  const [versionForm] = Form.useForm<VersionForm>();
  const [imagesForm] = Form.useForm<ImagesForm>();
  const queryClient = useQueryClient();
  const cursor = cursors.at(-1);

  const listQuery = useQuery({
    queryKey: ['admin-cases', cursor],
    queryFn: () => adminApi.listCases({ cursor, limit: LIMIT }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin-case', selectedSlug],
    queryFn: () => adminApi.getCase(selectedSlug!),
    enabled: Boolean(selectedSlug),
  });

  useEffect(() => {
    if (!caseModalOpen) return;
    caseForm.setFieldsValue(editingCase
      ? {
          title: editingCase.title,
          summary: editingCase.summary,
          description: editingCase.description,
          lifecycleStatus: editingCase.lifecycleStatus,
        }
      : { lifecycleStatus: 'draft' });
  }, [caseForm, caseModalOpen, editingCase]);

  useEffect(() => {
    if (imagesModalOpen && detailQuery.data?.case) {
      imagesForm.setFieldsValue({ imageIds: detailQuery.data.case.images.map((image) => image.id).join(', ') });
    }
  }, [detailQuery.data, imagesForm, imagesModalOpen]);

  const saveCase = useMutation({
    mutationFn: (values: CaseForm) => {
      const body = {
        ...values,
        summary: optionalNullableString(values.summary),
        description: optionalNullableString(values.description),
      };
      return editingCase ? adminApi.updateCase(editingCase.slug, body) : adminApi.createCase(body);
    },
    onSuccess: async (data) => {
      message.success('Case saved');
      setCaseModalOpen(false);
      setEditingCase(null);
      setSelectedSlug(data.case.slug);
      caseForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['admin-cases'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-case', data.case.slug] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const createVersion = useMutation({
    mutationFn: (values: VersionForm) => adminApi.createCaseVersion(selectedSlug!, {
      ...values,
      supportedBoardTypes: splitCsv(values.supportedBoardTypes),
      requiredCapabilities: splitCsv(values.requiredCapabilities),
      minimumFirmwareVersion: optionalNullableString(values.minimumFirmwareVersion),
      recommendedFirmwareVersion: optionalNullableString(values.recommendedFirmwareVersion),
    }),
    onSuccess: async () => {
      message.success('Case version created');
      setVersionModalOpen(false);
      versionForm.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['admin-case', selectedSlug] });
      await queryClient.invalidateQueries({ queryKey: ['admin-cases'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const publishVersion = useMutation({
    mutationFn: (versionId: string) => adminApi.publishCaseVersion(selectedSlug!, versionId),
    onSuccess: async () => {
      message.success('Case version published');
      await queryClient.invalidateQueries({ queryKey: ['admin-case', selectedSlug] });
      await queryClient.invalidateQueries({ queryKey: ['admin-cases'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const updateImages = useMutation({
    mutationFn: (values: ImagesForm) => adminApi.updateCaseImages(
      selectedSlug!,
      splitCsv(values.imageIds).map((mediaAssetId, sortOrder) => ({ mediaAssetId, sortOrder })),
    ),
    onSuccess: async () => {
      message.success('Case images updated');
      setImagesModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-case', selectedSlug] });
      await queryClient.invalidateQueries({ queryKey: ['admin-cases'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const columns: ColumnsType<AdminCase> = [
    { title: 'Title', dataIndex: 'title' },
    { title: 'Slug', dataIndex: 'slug' },
    { title: 'Status', dataIndex: 'lifecycleStatus', render: (value: PublicationLifecycleStatus) => <Tag color={statusColor(value)}>{value}</Tag> },
    { title: 'Current Version', render: (_, row) => formatNullable(row.currentVersion?.version) },
    { title: 'Images', render: (_, row) => row.images.length },
    { title: 'Published', dataIndex: 'publishedAt', render: formatDateTime },
    { title: 'Updated', dataIndex: 'updatedAt', render: formatDateTime },
    { title: 'Action', render: (_, row) => <Space><Button type="link" onClick={() => setSelectedSlug(row.slug)}>Detail</Button><Button type="link" onClick={() => { setEditingCase(row); setCaseModalOpen(true); }}>Edit</Button></Space> },
  ];

  const versionColumns: ColumnsType<AdminCaseVersion> = [
    { title: 'Version', dataIndex: 'version' },
    { title: 'Boards', render: (_, row) => row.supportedBoardTypes.join(', ') },
    { title: 'Capabilities', render: (_, row) => row.requiredCapabilities.join(', ') || '-' },
    { title: 'Min Firmware', dataIndex: 'minimumFirmwareVersion', render: formatNullable },
    { title: 'Published', dataIndex: 'publishedAt', render: formatDateTime },
    { title: 'Action', render: (_, row) => <Button type="link" disabled={Boolean(row.publishedAt)} loading={publishVersion.isPending} onClick={() => publishVersion.mutate(row.id)}>Publish</Button> },
  ];

  return (
    <AdminPage title="Cases" extra={<Button type="primary" onClick={() => { setEditingCase(null); setCaseModalOpen(true); }}>Create case</Button>}>
      <ErrorAlert error={listQuery.error} />
      <Table rowKey="id" columns={columns} dataSource={listQuery.data?.items ?? []} loading={listQuery.isFetching} pagination={false} scroll={{ x: 1100 }} />
      <CursorPager
        canPrev={cursors.length > 1}
        canNext={Boolean(listQuery.data?.pageInfo.hasNextPage)}
        loading={listQuery.isFetching}
        onPrev={() => setCursors((items) => items.slice(0, -1))}
        onNext={() => setCursors((items) => [...items, listQuery.data?.pageInfo.nextCursor ?? undefined])}
      />

      <Drawer title="Case detail" width={980} open={Boolean(selectedSlug)} onClose={() => setSelectedSlug(null)}>
        <ErrorAlert error={detailQuery.error} />
        {detailQuery.data ? (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="Title">{detailQuery.data.case.title}</Descriptions.Item>
              <Descriptions.Item label="Slug">{detailQuery.data.case.slug}</Descriptions.Item>
              <Descriptions.Item label="Status"><Tag color={statusColor(detailQuery.data.case.lifecycleStatus)}>{detailQuery.data.case.lifecycleStatus}</Tag></Descriptions.Item>
              <Descriptions.Item label="Summary">{formatNullable(detailQuery.data.case.summary)}</Descriptions.Item>
              <Descriptions.Item label="Description">{formatNullable(detailQuery.data.case.description)}</Descriptions.Item>
              <Descriptions.Item label="Images">{detailQuery.data.case.images.map((image) => image.id).join(', ') || '-'}</Descriptions.Item>
            </Descriptions>
            <Space>
              <Button onClick={() => setImagesModalOpen(true)}>Edit images</Button>
              <Button type="primary" onClick={() => setVersionModalOpen(true)}>Create version</Button>
            </Space>
            <Table rowKey="id" columns={versionColumns} dataSource={detailQuery.data.versions} pagination={false} scroll={{ x: 900 }} />
          </Space>
        ) : null}
      </Drawer>

      <Modal title={editingCase ? 'Edit case' : 'Create case'} open={caseModalOpen} onCancel={() => setCaseModalOpen(false)} onOk={() => caseForm.submit()} confirmLoading={saveCase.isPending}>
        <Form form={caseForm} layout="vertical" onFinish={(values) => saveCase.mutate(values)}>
          {!editingCase ? <Form.Item name="slug" label="Slug" rules={[{ required: true }]}><Input /></Form.Item> : null}
          <Form.Item name="title" label="Title" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="summary" label="Summary"><Input /></Form.Item>
          <Form.Item name="description" label="Description"><Input.TextArea rows={5} /></Form.Item>
          <Form.Item name="lifecycleStatus" label="Status" rules={[{ required: true }]}><Select options={lifecycleOptions.map((value) => ({ value, label: value }))} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Create case version" open={versionModalOpen} onCancel={() => setVersionModalOpen(false)} onOk={() => versionForm.submit()} confirmLoading={createVersion.isPending} width={760}>
        <Form form={versionForm} layout="vertical" onFinish={(values) => createVersion.mutate(values)} initialValues={{ contentType: 'application/octet-stream' }}>
          <Form.Item name="version" label="Version" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="artifactUrl" label="Artifact URL" rules={[{ required: true, type: 'url' }]}><Input /></Form.Item>
          <Form.Item name="artifactStorageKey" label="Artifact storage key" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="checksumSha256" label="SHA256" rules={[{ required: true }]}><Input /></Form.Item>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="sizeBytes" label="Size bytes" rules={[{ required: true }]} style={{ flex: 1 }}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="contentType" label="Content type" rules={[{ required: true }]} style={{ flex: 1 }}><Input /></Form.Item>
          </Space>
          <Form.Item name="supportedBoardTypes" label="Supported board types" rules={[{ required: true }]}><Input placeholder="esp32-s3, esp32" /></Form.Item>
          <Form.Item name="requiredCapabilities" label="Required capabilities"><Input placeholder="display, audio" /></Form.Item>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="minimumFirmwareVersion" label="Minimum firmware" style={{ flex: 1 }}><Input /></Form.Item>
            <Form.Item name="recommendedFirmwareVersion" label="Recommended firmware" style={{ flex: 1 }}><Input /></Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal title="Edit case images" open={imagesModalOpen} onCancel={() => setImagesModalOpen(false)} onOk={() => imagesForm.submit()} confirmLoading={updateImages.isPending}>
        <Form form={imagesForm} layout="vertical" onFinish={(values) => updateImages.mutate(values)}>
          <Form.Item name="imageIds" label="Media asset ids">
            <Input.TextArea rows={4} placeholder="uuid-1, uuid-2" />
          </Form.Item>
        </Form>
      </Modal>
    </AdminPage>
  );
}
