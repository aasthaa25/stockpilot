import { useState } from 'react';
import { Users } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { formatDate, initials, timeAgo } from '../lib/format';
import { PageHeader, Card, Table, Th, Td } from '../components/ui/Layout';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/Feedback';
import { Badge, RoleBadge } from '../components/ui/Badge';

const ROLE_HELP = [
  ['Admin', 'Full access, including deleting records and managing users.'],
  ['Manager', 'Manage products & warehouses, all stock operations incl. transfers and adjustments.'],
  ['Staff', 'View everything and record stock in / stock out.'],
];

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const { data: users, error, initialLoading, refetch } = useApi('/users');
  const [savingId, setSavingId] = useState(null);

  const update = async (u, patch, label) => {
    setSavingId(u._id);
    try {
      await api.patch(`/users/${u._id}`, patch);
      toast.success('User updated', `${u.name}: ${label}`);
      refetch();
    } catch (err) {
      toast.error('Update failed', getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <PageHeader title="Users & roles" description="Control who can do what in StockPilot. Permissions are enforced by the API." />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {ROLE_HELP.map(([r, d]) => (
          <div key={r} className="rounded-xl border border-slate-200 bg-white p-4">
            <RoleBadge role={r.toLowerCase()} />
            <p className="mt-2 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </div>
      <Card>
        {initialLoading ? (
          <TableSkeleton cols={4} />
        ) : error && !users ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : users.length === 0 ? (
          <EmptyState icon={Users} title="No users" />
        ) : (
          <Table>
            <thead className="border-b border-slate-100">
              <tr><Th>User</Th><Th>Role</Th><Th>Status</Th><Th>Last sign-in</Th><Th>Joined</Th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isMe = u._id === me._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 items-center justify-center rounded-full bg-navy-100 text-xs font-semibold text-navy-700">{initials(u.name)}</div>
                        <div>
                          <p className="font-medium text-slate-900">{u.name} {isMe && <Badge tone="blue">You</Badge>}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      {isMe ? <RoleBadge role={u.role} /> : (
                        <select
                          value={u.role}
                          disabled={savingId === u._id}
                          onChange={(e) => update(u, { role: e.target.value }, `role set to ${e.target.value}`)}
                          className="h-8 rounded-lg border border-slate-300 bg-white px-2 pr-7 text-sm capitalize focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                          aria-label={`Role for ${u.name}`}
                        >
                          <option value="admin">Admin</option>
                          <option value="manager">Manager</option>
                          <option value="staff">Staff</option>
                        </select>
                      )}
                    </Td>
                    <Td>
                      {isMe ? <Badge tone="green">Active</Badge> : (
                        <button
                          type="button"
                          disabled={savingId === u._id}
                          onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? 'account disabled' : 'account enabled')}
                          className="group inline-flex items-center gap-2 text-sm"
                          aria-label={`${u.isActive ? 'Disable' : 'Enable'} ${u.name}`}
                        >
                          <span className={`relative h-5 w-9 rounded-full transition ${u.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                            <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${u.isActive ? 'left-[18px]' : 'left-0.5'}`} />
                          </span>
                          <span className="text-slate-600">{u.isActive ? 'Active' : 'Disabled'}</span>
                        </button>
                      )}
                    </Td>
                    <Td className="text-slate-500">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</Td>
                    <Td className="text-slate-500">{formatDate(u.createdAt)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
