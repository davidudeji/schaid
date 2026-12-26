import {
  AlertTriangle,
  ArrowRight,
  CalendarOff,
  CheckCircle2,
  Clock3,
  LogOut,
  Users,
  XCircle,
} from 'lucide-react';
import type { OverviewResponse } from './types';

interface Props {
  overview: OverviewResponse | null;
  loading: boolean;
  onFilterDaily: (statusFilter: string) => void;
}

export default function OverviewPanel({ overview, loading, onFilterDaily }: Props) {
  if (loading && !overview) {
    return (
      <div className="foundation-panel" style={{ padding: 28 }}>
        Loading attendance overview &amp; distribution…
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="attendance-empty foundation-panel">
        No attendance overview data available for the selected date.
      </div>
    );
  }

  const { kpis, distribution } = overview;
  const totalForRatio = Math.max(1, kpis.total);
  const presentPct = Math.round((kpis.present / totalForRatio) * 100);
  const absentPct = Math.round((kpis.absent / totalForRatio) * 100);
  const leavePct = Math.round((kpis.onLeave / totalForRatio) * 100);

  const onTimeTotal = distribution?.onTimeVsLate.onTime ?? kpis.onTime;
  const lateTotal = distribution?.onTimeVsLate.late ?? kpis.late;
  const arrivalsTotal = Math.max(1, onTimeTotal + lateTotal);
  const onTimePct = Math.round((onTimeTotal / arrivalsTotal) * 100);

  const kpiCards = [
    { label: 'Total members', value: kpis.total, detail: `${kpis.geoVerified} geo-verified`, icon: <Users size={16} />, filter: '' },
    { label: 'Present', value: kpis.present, detail: `${presentPct}% of scope`, icon: <CheckCircle2 size={16} />, filter: 'PRESENT' },
    { label: 'Absent', value: kpis.absent, detail: `${absentPct}% of scope`, icon: <XCircle size={16} />, filter: 'ABSENT' },
    { label: 'Late arrivals', value: kpis.late, detail: `${lateTotal} flagged late`, icon: <Clock3 size={16} />, filter: 'LATE' },
    { label: 'On leave / excused', value: kpis.onLeave, detail: `${leavePct}% approved`, icon: <CalendarOff size={16} />, filter: 'ON_LEAVE' },
    { label: 'Early departures', value: kpis.earlyDeparture, detail: `${kpis.openExceptions} exceptions`, icon: <LogOut size={16} />, filter: 'EARLY_DEPARTURE' },
  ];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {overview.holiday && (
        <div className="auth-notice" style={{ borderColor: 'var(--violet-400)', color: 'var(--violet-400)' }}>
          <AlertTriangle size={15} /> Scheduled holiday: <strong>{overview.holiday.title}</strong> — unscheduled absences are exempt.
        </div>
      )}

      {/* 6 Clickable Unique-Employee KPI Cards */}
      <section className="overview-metrics attendance-kpi-grid" aria-label="Attendance overview metrics">
        {kpiCards.map((card) => (
          <button
            type="button"
            className="overview-metric attendance-kpi-btn"
            key={card.label}
            onClick={() => onFilterDaily(card.filter)}
            title={`View ${card.label.toLowerCase()} in Daily Attendance`}
          >
            <div className="overview-metric-heading">
              <span>{card.label}</span>
              <span className="overview-metric-icon">{card.icon}</span>
            </div>
            <strong className="overview-metric-value">{card.value}</strong>
            <div className="overview-metric-detail" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{card.detail}</span>
              <ArrowRight size={12} />
            </div>
          </button>
        ))}
      </section>

      {distribution && (
        <div className="attendance-split-grid">
          {/* Present vs Absent Donut (pure SVG, zero extra dependencies) */}
          <section className="foundation-panel" style={{ padding: 20 }}>
            <div className="attendance-panel-head">
              <div>
                <p className="overview-eyebrow">Distribution</p>
                <h2>Present vs Absent</h2>
              </div>
              <span className="status-badge status-present">{presentPct}% present</span>
            </div>
            <div className="attendance-donut-wrap">
              <div
                className="attendance-donut"
                role="img"
                aria-label={`${kpis.present} present, ${kpis.absent} absent, ${kpis.onLeave} on leave`}
                style={{
                  background: `conic-gradient(
                    var(--emerald-400) 0% ${presentPct}%,
                    var(--rose-400) ${presentPct}% ${presentPct + absentPct}%,
                    var(--violet-400) ${presentPct + absentPct}% ${presentPct + absentPct + leavePct}%,
                    var(--bg-elevated) ${presentPct + absentPct + leavePct}% 100%
                  )`,
                }}
              >
                <div>
                  <strong>{kpis.total}</strong>
                  <span>Unique</span>
                </div>
              </div>
              <div className="attendance-legend">
                <div><i style={{ background: 'var(--emerald-400)' }} /><span>Present / Active</span><strong>{kpis.present}</strong></div>
                <div><i style={{ background: 'var(--rose-400)' }} /><span>Absent</span><strong>{kpis.absent}</strong></div>
                <div><i style={{ background: 'var(--violet-400)' }} /><span>On leave / Excused</span><strong>{kpis.onLeave}</strong></div>
                <div><i style={{ background: 'var(--border-medium)' }} /><span>Exempt / In progress</span><strong>{distribution.presentVsAbsent.other}</strong></div>
              </div>
            </div>
          </section>

          {/* On-Time vs Late + 7-Day Trend */}
          <section className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 16 }}>
            <div className="attendance-panel-head">
              <div>
                <p className="overview-eyebrow">Punctuality</p>
                <h2>On-Time vs Late Arrivals</h2>
              </div>
              <span className="attendance-muted">{onTimeTotal} on time · {lateTotal} late</span>
            </div>
            <div>
              <div className="attendance-stacked-bar" aria-label="On-time versus late ratio">
                <div style={{ width: `${onTimePct}%`, background: 'var(--emerald-400)' }} />
                <div style={{ width: `${100 - onTimePct}%`, background: 'var(--amber-400)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                <span>On-time: {onTimePct}%</span>
                <span>Late: {100 - onTimePct}%</span>
              </div>
            </div>

            <div>
              <p className="overview-eyebrow" style={{ marginBottom: 10 }}>7-Day Attendance Rate</p>
              <div className="attendance-trend-bars">
                {distribution.trend.map((day) => (
                  <div className="attendance-trend-col" key={day.date} title={`${day.date}: ${day.rate}% (${day.present}/${day.total})`}>
                    <div className="attendance-trend-track">
                      <div
                        className="attendance-trend-fill"
                        style={{ height: `${Math.max(day.total > 0 ? 8 : 0, day.rate)}%` }}
                      />
                    </div>
                    <small>{day.date.slice(5)}</small>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Department / Group Comparison */}
      {distribution && distribution.byGroup.length > 0 && (
        <section className="foundation-panel" style={{ padding: 20 }}>
          <div className="attendance-panel-head">
            <div>
              <p className="overview-eyebrow">Comparison</p>
              <h2>Attendance by Department &amp; Class</h2>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
            {distribution.byGroup.map((group) => {
              const rate = group.total > 0 ? Math.round((group.present / group.total) * 100) : 0;
              return (
                <div key={group.name} style={{ display: 'grid', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <strong style={{ color: 'var(--text-primary)' }}>{group.name}</strong>
                    <span className="attendance-muted">
                      {group.present}/{group.total} present · {group.late} late · {group.absent} absent ({rate}%)
                    </span>
                  </div>
                  <div className="attendance-distance-track" style={{ maxWidth: 'none', marginTop: 0 }}>
                    <div
                      className={`attendance-distance-fill ${rate >= 75 ? 'ok' : 'warn'}`}
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
