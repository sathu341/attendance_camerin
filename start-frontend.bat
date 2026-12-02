@echo off
cd /d %~dp0client
if not exist .env copy .env.example .env
npm install
npm run dev
pause
