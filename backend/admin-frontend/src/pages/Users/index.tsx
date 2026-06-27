import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { adminApi } from '../../api';
import { AdminPage, CursorPager, ErrorAlert } from '../../components/AdminScaffold';
import type { AdminUser } from '../../types/contracts';
import { formatDateTime, formatNullable } from '../../utils/format';

const LIMIT = 20;

export default function UsersPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors.at(-1);
  const query = useQuery({
    queryKey: ['admin-users', cursor],
    queryFn: () => adminApi.listUsers({ cursor, limit: LIMIT }),
  });

  const columns: ColumnsType<AdminUser> = [
    { title: 'Profile', dataIndex: 'displayName', render: (_, row) => <Space><Avatar src={row.avatarUrl ?? undefined}>{row.displayName?.[0] ?? 'U'}</Avatar>{formatNullable(row.displayName)}</Space> },
    { title: 'Authing Subject', dataIndex: 'authingSubject', render: formatNullable },
    { title: 'Devices', dataIndex: 'deviceCount', render: (value) => <Tag>{value}</Tag> },
    { title: 'Last Device Seen', dataIndex: 'lastDeviceSeenAt', render: formatDateTime },
    { title: 'Created', dataIndex: 'createdAt', render: formatDateTime },
  ];

  return (
    <AdminPage title="Users">
      <ErrorAlert error={query.error} />
      <Table rowKey="id" columns={columns} dataSource={query.data?.items ?? []} loading={query.isFetching} pagination={false} />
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
