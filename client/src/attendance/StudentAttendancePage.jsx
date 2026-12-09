import React, { useCallback, useEffect, useRef, useState } from 'react';
import AttendanceFilters from './AttendanceFilters';
import AttendanceTable from './AttendanceTable';
import AttendanceSummary from './AttendanceSummary';
import { getTutorBatches, getBatchAttendance, submitAttendance } from './attendanceService';
import './attendance.css';

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function StudentAttendancePage({ user }) {
  const today = localToday();
  const [date, setDate] = useState(today);
  const [batchId, setBatchId] = useState('');
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const requestId = useRef(0);

  useEffect(() => {
    getTutorBatches().then(setBatches).catch(e => setError(e.message));
  }, []);

  // Browser-level warning for refresh / tab close with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const load = useCallback(async (nextDate, nextBatch) => {
    const id = ++requestId.current;
    setError(''); setMessage(''); setDirty(false);
    if (!nextDate || !nextBatch) { setStudents([]); setLoaded(false); setLoading(false); return; }
    setLoading(true); setLoaded(false);
    try {
      const data = await getBatchAttendance(nextBatch, nextDate);
      if (id !== requestId.current) return; // a newer selection superseded this one
      setStudents(data.students.map(s => ({ ...s, status: s.status || 'present' })));
      setAlreadySaved(data.alreadySaved);
      setLoaded(true);
    } catch (e) {
      if (id !== requestId.current) return;
      setStudents([]); setError(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  const confirmDiscard = () => !dirty || window.confirm('You have unsaved attendance changes. Discard them?');
  const changeDate = v => { if (v !== date && confirmDiscard()) { setDate(v); load(v, batchId); } };
  const changeBatch = v => { if (v !== batchId && confirmDiscard()) { setBatchId(v); load(date, v); } };

  const setStatus = useCallback((studentId, status) => {
    setDirty(true); setMessage('');
    setStudents(list => list.map(s => (s.studentId === studentId ? { ...s, status } : s)));
  }, []);
  const setNotes = useCallback((studentId, notes) => {
    setDirty(true); setMessage('');
    setStudents(list => list.map(s => (s.studentId === studentId ? { ...s, notes } : s)));
  }, []);
  const markAll = status => { setDirty(true); setMessage(''); setStudents(list => list.map(s => ({ ...s, status }))); };

  const submit = async () => {
    if (submitting || !students.length) return;
    setSubmitting(true); setError(''); setMessage('');
    try {
      await submitAttendance({
        tutorId: user.id || user._id, batchId, date,
        records: students.map(s => ({ studentId: s.studentId, status: s.status, notes: s.notes.trim() })),
      });
      setDirty(false); setAlreadySaved(true);
      setMessage(`Attendance ${alreadySaved ? 'updated' : 'saved'} for ${students.length} students.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const batchName = batches.find(b => b._id === batchId)?.name;

  return (
    <div className="panel attPage">
      <div className="toolbar"><div><h2>Student Attendance</h2><p>Mark attendance for a batch, one day at a time</p></div></div>
      <AttendanceFilters date={date} batchId={batchId} batches={batches} maxDate={today}
        disabled={loading || submitting} onDateChange={changeDate} onBatchChange={changeBatch} />

      {error && <div className="attAlert error" role="alert">{error}</div>}
      {message && <div className="attAlert success" role="status">{message}</div>}

      {!batchId || !date ? <p className="attEmpty">Select a date and batch to view students</p>
        : loading ? <div className="attEmpty"><span className="attSpinner" aria-hidden="true" /> Loading students…</div>
        : loaded && !students.length ? <p className="attEmpty">No students in this batch</p>
        : loaded && (
          <>
            {alreadySaved && <div className="attAlert info">Attendance for {batchName} on {date} was already recorded — you are editing the saved version.</div>}
            <div className="attBar">
              <AttendanceSummary students={students} />
              <div className="attQuick">
                <button type="button" className="outline" disabled={submitting} onClick={() => markAll('present')}>Mark all as Present</button>
                <button type="button" className="outline" disabled={submitting} onClick={() => markAll('absent')}>Mark all as Absent</button>
              </div>
            </div>
            <AttendanceTable students={students} disabled={submitting} onStatus={setStatus} onNotes={setNotes} />
            <div className="attFooter">
              {dirty && <span className="attDirty">Unsaved changes</span>}
              <button type="button" className="primary attSubmit" disabled={submitting} onClick={submit}>
                {submitting ? 'Saving…' : alreadySaved ? 'Update Attendance' : 'Submit Attendance'}
              </button>
            </div>
          </>
        )}
    </div>
  );
}
