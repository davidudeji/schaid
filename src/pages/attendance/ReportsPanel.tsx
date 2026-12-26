import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { apiFetch, getStoredToken } from '../../lib/api';
import type { DepartmentOption, ReportDataResponse } from './types';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1';

const REPORT_TYPES = [
  ['daily', 'Daily Attendance Report'],
  ['weekly', 'Weekly Attendance Report'],
  ['monthly', 'Monthly Attendance Report'],
  ['employee_summary', 'Employee Attendance Summary'],
  ['department_summary', 'Department Attendance Summary'],
  ['late_arrivals', 'Late Arrival Report'],
  ['absences', 'Absence Report'],
  ['early_departures', 'Early Departure Report'],
  ['exceptions', 'Attendance Exception Report'],
  ['corrections', 'Correction Request Report'],
] as const;

interface Props {
  departments: DepartmentOption[];
  defaultFrom: string;
  defaultTo: string;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export default function ReportsPanel({ departments, defaultFrom, defaultTo, onError, onSuccess }: Props) {
  const [reportType, setReportType] = useState<string>('daily');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [departmentId, setDepartmentId] = useState('');
  const [data, setData] = useState<ReportDataResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    onError('');
    try {
      const params = new URLSearchParams({ type: reportType, from, to });
      if (departmentId) params.set('departmentId', departmentId);
      setData(await apiFetch<ReportDataResponse>(`/attendance/reports?${params}`));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, from, to, departmentId, onError]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  async function downloadCsv() {
    onError('');
    try {
      const token = getStoredToken();
      const params = new URLSearchParams({ type: reportType, from, to });
      if (departmentId) params.set('departmentId', departmentId);
      const res = await fetch(`${API_BASE}/attendance/reports/export.csv?${params}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Unable to export CSV report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-${reportType}-${from}-to-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onSuccess(`Exported ${reportType.replace(/_/g, ' ')} CSV with organization metadata.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="foundation-panel" style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="foundation-input"
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          aria-label="Report type"
          style={{ minWidth: 230 }}
        >
          {REPORT_TYPES.map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
        <input className="foundation-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input className="foundation-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        <select className="foundation-input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} aria-label="Department filter">
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <button type="button" className="foundation-secondary" onClick={() => void loadReport()} disabled={loading}>
          <RefreshCw size={14} /> Run report
        </button>
        <button type="button" className="foundation-primary" onClick={() => void downloadCsv()}>
          <Download size={14} /> Export CSV
        </button>
      </section>

      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        {data && (
          <div className="overview-panel-heading">
            <div>
              <p className="overview-eyebrow">{data.organization} · {data.from} to {data.to}</p>
              <h2>{REPORT_TYPES.find(([k]) => k === data.reportType)?.[1] ?? 'Attendance Report'} ({data.rows.length} rows)</h2>
            </div>
            <small className="attendance-muted">Generated {new Date(data.generatedAt).toLocaleString()}</small>
          </div>
        )}
        {loading ? (
          <div style={{ padding: 24 }}>Generating report…</div>
        ) : data && data.rows.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {data.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, ci) => (
                      <td key={ci}>{String(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="attendance-empty">No rows match the selected report parameters.</div>
        )}
      </section>
    </div>
  );
}
