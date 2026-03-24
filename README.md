# Skillproof — AI-Powered Hiring Platform

Skillproof is a premium hire-tech platform that uses AI to analyze developer projects and GitHub to verify ownership and contributions.

## 🚀 Features

- **🤖 AI Project Analysis**: Extract skills and complexity directly from ZIP uploads.
- **🐙 GitHub Verification**: Verify repo ownership, contribution counts, and commit ratios.
- **🏆 Trust Scoring**: Combines AI insights with real-world Git metadata for a "Proof of Skill".
- **📊 Match Scoring**: Ranks applicants for recruiters based on skill match (40%), project quality (25%), and verification status (20%).
- **💎 Premium UI**: Modern dark-mode experience with glassmorphism, real-time animations, and **Lucide Icons**.

---

## 🛠 Tech Stack

- **Frontend**: Vanilla HTML, CSS, JavaScript (Tailwind-inspired custom design system), **Lucide Icons**.
- **Backend**: Node.js, Express, JWT, Multer.
- **AI Service**: Python, Flask (ZIP Analysis, Language/Framework detection).
- **Database**: MySQL.

---

## ⚙️ Setup Instructions

### 1. Database Setup (MySQL)
- Ensure MySQL is running.
- Create the database and tables:
  ```bash
  mysql -u root -p < database/schema.sql
  ```

### 2. AI Service Setup (Python)
- Navigate to `ai-service/`.
- **Fix Python Path (If needed)**:
  If `python` or `pip` is not recognized, run this in your PowerShell:
  ```powershell
  $env:Path += ";C:\Users\Sameera\AppData\Local\Programs\Python\Python315;C:\Users\Sameera\AppData\Local\Programs\Python\Python315\Scripts"
  ```
- Install dependencies:
  ```bash
  python -m pip install -r requirements.txt
  ```
- Start the service:
  ```bash
  python app.py
  ```
- *Runs on http://localhost:5001*



### 3. Backend Setup (Node.js)
- Navigate to `backend/`.
- Install dependencies:
  ```bash
  npm install
  ```
- Setup Environment:
  - Copy `.env.example` to `.env`.
  - Update `DB_PASSWORD` and `GITHUB_TOKEN` (highly recommended for API limit avoid).
- Start the server:
  ```bash
  npm start
  ```
- *Runs on http://localhost:3001*

### 4. Frontend
- Simply open `frontend/index.html` in any modern browser.

---

## 🔒 Security & Privacy
- Uploaded ZIP files are processed in a temporary directory and **permanently deleted** immediately after analysis.
- Only technical metadata (languages, frameworks, file counts) is stored.
- Secure JWT-based authentication.

---

## 👨‍💻 Developed by
Skillproof Team & AI Assistant
