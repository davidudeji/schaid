import { Bell, CheckCircle2, Clock, Send } from 'lucide-react';
import type { Notification } from '../../types';

const notifications: Notification[] = [];

export default function Notifications() {
  const sent = notifications.filter((notification) => notification.status === 'sent').length;
  const scheduled = notifications.filter((notification) => notification.status === 'scheduled').length;
  const totalReach = notifications
    .filter((notification) => notification.status === 'sent')
    .reduce((sum, notification) => sum + notification.recipients, 0);

  return (
    <main className="page">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Mass Notifications</h1>
          <p className="page-subtitle">Broadcast updates to students, staff, and parents.</p>
        </div>
        <button className="btn btn-primary" id="btn-compose" disabled>
          <Send size={15} /> Compose
        </button>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Sent</div><div className="stat-value">{sent}</div></div>
            <div className="stat-icon" style={{ background: 'var(--emerald-glow)' }}><CheckCircle2 size={20} style={{ color: 'var(--emerald-400)' }} /></div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Scheduled</div><div className="stat-value">{scheduled}</div></div>
            <div className="stat-icon" style={{ background: 'var(--amber-glow)' }}><Clock size={20} style={{ color: 'var(--amber-400)' }} /></div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Total Reach</div><div className="stat-value">{totalReach.toLocaleString()}</div></div>
            <div className="stat-icon" style={{ background: 'var(--indigo-glow)' }}><Bell size={20} style={{ color: 'var(--indigo-400)' }} /></div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title"><Bell size={15} />Notification History</span>
          <span className="text-muted">{notifications.length} dispatches</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Title</th><th>Channel</th><th>Priority</th><th>Recipients</th><th>Sent At</th><th>Status</th></tr>
            </thead>
            <tbody>
              <tr><td colSpan={6} className="text-muted" style={{ textAlign: 'center', padding: 24 }}>No notifications available yet.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
