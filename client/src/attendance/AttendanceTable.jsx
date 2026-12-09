import React from 'react';
import AttendanceRow from './AttendanceRow';

export default function AttendanceTable({ students, disabled, onStatus, onNotes }) {
  return (
    <div className="attTableWrap">
      <table className="attTable">
        <thead>
          <tr><th>#</th><th>Student Name</th><th>Present</th><th>Absent</th><th>Leave</th><th>Late</th><th>Notes</th></tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <AttendanceRow key={s.studentId} index={i} student={s} disabled={disabled} onStatus={onStatus} onNotes={onNotes} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
