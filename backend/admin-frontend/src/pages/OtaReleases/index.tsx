import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Descriptions, Drawer, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi, describeApiError } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { FirmwareOtaAttempt, FirmwareOtaStatus, FirmwareRelease, PublicationLifecycleStatus } from '../../types/contracts';
import { formatDateTime, formatNullable, optionalNullableString, statusColor } from '../../utils/format';

const LIMIT = 20;

type ReleaseForm = {
  version: string;
  boardType: string;
  releaseChannel?: string;
  artifactUrl: string;
  artifactStorageKey: string;
  checksumSha256: string;
  sizeBytes: number;
  releaseNotes?: string | null;
};

type AttemptFilters = {
  deviceId?: string;
  firmwareReleaseId?: string;
  status?: FirmwareOtaStatus;
};

const otaStatusColor: Record<FirmwareOtaStatus, string> = {
  started: 'processing',
  success: 'green',
  download_failed: 'red',
  sha_mismatch: 'volcano',
  failed: 'red',
};

export default function OtaReleasesPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [attemptCursors, setAttemptCursors] = useState<(string | undefined)[]>([undefined]);
  const [attemptFilters, setAttemptFilters] = useState<AttemptFilters>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form] = Form.useForm<ReleaseForm>();
  const [attemptForm] = Form.useForm<AttemptFilters>();
  const queryClient = useQueryClient();
  const cursor = cursors.at(-1);
  const attemptCursor = attemptCursors.at(-1);

  const listQuery = useQuery({
    queryKey: ['admin-ota-releases', cursor],
    queryFn: () => adminApi.listFirmwareReleases({ cursor, limit: LIMIT }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin-ota-release', selectedId],
    queryFn: () => adminApi.getFirmwareRelease(selectedId!),
    enabled: Boolean(selectedId),
  });

  const attemptsQuery = useQuery({
    queryKey: ['admin-ota-attempts', attemptCursor, attemptFilters],
    queryFn: () => adminApi.listFirmwareOtaAttempts({
      cursor: attemptCursor,
      limit: LIMIT,
      ...attemptFilters,
    }),
  });

  const createMutation = useMutation({
    mutationFn: (values: ReleaseForm) => adminApi.createFirmwareRelease({
      ...values,
      releaseChannel: values.releaseChannel || 'stable',
      releaseNotes: optionalNullableString(values.releaseNotes),
    }),
    onSuccess: async () => {
      message.success('Firmware release created');
      setModalOpen(false);
      form.resetFields();
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-releases'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => adminApi.publishFirmwareRelease(id),
    onSuccess: async () => {
      message.success('Firmware release published');
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-releases'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-release', selectedId] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'disabled' | 'archived' }) =>
      adminApi.updateFirmwareReleaseStatus(id, status),
    onSuccess: async () => {
      message.success('Firmware release status updated');
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-releases'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-release', selectedId] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const rollbackMutation = useMutation({
    mutationFn: (id: string) => adminApi.rollbackFirmwareRelease(id),
    onSuccess: async () => {
      message.success('Active firmware channel rolled back');
      await queryClient.invalidateQueries({ queryKey: ['admin-ota-releases'] });
    },
    onError: (error) => message.error(describeApiError(error)),
  });

  const columns: ColumnsType<FirmwareRelease> = [
    { title: 'Version', dataIndex: 'version' },
    { title: 'Board', dataIndex: 'boardType' },
    { title: 'Channel', dataIndex: 'releaseChannel' },
    { title: 'Status', dataIndex: 'lifecycleStatus', render: (value: PublicationLifecycleStatus) => <Tag color={statusColor(value)}>{value}</Tag> },
    { title: 'Size', dataIndex: 'sizeBytes' },
    { title: 'Published', dataIndex: 'publishedAt', render: formatDateTime },
    { title: 'Created', dataIndex: 'createdAt', render: formatDateTime },
    {
      title: 'Action',
      render: (_, row) => (
        <Space>
          <Button type="link" onClick={() => setSelectedId(row.id)}>Detail</Button>
          <Button type="link" disabled={row.lifecycleStatus === 'published'} loading={publishMutation.isPending} onClick={() => publishMutation.mutate(row.id)}>Publish</Button>
          <Button type="link" disabled={row.lifecycleStatus !== 'published'} loading={rollbackMutation.isPending} onClick={() => rollbackMutation.mutate(row.id)}>Rollback</Button>
          <Popconfirm title="Disable this release?" onConfirm={() => statusMutation.mutate({ id: row.id, status: 'disabled' })}>
            <Button type="link" disabled={row.lifecycleStatus === 'disabled'}>Disable</Button>
          </Popconfirm>
          <Popconfirm title="Archive this release?" onConfirm={() => statusMutation.mutate({ id: row.id, status: 'archived' })}>
            <Button type="link" danger disabled={row.lifecycleStatus === 'archived'}>Archive</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const attemptColumns: ColumnsType<FirmwareOtaAttempt> = [
    { title: 'Reported', dataIndex: 'reportedAt', render: formatDateTime },
    { title: 'Device ID', dataIndex: 'deviceId' },
    { title: 'Release ID', dataIndex: 'firmwareReleaseId', render: formatNullable },
    { title: 'Board', dataIndex: 'boardType', render: formatNullable },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (value: FirmwareOtaStatus) => <Tag color={otaStatusColor[value]}>{value}</Tag>,
    },
    { title: 'From', dataIndex: 'fromVersion', render: formatNullable },
    { title: 'Target', dataIndex: 'targetVersion', render: formatNullable },
    { title: 'Bytes', dataIndex: 'bytesWritten', render: formatNullable },
    {
      title: 'Error',
      render: (_, row) => formatNullable(row.errorCode ?? row.errorMessage),
    },
    { title: 'Request ID', dataIndex: 'requestId', render: formatNullable },
  ];

  return (
    <AdminPage title="OTA" extra={<Button type="primary" onClick={() => setModalOpen(true)}>Create release</Button>}>
      <Tabs
        items={[
          {
            key: 'releases',
            label: 'Releases',
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <ErrorAlert error={listQuery.error} />
                <Table rowKey="id" columns={columns} dataSource={listQuery.data?.items ?? []} loading={listQuery.isFetching} pagination={false} scroll={{ x: 1300 }} />
                <CursorPager
                  canPrev={cursors.length > 1}
                  canNext={Boolean(listQuery.data?.pageInfo.hasNextPage)}
                  loading={listQuery.isFetching}
                  onPrev={() => setCursors((items) => items.slice(0, -1))}
                  onNext={() => setCursors((items) => [...items, listQuery.data?.pageInfo.nextCursor ?? undefined])}
                />
              </Space>
            ),
          },
          {
            key: 'attempts',
            label: 'Attempts',
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Form
                  form={attemptForm}
                  layout="inline"
                  onFinish={(values) => {
                    setAttemptFilters({
                      deviceId: values.deviceId || undefined,
                      firmwareReleaseId: values.firmwareReleaseId || undefined,
                      status: values.status || undefined,
                    });
                    setAttemptCursors([undefined]);
                  }}
                >
                  <Form.Item name="deviceId" label="Device ID"><Input allowClear style={{ width: 260 }} /></Form.Item>
                  <Form.Item name="firmwareReleaseId" label="Release ID"><Input allowClear style={{ width: 260 }} /></Form.Item>
                  <Form.Item name="status" label="Status">
                    <Select
                      allowClear
                      style={{ width: 180 }}
                      options={[
                        { value: 'started', label: 'started' },
                        { value: 'success', label: 'success' },
                        { value: 'download_failed', label: 'download_failed' },
                        { value: 'sha_mismatch', label: 'sha_mismatch' },
                        { value: 'failed', label: 'failed' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item>
                    <Space>
                      <Button htmlType="submit" type="primary">Filter</Button>
                      <Button
                        onClick={() => {
                          attemptForm.resetFields();
                          setAttemptFilters({});
                          setAttemptCursors([undefined]);
                        }}
                      >
                        Reset
                      </Button>
                      <Button onClick={() => attemptsQuery.refetch()}>Refresh</Button>
                    </Space>
                  </Form.Item>
                </Form>
                <ErrorAlert error={attemptsQuery.error} />
                <Table rowKey="id" columns={attemptColumns} dataSource={attemptsQuery.data?.items ?? []} loading={attemptsQuery.isFetching} pagination={false} scroll={{ x: 1600 }} />
                <CursorPager
                  canPrev={attemptCursors.length > 1}
                  canNext={Boolean(attemptsQuery.data?.pageInfo.hasNextPage)}
                  loading={attemptsQuery.isFetching}
                  onPrev={() => setAttemptCursors((items) => items.slice(0, -1))}
                  onNext={() => setAttemptCursors((items) => [...items, attemptsQuery.data?.pageInfo.nextCursor ?? undefined])}
                />
              </Space>
            ),
          },
        ]}
      />

      <Drawer title="Firmware release detail" width={760} open={Boolean(selectedId)} onClose={() => setSelectedId(null)}>
        <ErrorAlert error={detailQuery.error} />
        {detailQuery.data ? (
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label="ID">{detailQuery.data.release.id}</Descriptions.Item>
            <Descriptions.Item label="Version">{detailQuery.data.release.version}</Descriptions.Item>
            <Descriptions.Item label="Board">{detailQuery.data.release.boardType}</Descriptions.Item>
            <Descriptions.Item label="Channel">{detailQuery.data.release.releaseChannel}</Descriptions.Item>
            <Descriptions.Item label="Status"><Tag color={statusColor(detailQuery.data.release.lifecycleStatus)}>{detailQuery.data.release.lifecycleStatus}</Tag></Descriptions.Item>
            <Descriptions.Item label="Artifact URL"><a href={detailQuery.data.release.artifactUrl} target="_blank" rel="noreferrer">{detailQuery.data.release.artifactUrl}</a></Descriptions.Item>
            <Descriptions.Item label="SHA256">{detailQuery.data.release.checksumSha256}</Descriptions.Item>
            <Descriptions.Item label="Notes">{formatNullable(detailQuery.data.release.releaseNotes)}</Descriptions.Item>
          </Descriptions>
        ) : null}
      </Drawer>

      <Modal title="Create firmware release" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} confirmLoading={createMutation.isPending} width={760}>
        <Form form={form} layout="vertical" initialValues={{ releaseChannel: 'stable' }} onFinish={(values) => createMutation.mutate(values)}>
          <Space size={16} style={{ width: '100%' }}>
            <Form.Item name="version" label="Version" rules={[{ required: true }]} style={{ flex: 1 }}><Input /></Form.Item>
            <Form.Item name="boardType" label="Board type" rules={[{ required: true }]} style={{ flex: 1 }}><Input /></Form.Item>
            <Form.Item name="releaseChannel" label="Channel" style={{ flex: 1 }}><Input /></Form.Item>
          </Space>
          <Form.Item name="artifactUrl" label="Artifact URL" rules={[{ required: true, type: 'url' }]}><Input /></Form.Item>
          <Form.Item name="artifactStorageKey" label="Artifact storage key" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="checksumSha256" label="SHA256" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="sizeBytes" label="Size bytes" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="releaseNotes" label="Release notes"><Input.TextArea rows={4} /></Form.Item>
        </Form>
      </Modal>
    </AdminPage>
  );
}
