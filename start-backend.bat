@echo off
cd /d %~dp0server
if not exist .env copy .env.example .env
npm install
npm run seed
npm run dev
pause
