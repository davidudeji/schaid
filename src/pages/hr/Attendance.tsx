import UnifiedAttendance from '../attendance/UnifiedAttendance';
import type { AttendanceTab } from '../attendance/types';

export default function HrAttendance({
  mode = 'overview',
}: {
  mode?: 'overview' | 'history' | 'approvals' | 'reports' | 'settings';
}) {
  const tabMap: Record<NonNullable<typeof mode>, AttendanceTab> = {
    overview: 'overview',
    history: 'overview',
    approvals: 'approvals',
    reports: 'reports',
    settings: 'locations',
  };

  return <UnifiedAttendance initialTab={tabMap[mode]} initialScope="staff" />;
}
