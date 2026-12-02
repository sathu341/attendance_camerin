# Deployment checklist

- [ ] Push project to a private GitHub repository
- [ ] Create Render PostgreSQL and copy Internal Database URL
- [ ] Create Render Web Service with Root Directory `server`
- [ ] Configure DATABASE_URL, JWT_SECRET, CLIENT_ORIGIN, ADMIN_SETUP_KEY, NODE_ENV
- [ ] Check `/api/health`
- [ ] Create first admin with protected `/api/auth/create-admin`
- [ ] Remove ADMIN_SETUP_KEY after admin creation
- [ ] Create Vercel project with Root Directory `client`
- [ ] Set VITE_API_URL to Render API `/api`
- [ ] Redeploy Vercel
- [ ] Set Render CLIENT_ORIGIN to Vercel domain
- [ ] Test login, student CRUD, attendance, assignments, imports and reports
