'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';

const roles = ['owner', 'admin', 'analyst', 'viewer'] as const;
type Role = typeof roles[number];
type Member = { userId: string; role: Role };

function RoleOptions() {
  return roles.map(role => <option key={role} value={role}>{role[0].toUpperCase() + role.slice(1)}</option>);
}

export function OrganizationMembers({ org, currentUserId }: { org: string; currentUserId: string }) {
  const path = `v1/organizations/${org}/members`;
  const [members, setMembers] = useState<Member[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api<Member[]>(path).then(result => { if (live) setMembers(result); })
      .catch(() => { if (live) setError('Could not load organization members.'); });
    return () => { live = false; };
  }, [path]);

  async function change(event: FormEvent<HTMLFormElement>, method: 'POST' | 'PATCH' | 'DELETE', member?: Member) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const role = data.get('role') as Role;
    const userId = member?.userId ?? String(data.get('userId') ?? '').trim();
    setError(''); setBusy(true);
    try {
      await api(method === 'POST' ? path : `${path}/${encodeURIComponent(userId)}`,
        method === 'DELETE' ? {} : method === 'POST' ? { userId, role } : { role }, method);
      if (member?.userId === currentUserId) { window.location.reload(); return; }
      setMembers(await api<Member[]>(path));
      if (method === 'POST') form.reset();
    } catch { setError('Could not update membership. Verify the account ID and keep at least one organization owner.'); }
    finally { setBusy(false); }
  }

  return <section className="ub-card" aria-labelledby="membership-heading">
    <h2 id="membership-heading">Organization members</h2>
    <p>Add an existing account using the account ID shared by its user.</p>
    {error && <p role="alert" className="ub-alert">{error}</p>}
    <form className="ub-settings-form" onSubmit={event => change(event, 'POST')}>
      <label>Account ID <input name="userId" autoComplete="off" required maxLength={128} /></label>
      <label>New member role <select name="role" defaultValue="viewer"><RoleOptions /></select></label>
      <button className="ub-btn-primary" disabled={busy}>Add member</button>
    </form>
    <div className="ub-divider" />
    {members === undefined ? !error && <p role="status">Loading members…</p> : <ul>
      {members.map(member => <li key={member.userId}>
        <form className="ub-settings-form" onSubmit={event => change(event, 'PATCH', member)}>
          <label>Role for {member.userId} <select key={member.role} name="role" defaultValue={member.role}><RoleOptions /></select></label>
          <button className="ub-btn-secondary" disabled={busy}>Save role</button>
        </form>
        <form onSubmit={event => change(event, 'DELETE', member)}>
          <button className="ub-btn-secondary" disabled={busy} aria-label={`Remove member ${member.userId}`}>Remove member</button>
        </form>
      </li>)}
    </ul>}
  </section>;
}
