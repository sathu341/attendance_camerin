import {Router} from 'express';import bcrypt from 'bcryptjs';import jwt from 'jsonwebtoken';import {body,validationResult} from 'express-validator';import {pool} from '../config/db.js';import {auth} from '../middleware/auth.js';import {asyncHandler} from '../utils/asyncHandler.js';
const router=Router(),tokenFor=u=>jwt.sign({id:u.id,role:u.role},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'7d'}),safe=u=>({id:u.id,name:u.name,email:u.email,role:u.role,studentId:u.student_id||null});
router.post('/register',body('name').trim().notEmpty(),body('email').isEmail(),body('password').isLength({min:8}),asyncHandler(async(req,res)=>{if(!validationResult(req).isEmpty())return res.status(400).json({message:'Enter a name, valid email and password (minimum 8 characters).'});const email=req.body.email.toLowerCase().trim();if((await pool.query('SELECT 1 FROM users WHERE email=$1',[email])).rowCount)return res.status(409).json({message:'An account already exists for this email.'});const sr=await pool.query('SELECT * FROM students WHERE email=$1',[email]);if(!sr.rowCount)return res.status(404).json({message:'No student profile found for this email. Ask your institute administrator to add you first.'});const s=sr.rows[0],r=await pool.query('INSERT INTO users(name,email,password_hash,role,student_id) VALUES($1,$2,$3,$4,$5) RETURNING id,name,email,role,student_id',[s.full_name,email,await bcrypt.hash(req.body.password,12),'student',s.id]);const u=r.rows[0];res.status(201).json({token:tokenFor(u),user:safe(u)});}));
router.post('/login',body('email').isEmail(),body('password').notEmpty(),asyncHandler(async(req,res)=>{const r=await pool.query('SELECT * FROM users WHERE email=$1',[String(req.body.email).toLowerCase().trim()]);const u=r.rows[0];if(!u||!(await bcrypt.compare(req.body.password,u.password_hash)))return res.status(401).json({message:'Invalid email or password.'});res.json({token:tokenFor({id:u.id,role:u.role}),user:safe({id:u.id,name:u.name,email:u.email,role:u.role,student_id:u.student_id})});}));
router.post('/create-admin',asyncHandler(async(req,res)=>{if(!process.env.ADMIN_SETUP_KEY||req.headers['x-setup-key']!==process.env.ADMIN_SETUP_KEY)return res.status(403).json({message:'Admin setup is disabled or setup key is incorrect.'});const email=String(req.body.email||'').toLowerCase().trim();if(!email||!req.body.password||String(req.body.password).length<12)return res.status(400).json({message:'Provide email and a password of at least 12 characters.'});try{const r=await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,name,email,role,student_id',[req.body.name||'Institute Admin',email,await bcrypt.hash(req.body.password,12),'admin']);res.status(201).json({message:'Admin created',user:safe(r.rows[0])});}catch(e){if(e.code==='23505')return res.status(409).json({message:'This account already exists.'});throw e;}}));
// Register a new admin.
// Allowed when EITHER:
//   1. the caller is signed in as an existing admin (Authorization: Bearer <token>), OR
//   2. the caller sends the correct one-time setup key (x-setup-key header = ADMIN_SETUP_KEY),
//      which is how the very first admin is bootstrapped.
async function adminRegistrationAllowed(req){
  const setupKey=process.env.ADMIN_SETUP_KEY;
  if(setupKey&&req.headers['x-setup-key']===setupKey)return true;
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if(!token)return false;
  try{
    const p=jwt.verify(token,process.env.JWT_SECRET);
    const r=await pool.query('SELECT role FROM users WHERE id=$1',[p.id]);
    return r.rows[0]?.role==='admin';
  }catch{return false;}
}

router.post('/register-admin',
  body('name').trim().notEmpty().withMessage('Name is required.'),
  body('email').trim().isEmail().withMessage('A valid email is required.'),
  body('password').isLength({min:12}).withMessage('Password must be at least 12 characters.'),
  asyncHandler(async(req,res)=>{
    if(!(await adminRegistrationAllowed(req)))
      return res.status(403).json({message:'Only an existing admin or a valid setup key can register an admin.'});
    const errors=validationResult(req);
    if(!errors.isEmpty())
      return res.status(400).json({message:errors.array()[0].msg,errors:errors.array()});
    const name=req.body.name.trim();
    const email=req.body.email.toLowerCase().trim();
    try{
      const r=await pool.query(
        'INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,name,email,role,student_id',
        [name,email,await bcrypt.hash(req.body.password,12),'admin']
      );
      const u=r.rows[0];
      res.status(201).json({message:'Admin registered successfully.',token:tokenFor(u),user:safe(u)});
    }catch(e){
      if(e.code==='23505')return res.status(409).json({message:'An account already exists for this email.'});
      throw e;
    }
  })
);

router.get('/me',auth,(req,res)=>res.json({user:{id:req.user.id,name:req.user.name,email:req.user.email,role:req.user.role,studentId:req.user.student}}));export default router;
