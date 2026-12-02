import {Router} from 'express';
import multer from 'multer';
import OpenAI from 'openai';
import {pool} from '../config/db.js';

import {auth} from '../middleware/auth.js';
import {asyncHandler} from '../utils/asyncHandler.js';
const router=Router();router.use(auth);
const phases=['soft_skills_hr','technical','optional'];
const phaseLabel=p=>({soft_skills_hr:'Soft skills and HR',technical:'Technical',optional:'Optional'}[p]||'Interview');
const localQuestion=(course,phase)=>({
 soft_skills_hr:['Tell me about yourself and why you chose this career path.','Describe a time you worked through a difficult team situation.','What are your strengths and one area you are improving?'],
 technical:[`Explain a core concept you have learned in ${course}.`,`Describe a practical project related to ${course} and the decisions you made.`,`How would you troubleshoot a problem in a typical ${course} task?`],
 optional:['Describe a project you are proud of.','What would you like to learn next and why?','Do you have any questions for the interviewer?']
}[phase]||[])[Math.floor(Math.random()*3)];
router.post('/question',asyncHandler(async(req,res)=>{
 const {course='General',phase='soft_skills_hr'}=req.body;if(!phases.includes(phase))return res.status(400).json({message:'Invalid interview phase'});
 let question=localQuestion(course,phase);
 if(process.env.OPENAI_API_KEY){try{const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY});const r=await ai.chat.completions.create({model:process.env.OPENAI_MODEL||'gpt-4o-mini',messages:[{role:'system',content:'You are a fair interview coach. Return one clear, age-appropriate interview question only.'},{role:'user',content:`Create one ${phaseLabel(phase)} interview question for a student studying ${course}.`}],temperature:0.7});question=r.choices[0]?.message?.content?.trim()||question;}catch(e){console.error('AI question fallback:',e.message);}}
 res.json({question,phase,course});
}));
router.post('/evaluate',asyncHandler(async(req,res)=>{
 const {studentId,question,answer,phase='soft_skills_hr',course='General',mode='text'}=req.body;
 if(!question||!answer?.trim())return res.status(400).json({message:'Question and answer are required'});
 let evaluation={score:Math.min(95,Math.max(35,Math.round(45+Math.min(answer.trim().split(/\s+/).length,80)*0.55))),feedback:'Your answer addresses the question. Add a specific example, explain your actions and finish with the result to make it stronger.',strengths:['You attempted the question','Your response contains relevant detail'],improvements:['Use a clear beginning, middle and conclusion','Add a real example and measurable outcome']};
 if(process.env.OPENAI_API_KEY){try{const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY});const r=await ai.chat.completions.create({model:process.env.OPENAI_MODEL||'gpt-4o-mini',response_format:{type:'json_object'},messages:[{role:'system',content:'Evaluate a student interview answer fairly and constructively. Return JSON with score (0-100 integer), feedback (string), strengths (array of strings), improvements (array of strings). Do not infer protected traits. Evaluate only answer relevance, clarity, structure and technical correctness.'},{role:'user',content:JSON.stringify({course,phase,question,answer})}]});evaluation={...evaluation,...JSON.parse(r.choices[0].message.content)};}catch(e){console.error('AI evaluation fallback:',e.message);}}
 const target=studentId&&req.user.role==='admin'?studentId:req.user.student;
 if(target){const sr=await pool.query('SELECT id,course FROM students WHERE id=$1',[target]);if(sr.rowCount){const ir=await pool.query('INSERT INTO interviews(student_id,course,phase,question,answer,score,feedback,strengths,improvements,mode) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',[target,sr.rows[0].course,phase,question,answer,evaluation.score,evaluation.feedback,JSON.stringify(evaluation.strengths),JSON.stringify(evaluation.improvements),mode]);evaluation.interviewId=ir.rows[0].id;}}
 res.json(evaluation);
}));
const audioUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:20*1024*1024}});
router.post('/transcribe',audioUpload.single('audio'),asyncHandler(async(req,res)=>{
 if(!req.file)return res.status(400).json({message:'Audio file is required'});
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({message:'Configure OPENAI_API_KEY to enable server-side voice transcription. You can still record and type your answer.'});
 const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
 const file=new File([req.file.buffer],req.file.originalname||'answer.webm',{type:req.file.mimetype||'audio/webm'});
 const result=await ai.audio.transcriptions.create({file,model:process.env.OPENAI_TRANSCRIPTION_MODEL||'whisper-1'});
 res.json({transcript:result.text});
}));
export default router;
