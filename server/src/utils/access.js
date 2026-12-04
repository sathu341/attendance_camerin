import {pool} from '../config/db.js';
// Only an admin sees every student; other staff see the students they created.
export const seesAllStudents=user=>user.role==='admin';
export async function canAccessStudent(user,studentId){
  const r=await pool.query('SELECT 1 FROM students WHERE id=$1 AND ($2::boolean OR created_by=$3)',[studentId,seesAllStudents(user),user.id]);
  return r.rowCount>0;
}
