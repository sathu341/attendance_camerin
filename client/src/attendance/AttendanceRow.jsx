import React from 'react';
import { STATUSES } from './attendanceService';

const LABEL = { present: 'Present', absent: 'Absent', leave: 'Leave', late: 'Late' };

function AttendanceRow({ index, student, disabled, onStatus, onNotes }) {
  const name = `status-${student.studentId}`;
  return (
    <tr className={`attRow ${student.status}`}>
      <td className="attIdx">{index + 1}</td>
      <td className="attName" data-label="Student">
        <b>{student.fullName}</b>
        {student.studentCode && <small>{student.studentCode}</small>}
      </td>
      {STATUSES.map(s => (
        <td key={s} className={`attRadio ${s}`}>
          <label>
            <input type="radio" name={name} value={s} checked={student.status === s} disabled={disabled}
              onChange={() => onStatus(student.studentId, s)} aria-label={`${LABEL[s]} — ${student.fullName}`} />
            <span className="attRadioText">{LABEL[s]}</span>
          </label>
        </td>
      ))}
      <td className="attNotes">
        <input type="text" value={student.notes} placeholder="Optional note" maxLength={500} disabled={disabled}
          aria-label={`Note for ${student.fullName}`} onChange={e => onNotes(student.studentId, e.target.value)} />
      </td>
    </tr>
  );
}

export default React.memo(AttendanceRow);
