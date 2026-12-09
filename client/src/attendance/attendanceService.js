import api from '../api';

export const STATUSES = ['present', 'absent', 'leave', 'late'];

const errorMessage = (e, fallback) =>
  e.response?.data?.message || (e.request ? 'Cannot reach the server. Check your connection.' : fallback);

const wrap = async (call, fallback) => {
  try {
    return (await call()).data;
  } catch (e) {
    throw new Error(errorMessage(e, fallback));
  }
};

/** Batches the logged-in tutor can take attendance for. */
export const getTutorBatches = () => wrap(() => api.get('/attendance/my-batches'), 'Could not load your batches');

/** Students of a batch plus any attendance already saved for that date. */
export const getBatchAttendance = (batchId, date) =>
  wrap(() => api.get('/attendance/batch', { params: { batchId, date } }), 'Could not load students');

/** Create or update attendance for a whole batch in one request. */
export const submitAttendance = ({ tutorId, batchId, date, records }) =>
  wrap(() => api.post('/attendance/bulk', { tutorId, batchId, date, records }), 'Could not save attendance');
