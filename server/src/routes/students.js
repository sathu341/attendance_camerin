import {Router} from 'express';import multer from 'multer';import XLSX from 'xlsx';import {pool} from '../config/db.js';import {auth,staffOnly} from '../middleware/auth.js';import {asyncHandler} from '../utils/asyncHandler.js';import {seesAllStudents,canAccessStudent} from '../utils/access.js';
const router=Router(),upload=multer({storage:multer.memoryStorage(),limits:{fileSize:(Number(process.env.MAX_UPLOAD_MB)||10)*1024*1024},fileFilter:(q,f,cb)=>/\.(xlsx|xls|csv)$/i.test(f.originalname)?cb(null,true):cb(new Error('Upload .xlsx, .xls or .csv files only.'))});router.use(auth);
// Course and batch must come from the lists the admin maintains.
async function courseBatchError(course,batch){
  if(course&&course!=='Unassigned'&&!(await pool.query('SELECT 1 FROM courses WHERE name=$1 AND active=true',[course])).rowCount)return `Course "${course}" is not in the course list.`;
  if(batch){
    const r=await pool.query('SELECT course FROM batches WHERE name=$1 AND active=true',[batch]);
    if(!r.rowCount)return `Batch "${batch}" is not in the batch list.`;
    if(r.rows[0].course&&course&&r.rows[0].course!==course)return `Batch "${batch}" belongs to the course "${r.rows[0].course}".`;
  }
  return null;
}
const columns='s.id AS _id,s.student_code AS "studentCode",s.full_name AS "fullName",s.email,s.phone,s.course,s.batch,s.joined_at AS "joinedAt",s.active,s.created_at AS "createdAt"';
router.get('/',asyncHandler(async(req,res)=>{
  const r=['admin','subadmin','tutor'].includes(req.user.role)
    ?await pool.query(`SELECT ${columns},u.name AS "createdByName" FROM students s LEFT JOIN users u ON u.id=s.created_by WHERE $1::boolean OR s.created_by=$2 ORDER BY s.created_at DESC`,[seesAllStudents(req.user),req.user.id])
    :await pool.query(`SELECT ${columns} FROM students s WHERE s.id=$1`,[req.user.student]);
  res.json(r.rows);
}));
router.post('/',staffOnly,asyncHandler(async(req,res)=>{
  const {studentCode,fullName,email,course,batch,phone}=req.body;
  if(!fullName?.trim()||!email?.trim()||!course)return res.status(400).json({message:'Student name, email and course are required.'});
  const invalid=await courseBatchError(course,batch);
  if(invalid)return res.status(400).json({message:invalid});
  const code=(studentCode||`CIQ-${Date.now().toString().slice(-8)}`).trim();
  try{
    const r=await pool.query('INSERT INTO students(student_code,full_name,email,course,batch,phone,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id AS _id,student_code AS "studentCode",full_name AS "fullName",email,course,batch,phone,created_at AS "createdAt"',[code,fullName.trim(),email.toLowerCase().trim(),course,batch||'',phone||'',req.user.id]);
    res.status(201).json(r.rows[0]);
  }catch(e){
    if(e.code==='23505')return res.status(409).json({message:e.constraint?.includes('student_code')?'Student ID already exists.':'A student with this email already exists.'});
    throw e;
  }
}));
router.put('/:id',staffOnly,asyncHandler(async(req,res)=>{
  const b=req.body;
  if(!(await canAccessStudent(req.user,req.params.id)))return res.status(404).json({message:'Student not found'});
  const invalid=await courseBatchError(b.course,b.batch);
  if(invalid)return res.status(400).json({message:invalid});
  const r=await pool.query('UPDATE students SET student_code=COALESCE($2,student_code),full_name=COALESCE($3,full_name),email=COALESCE($4,email),course=COALESCE($5,course),batch=COALESCE($6,batch),phone=COALESCE($7,phone),active=COALESCE($8,active),updated_at=NOW() WHERE id=$1 RETURNING id AS _id,student_code AS "studentCode",full_name AS "fullName",email,course,batch,phone,active',[req.params.id,b.studentCode,b.fullName,b.email?.toLowerCase(),b.course,b.batch,b.phone,b.active]);
  res.json(r.rows[0]);
}));
router.delete('/:id',staffOnly,asyncHandler(async(req,res)=>{
  if(!(await canAccessStudent(req.user,req.params.id)))return res.status(404).json({message:'Student not found'});
  await pool.query('DELETE FROM students WHERE id=$1',[req.params.id]);
  res.json({message:'Student deleted'});
}));
router.post('/import',staffOnly,upload.single('file'),asyncHandler(async(req,res)=>{if(!req.file)return res.status(400).json({message:'Choose an Excel or CSV file.'});const wb=XLSX.read(req.file.buffer,{type:'buffer',cellDates:true}),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});if(!rows.length)return res.status(400).json({message:'The first worksheet is empty.'});const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''),pick=(row,a)=>{for(const k of Object.keys(row))if(a.includes(norm(k)))return row[k];return '';};let created=0,updated=0,attendanceAdded=0,skipped=0;const errors=[];for(let i=0;i<rows.length;i++){const row=rows[i],name=String(pick(row,['name','fullname','studentname'])).trim(),email=String(pick(row,['email','emailaddress'])).trim().toLowerCase();if(!name||!email||!email.includes('@')){skipped++;errors.push(`Row ${i+2}: valid Name and Email are required`);continue;}const c=String(pick(row,['studentid','studentcode','id'])||`CIQ-${email.replace(/[^a-z0-9]/g,'').slice(0,14)}`).trim(),course=String(pick(row,['course','coursename'])||'Unassigned').trim();try{const batch=String(pick(row,['batch','batchname'])||'').trim();const invalid=await courseBatchError(course,batch);if(invalid){skipped++;errors.push(`Row ${i+2}: ${invalid}`);continue;}const owner=await pool.query('SELECT created_by FROM students WHERE email=$1',[email]);if(owner.rowCount&&!seesAllStudents(req.user)&&owner.rows[0].created_by!==req.user.id){skipped++;errors.push(`Row ${i+2}: this student was added by another staff member`);continue;}const sr=await pool.query('INSERT INTO students(student_code,full_name,email,course,batch,created_by) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,course=EXCLUDED.course,updated_at=NOW() RETURNING id,(xmax=0) AS inserted',[c,name,email,course,batch,req.user.id]);const student=sr.rows[0];if(student.inserted)created++;else updated++;const dv=pick(row,['attendancedate','date']),st=String(pick(row,['attendancestatus','status','attendance'])||'').trim().toLowerCase();if(dv&&['present','absent','late','leave'].includes(st)){const d=dv instanceof Date?dv:new Date(dv);if(!Number.isNaN(d.getTime())){await pool.query('INSERT INTO attendance(student_id,date,status) VALUES($1,$2,$3) ON CONFLICT(student_id,date) DO UPDATE SET status=EXCLUDED.status',[student.id,d.toISOString().slice(0,10),st[0].toUpperCase()+st.slice(1)]);attendanceAdded++;}}}catch(e){skipped++;errors.push(`Row ${i+2}: ${e.code==='23505'?'duplicate student ID/email':e.message}`);}}res.json({message:'Import completed',created,updated,attendanceAdded,skipped,errors:errors.slice(0,30)});}));export default router;
