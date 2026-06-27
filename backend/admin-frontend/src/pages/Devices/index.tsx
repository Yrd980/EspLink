import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Descriptions, Drawer, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi } from '../../api';
import { AdminPage, CursorPager, ErrorAlert, JsonCard } from '../../components/AdminScaffold';
import type { AdminDeviceDetailResponse, DeviceSummary } from '../../types/contracts';
import { formatDateTime, formatNullable } from '../../utils/format';

const LIMIT = 20;

export default function DevicesPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cursor = cursors.at(-1);

  const listQuery = useQuery({
    queryKey: ['admin-devices', cursor],
    queryFn: () => adminApi.listDevices({ cursor, limit: LIMIT }),
  });

  const detailQuery = useQuery<AdminDeviceDetailResponse>({
    queryKey: ['admin-device', selectedId],
    queryFn: () => adminApi.getDevice(selectedId!),
    enabled: Boolean(selectedId),
  });

  const columns: ColumnsType<DeviceSummary> = [
    { title: 'Device', dataIndex: 'displayName', render: (_, row) => formatNullable(row.displayName ?? row.hardwareId) },
    { title: 'Hardware ID', dataIndex: 'hardwareId' },
    { title: 'Online', dataIndex: 'isOnline', render: (value: boolean) => <Badge status={value ? 'success' : 'default'} text={value ? 'online' : 'offline'} /> },
    { title: 'Board', dataIndex: 'boardType', render: formatNullable },
    { title: 'Firmware', dataIndex: 'firmwareVersion', render: formatNullable },
    { title: 'Active Case Version', dataIndex: 'activeCaseVersionId', render: formatNullable },
    { title: 'Last Seen', dataIndex: 'lastSeenAt', render: formatDateTime },
    { title: 'Action', render: (_, row) => <Button type="link" onClick={() => setSelectedId(row.id)}>Detail</Button> },
  ];

  return (
    <AdminPage title="Devices" extra={<Button onClick={() => listQuery.refetch()}>Refresh</Button>}>
      <ErrorAlert error={listQuery.error} />
      <Table rowKey="id" columns={columns} dataSource={listQuery.data?.items ?? []} loading={listQuery.isFetching} pagination={false} />
      <CursorPager
        canPrev={cursors.length > 1}
        canNext={Boolean(listQuery.data?.pageInfo.hasNextPage)}
        loading={listQuery.isFetching}
        onPrev={() => setCursors((items) => items.slice(0, -1))}
        onNext={() => setCursors((items) => [...items, listQuery.data?.pageInfo.nextCursor ?? undefined])}
      />
      <Drawer title="Device Detail" width={760} open={Boolean(selectedId)} onClose={() => setSelectedId(null)}>
        <ErrorAlert error={detailQuery.error} />
        {detailQuery.data ? (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="ID">{detailQuery.data.device.id}</Descriptions.Item>
              <Descriptions.Item label="Owner">{formatNullable(detailQuery.data.device.ownerUserId)}</Descriptions.Item>
              <Descriptions.Item label="Hardware">{detailQuery.data.device.hardwareId}</Descriptions.Item>
              <Descriptions.Item label="Name">{formatNullable(detailQuery.data.device.displayName)}</Descriptions.Item>
              <Descriptions.Item label="Online"><Tag color={detailQuery.data.device.isOnline ? 'green' : 'default'}>{detailQuery.data.device.isOnline ? 'online' : 'offline'}</Tag></Descriptions.Item>
              <Descriptions.Item label="Board">{formatNullable(detailQuery.data.device.boardType)}</Descriptions.Item>
              <Descriptions.Item label="Firmware">{formatNullable(detailQuery.data.device.firmwareVersion)}</Descriptions.Item>
              <Descriptions.Item label="Active Case">{detailQuery.data.activeCase ? `${detailQuery.data.activeCase.title} / ${detailQuery.data.activeCase.version}` : '-'}</Descriptions.Item>
            </Descriptions>
            <JsonCard title="Capability Summary" value={detailQuery.data.capabilitySummary} />
            <JsonCard title="Latest Capability Report" value={detailQuery.data.latestCapabilityReport} />
          </Space>
        ) : null}
      </Drawer>
    </AdminPage>
  );
}
