import React from 'react';
import { STATUSES } from './attendanceService';

export default function AttendanceSummary({ students }) {
  const count = s => students.filter(x => x.status === s).length;
  return (
    <div className="attSummary">
      {STATUSES.map(s => <span key={s} className={s}>{s[0].toUpperCase() + s.slice(1)} <b>{count(s)}</b></span>)}
    </div>
  );
}
