import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { CaseDeployment } from '../../types/contracts';
import { formatDateTime, formatNullable } from '../../utils/format';

const LIMIT = 20;

const statusColor: Record<CaseDeployment['status'], string> = {
  queued: 'default',
  sent_to_device: 'processing',
  downloading: 'blue',
  applying: 'purple',
  succeeded: 'green',
  failed: 'red',
};

export default function CaseDeploymentsPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors.at(-1);
  const query = useQuery({
    queryKey: ['admin-case-deployments', cursor],
    queryFn: () => adminApi.listCaseDeployments({ cursor, limit: LIMIT }),
  });

  const columns: ColumnsType<CaseDeployment> = [
    { title: 'Deployment ID', dataIndex: 'id' },
    { title: 'Device ID', dataIndex: 'deviceId' },
    { title: 'Case Version ID', dataIndex: 'caseVersionId' },
    { title: 'Status', dataIndex: 'status', render: (value) => <Tag color={statusColor[value as CaseDeployment['status']]}>{value}</Tag> },
    { title: 'Failure', dataIndex: 'failureReason', render: formatNullable },
    { title: 'Device Error', render: (_, row) => formatNullable(row.deviceErrorCode ?? row.deviceErrorMessage) },
    { title: 'Queued', dataIndex: 'queuedAt', render: formatDateTime },
    { title: 'Finished', dataIndex: 'finishedAt', render: formatDateTime },
  ];

  return (
    <AdminPage title="Case Deployments" extra={<Button onClick={() => query.refetch()}>Refresh</Button>}>
      <ErrorAlert error={query.error} />
      <Table rowKey="id" columns={columns} dataSource={query.data?.items ?? []} loading={query.isFetching} pagination={false} scroll={{ x: 1200 }} />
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
