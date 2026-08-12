# Finance App

A full-stack finance management application with a React frontend and Python/Flask backend, powered by Supabase.

## 🏗️ Project Structure

```
finance/
├── frontend/        # React + Vite app (deployed on Vercel)
├── backend/         # Python Flask API (deployed on Render)
└── supabase/        # Database schema
```

## ⚙️ Tech Stack

- **Frontend**: React, Vite, TailwindCSS
- **Backend**: Python, Flask, Flask-JWT-Extended, bcrypt
- **Database**: Supabase (PostgreSQL)
- **Deployment**: Vercel (frontend) + Render (backend)

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js ≥ 18
- Python ≥ 3.9
- A [Supabase](https://supabase.com) project

---

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Fill in your .env values
python app.py
```

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000
npm run dev
```

---

## 🌐 Deployment

### Frontend → Vercel
- Connect this repo to [Vercel](https://vercel.com)
- Set **Root Directory** to `frontend`
- Add environment variable: `VITE_API_URL=https://your-backend.onrender.com`

### Backend → Render
- Connect this repo to [Render](https://render.com)
- Set **Root Directory** to `backend`
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `python app.py`
- Add all variables from `backend/.env.example` in the Render dashboard

---

## 🔐 Environment Variables

**Backend** (`backend/.env` — never commit this):
| Variable | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_KEY` | Your Supabase anon key |
| `JWT_SECRET_KEY` | A strong random secret for JWT signing |
| `PORT` | Port to run the server on (default: 5000) |

**Frontend** (`frontend/.env` — never commit this):
| Variable | Description |
|---|---|
| `VITE_API_URL` | URL of your deployed Flask backend |
