import React from 'react';

export default function AttendanceFilters({ date, batchId, batches, maxDate, disabled, onDateChange, onBatchChange }) {
  return (
    <div className="attFilters">
      <label>
        <span>Date</span>
        <input type="date" value={date} max={maxDate} disabled={disabled}
          onChange={e => e.target.value && e.target.value <= maxDate && onDateChange(e.target.value)} />
      </label>
      <label>
        <span>Batch</span>
        <select value={batchId} disabled={disabled} onChange={e => onBatchChange(e.target.value)}>
          <option value="">{batches.length ? 'Select batch' : 'No batches assigned'}</option>
          {batches.map(b => <option key={b._id} value={b._id}>{b.name}{b.course ? ` — ${b.course}` : ''}</option>)}
        </select>
      </label>
    </div>
  );
}
