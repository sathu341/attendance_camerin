import 'dotenv/config';import express from 'express';import cors from 'cors';import helmet from 'helmet';
import rateLimit from 'express-rate-limit';import {connectDB} from './config/db.js';
import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import attendanceRoutes from './routes/attendance.js';
import assignmentRoutes from './routes/assignments.js';
import interviewRoutes from './routes/interviews.js';
import reportRoutes from './routes/reports.js';
import managementRoutes from './routes/management.js';
// import adminAuthRoutes from"./routes/adminAuth.cjs"
const app=express();const allowed=(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(',').map(x=>x.trim());


app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'}}));
app.use(cors({origin:(origin,cb)=>!origin||allowed.includes('*')||allowed.includes(origin)?cb(null,true):cb(new Error('Origin not allowed by CORS'))}));
app.use(express.json({limit:'2mb'}));
app.get('/api/health',(req,res)=>res.json({ok:true,app:'CampusIQ API',database:'PostgreSQL'}));
app.use('/api/auth',rateLimit({windowMs:15*60*1000,max:100}),authRoutes);
app.use('/api/students',studentRoutes);app.use('/api/attendance',attendanceRoutes);
// app.use("/api/auth", adminAuthRoutes);
app.use('/api/assignments',assignmentRoutes);app.use('/api/interviews',interviewRoutes);app.use('/api/reports',reportRoutes);app.use('/api/management',managementRoutes);app.use((err,req,res,next)=>{console.error(err);res.status(err.status||(err.name==='MulterError'?400:500)).json({message:err.message||'Server error'});});const port=process.env.PORT||5000;connectDB().then(()=>app.listen(port,'0.0.0.0',()=>console.log(`CampusIQ API listening on port ${port}`))).catch(err=>{console.error('Database connection failed:',err);process.exit(1);});
