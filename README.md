# 🏛️ City Watch - Civic Infrastructure Issue Platform

![City Watch](https://img.shields.io/badge/City%20Watch-Civic%20Tech-blue)
![Status](https://img.shields.io/badge/Status-Production%20Ready-green)
![Python](https://img.shields.io/badge/Python-3.9+-green)
![React](https://img.shields.io/badge/React-18+-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-7.0+-green)
![License](https://img.shields.io/badge/License-MIT-blue)

## Overview

**City Watch** is a full-featured AI-powered civic infrastructure issue escalation platform that empowers citizens to report local problems and enables government departments to respond efficiently.

Citizens report issues (potholes, road damage, utilities, hazards, etc.) with photos/videos and location. The system uses **Google Gemini AI** for intelligent classification and prioritization, then routes issues through a streamlined workflow to appropriate departments for rapid resolution.

### What's Inside

- ✅ **Intelligent Issue Classification** - AI automatically categorizes and prioritizes complaints
- ✅ **Real-time Tracking** - Citizens track their complaints from submission to resolution  
- ✅ **Interactive Heatmap** - Visualize all civic issues geographically
- ✅ **Streamlined Workflow** - 5-tier role-based system for efficient routing
- ✅ **Worker Assignment** - Dept admins assign to workers with simple dropdown
- ✅ **Team Chat** - Workers and admins communicate seamlessly
- ✅ **Citizen Ratings** - Visible to all roles for transparency
- ✅ **Public Stats** - Citizens can view resolution rates and trends

---

## ✨ Key Features

### 👤 For Citizens
- 📸 **Smart Reporting** - Upload photos/videos with GPS location and department selection
- 🔍 **Real-time Tracking** - Track status with unique tracking ID
- 🗺️ **Interactive Heatmap** - See all issues in your area on a live map
- ⭐ **Review System** - Rate work quality after resolution (1-5 stars)
- 📊 **Public Dashboard** - View department performance and resolution statistics

### 🧑‍🔧 For Department Workers
- 📋 **Task Dashboard** - View assigned complaints in one place
- 💬 **Team Chat** - Direct communication with department admin
- 🏁 **Issue Resolution** - Complete complaints with photo documentation
- ⭐ **See Ratings** - View citizen feedback on your work
- 📊 **Performance Metrics** - Track personal resolution stats

### 👨‍💼 For Department Admins
- 📥 **New Issues Tab** - Review newly submitted complaints for their department
- ⚙️ **Active Tab** - View assigned/in-progress complaints
- 👷 **Workers Tab** - Manage team roster and workload
- 🔄 **Smart Assignment** - Dropdown worker selection with performance metrics
- 💬 **Team Chat** - Communicate with workers during resolution
- ⭐ **See Ratings** - Monitor citizen feedback
- 📊 **Department Analytics** - Workload, resolution rates, team performance

### 🏢 For Super Admins
- 🌍 **System Dashboard** - Platform-wide metrics and overview
- 📊 **By Department View** - Drill down into each department's status
- 🔍 **Dispute Management** - Handle rejected complaints and appeals
- ⚡ **High Priority View** - Focus on critical/escalated issues
- 👤 **User Management** - Search and promote users to admin/worker roles
- ⭐ **See Ratings** - View all citizen feedback across system

### 🤖 AI-Powered Intelligence
- **Smart Classification** - Categorizes issues (Pothole, Flooding, Utilities, Traffic, etc.)
- **Severity Assessment** - Low → Medium → High → Critical
- **Duplicate Detection** - Finds and links similar complaints
- **Location Sensitivity** - Adjusts priority based on proximity to sensitive areas
- **Confidence Scoring** - Flags uncertain classifications for manual review

---

## 🏗️ Architecture

### Technology Stack

**Frontend**
- React 18 with Vite (fast development)
- Tailwind CSS + dark theme
- Zustand for state management
- React Router for navigation
- Leaflet + Leaflet.heat for interactive maps
- Axios for API communication

**Backend**
- FastAPI (modern, fast Python framework)
- MongoDB (flexible document storage)
- Google Gemini AI (intelligent classification)
- JWT (secure authentication)
- Pydantic (data validation)

**Infrastructure**
- Docker & Docker Compose
- Static file serving via FastAPI
- Environment-based configuration

### Database Schema

**Complaints** - Core issue tracking
```javascript
{
  tracking_id: "CIV-2024-AB12",
  user_id: "citizen_id",
  status: "Assigned",  // Submitted → Under Review → Assigned → In Progress → Resolved
  department: "Roads & Transportation",  // User's selected department
  issue_type: "Pothole",
  severity: "High",  // Low, Medium, High, Critical
  priority_score: 7.5,  // 1-10 scale
  latitude: 28.7041,
  longitude: 77.1025,
  address: "Main Street",
  description: "Large pothole blocking lane",
  image_url: "img_abc123.jpg",
  assigned_to: "worker_id",  // Worker handling this issue
  rating: 4,  // Citizen's 1-5 star rating
  timeline: [  // Audit trail of all status changes
    { status: "Submitted", updated_by: "user_id", note: "...", timestamp: "..." }
  ],
  created_at: "2024-01-01T12:00:00Z",
  resolved_at: "2024-01-03T14:30:00Z"
}
```

**Users** - 5-tier role hierarchy
```javascript
{
  email: "user@example.com",
  password: "hashed_password",
  full_name: "User Name",
  role: "civilian",  // civilian, citizen, department_worker, department_admin, super_admin
  department_id: "dept_id",  // For workers/admins
  created_at: "2024-01-01T12:00:00Z"
}
```

**Departments**
```javascript
{
  name: "Roads & Transportation",
  admin_id: "admin_user_id",
  contact_email: "roads@city.gov",
  active: true
}
```

---

## 🔄 Complaint Workflow

```
CITIZEN
  ↓ (selects department)
  ↓ (uploads photo, describes issue)
  ✓ Submitted
    ↓
SYSTEM
  ↓ (AI analyzes image)
  ↓ (classifies issue type & severity)
  ↓ (routes to selected department)
  ✓ Assigned
    ↓
DEPT ADMIN
  ↓ (reviews new complaint)
  ↓ (selects worker from dropdown)
  ✓ Assigned to Worker
    ↓
WORKER
  ↓ (receives assignment)
  ↓ (chats with admin for clarification)
  ✓ In Progress
    ↓
  ✓ Resolved (uploads completion photo)
    ↓
CITIZEN
  ✓ Rates work quality (1-5 stars)
    ↓
ALL ROLES CAN SEE RATING
```

---

## 📁 Project Structure

```
City Watch/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.jsx
│   │   │   ├── SubmitComplaint.jsx      # Citizen reporting
│   │   │   ├── TrackComplaint.jsx       # Tracking with rating
│   │   │   ├── Heatmap.jsx              # Interactive map
│   │   │   ├── WorkerDashboard.jsx      # Worker tasks
│   │   │   ├── DepartmentAdminDashboard.jsx  # Dept admin panel
│   │   │   ├── AdminDashboard.jsx       # Super admin panel
│   │   │   └── Login.jsx
│   │   ├── components/
│   │   │   ├── PageLayout.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── Timeline.jsx
│   │   │   └── ...
│   │   ├── api/
│   │   │   ├── services.js              # API client
│   │   │   └── store.js                 # Auth state
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── app/
│   │   ├── main.py                      # FastAPI app setup
│   │   ├── config.py                    # Configuration
│   │   ├── models/
│   │   │   ├── database.py              # MongoDB connection
│   │   │   └── schemas.py               # Pydantic models
│   │   ├── routes/
│   │   │   ├── auth.py                  # Login/Register
│   │   │   ├── complaints.py            # Complaint endpoints
│   │   │   ├── admin.py                 # Admin endpoints
│   │   │   ├── departments.py           # Dept management
│   │   │   ├── messages.py              # Chat
│   │   │   └── areas.py                 # Heatmap, analytics
│   │   ├── services/
│   │   │   ├── gemini_service.py        # AI classification
│   │   │   ├── duplicate_detector.py    # Find duplicates
│   │   │   ├── priority_calculator.py   # Priority scoring
│   │   │   └── escalation_service.py    # Auto-escalation
│   │   ├── middleware/
│   │   │   └── auth_middleware.py       # JWT validation
│   │   └── utils/
│   │       ├── auth.py                  # JWT helpers
│   │       ├── rbac.py                  # Role-based access
│   │       ├── validators.py            # Input validation
│   │       └── notifications.py         # Alerts
│   ├── uploads/                          # Image storage
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
│
├── docs/
│   ├── API.md                            # API reference
│   ├── SETUP.md                          # Setup instructions
│   └── DEPLOYMENT.md                     # Production setup
│
└── docker-compose.yml
```

---

## 🚀 Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+
- MongoDB 7.0+
- Google Gemini API key
- Internet connection

### 1️⃣ Clone & Setup

```bash
# Clone repository
git clone <repo-url>
cd "City Watch"

# Backend setup
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your MongoDB URI and Gemini API key

# Frontend setup
cd ../frontend
npm install
cp .env.example .env.local
# Edit .env.local if needed
```

### 2️⃣ Start Services

```bash
# Terminal 1: Backend (from backend/)
python -m uvicorn app.main:app --reload
# API runs at http://localhost:8000
# Docs at http://localhost:8000/docs

# Terminal 2: Frontend (from frontend/)
npm run dev
# App runs at http://localhost:5173
```

### 3️⃣ Test the System

**Create Test Accounts:**
1. Go to http://localhost:5173
2. Register as civilian
3. Register as admin (via Super Admin user promotion)

**Test Workflow:**
1. Login as civilian → Submit complaint with photo
2. Login as dept admin → View new complaint → Assign to worker
3. Login as worker → See assignment → Complete complaint
4. Login as civilian → Rate the work
5. All users → See the rating

---

## 📊 Recent Improvements (Latest Release)

✅ **Image Display Fixed** - Images now display correctly without 404 errors  
✅ **Department Routing** - User's selected dept is respected (not overridden by AI)  
✅ **Simple Dashboard** - 3-tab interface (New | Active | Workers)  
✅ **Worker Assignment** - Clean dropdown with worker names  
✅ **Rating Visibility** - Workers and admins can see citizen ratings  
✅ **Map Autopurge** - Resolved issues removed from heatmap  
✅ **Chat Interface** - Modern messaging with better UX  
✅ **Public Images** - No auth required for image viewing  

---

## 🔐 Security & Access Control

### 5-Tier Role System

| Role | Can Do | Cannot Do |
|------|--------|-----------|
| **Civilian** | Submit complaints, track, rate | Assign work, approve, reject |
| **Department Worker** | Complete assigned complaints, chat | Approve, assign, promote users |
| **Department Admin** | Review new issues, assign to workers, chat, see ratings | System-wide actions, user promotion |
| **Super Admin** | Everything, user promotion, global oversight | — |

### Security Features
- 🔐 JWT token authentication (30-min access, 7-day refresh)
- 🔒 Bcrypt password hashing
- 📍 Role-based access control per route
- ⏱️ Rate limiting (5 complaints/hour per user)
- ✅ Input validation (Pydantic models)
- 🛡️ CORS protection
- 📄 File type/size validation

---

## 📱 Main Screenshots

**Citizen - Submit Complaint**
- Location picker with GPS
- Photo/video upload
- Department selector
- Real-time validation

**Citizen - Track Complaint**
- Live status updates
- Timeline of changes
- View worker notes
- Submit rating after resolution

**Heatmap**
- Color-coded severity levels
- Click clusters for details
- Only shows active/assigned/pending
- Auto-removes when resolved

**Department Admin Dashboard**
- **New Tab** - Unreviewed complaints
- **Active Tab** - Assigned/in-progress
- **Workers Tab** - Team roster with stats
- Action buttons to assign/reject
- Worker dropdown during assignment

**Worker Dashboard**
- Task list
- Team chat
- Completion form with photo
- See citizen ratings

**Super Admin Dashboard**
- System-wide metrics
- Department breakdown
- Dispute resolution
- High-priority issues
- User search & promotion

---

## 🔌 API Endpoints

### Public (No Auth)
- `GET /api/complaints/track/{id}` - Track complaint status
- `GET /api/areas/heatmap` - Get heatmap data
- `GET /api/areas/heatmap/cluster/{lat}/{lng}` - Cluster details
- `POST /api/auth/register` - Sign up
- `POST /api/auth/login` - Sign in
- `GET /api/auth/refresh` - Refresh token

### Citizen
- `POST /api/complaints/submit` - Report issue
- `GET /api/complaints/my-complaints` - View own complaints
- `POST /api/complaints/{id}/rate` - Submit rating

### Worker
- `GET /api/worker/assigned` - Get assigned complaints
- `POST /api/complaints/{id}/complete` - Mark resolved
- `GET /api/complaints/{id}/messages` - Get chat
- `POST /api/complaints/{id}/messages` - Send message

### Department Admin
- `GET /api/departments/{id}/complaints` - View department issues
- `POST /api/departments/{id}/complaints/{cid}/assign` - Assign worker
- `POST /api/departments/{id}/complaints/{cid}/reject` - Reject complaint
- `GET /api/departments/{id}/analytics` - Stats

### Super Admin
- `GET /api/admin/dashboard` - System overview
- `GET /api/admin/departments/stats` - By department
- `GET /api/admin/users` - All users
- `PUT /api/admin/users/{id}/promote` - Change role
- `POST /api/admin/complaints/{id}/escalate` - Escalate

**Full API docs at** `http://localhost:8000/docs` (when running)

---

## 🛠️ Deployment

### Development
```bash
# Terminal 1
cd backend && python -m uvicorn app.main:app --reload

# Terminal 2
cd frontend && npm run dev
```

### Docker
```bash
docker-compose up --build
```

### Production
See [DEPLOYMENT.md](docs/DEPLOYMENT.md) for:
- Railway, Render, Heroku hosting
- Environment configuration
- MongoDB Atlas setup
- HTTPS/SSL
- Rate limiting
- Monitoring

---

## 📚 Documentation

- **[API Reference](docs/API.md)** - Complete endpoint documentation
- **[Setup Guide](docs/SETUP.md)** - Installation & configuration
- **[Deployment Guide](docs/DEPLOYMENT.md)** - Production hosting

---

## 🧪 Testing

```bash
# Backend (if tests exist)
cd backend && pytest

# Frontend (if tests exist)
cd frontend && npm test
```

---

## 🎨 UI/UX Features

- 🌙 Professional dark theme
- 📱 Full responsive design (mobile-first)
- ♿ WCAG accessibility compliant
- ⚡ Fast, lightweight (Vite + React)
- 🗺️ Interactive Leaflet maps
- 📊 Real-time analytics
- 🎯 Intuitive workflows

---

## 🚀 Future Enhancements

- 📧 Email notifications
- 📱 Mobile apps (React Native)
- 🌍 Multilingual support
- 🔔 Push notifications
- 📸 Before/After photo comparison
- 🎖️ Gamification & badges
- ⏳ SLA tracking & alerts
- 📈 Advanced analytics dashboard
- 🤖 ML-based predictive routing

---

## 📄 License

MIT License - See LICENSE file for details.

## 🤝 Support

- **Issues/Bugs** - Create a GitHub issue
- **Feedback** - Discussions section
- **Email** - support@citywatch.local

---

**Built with ❤️ to make cities better**

*FastAPI • React • MongoDB • Google Gemini AI*

cd backend
python -m venv venv
source venv/bin/activate    # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your API keys
python -m uvicorn app.main:app --reload
```

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local with your Google Maps API key
npm run dev
```

Visit `http://localhost:5173` and backend API docs at `http://localhost:8000/docs`

## 📊 Database Schema

### Complaints Collection
```javascript
{
  tracking_id: "CIV-2024-AB12",
  user_id: "user_id",
  latitude: 28.7041,
  longitude: 77.1025,
  address: "Main Street",
  issue_type: "Pothole",
  severity: "High",
  priority_score: 7.5,
  duplicate_count: 2,
  status: "In Progress",
  department: "Roads & Transportation",
  ai_confidence: 0.95,
  created_at: "2024-01-01T12:00:00Z",
  updated_at: "2024-01-02T14:30:00Z",
  resolved_at: null
}
```

### Users Collection
```javascript
{
  email: "user@example.com",
  password: "hashed_password",
  full_name: "User Name",
  role: "citizen",
  created_at: "2024-01-01T12:00:00Z"
}
```

## 🔑 Key Algorithms

### Priority Calculation
```
Priority = (Severity Weight × 0.5) + (Duplicate Count × 0.3) + (Location Sensitivity × 0.2)

Severity Weights: Low=2, Medium=5, High=8, Critical=10
Location Sensitivity: School/Hospital=+2, Highway=+1
```

### Duplicate Detection
Complaints are marked as duplicates if:
- Same issue type
- Within 100 meters
- Within 7 days
- Description similarity > 70%

## 🔐 Security Features

- **JWT Authentication** - Secure token-based auth
- **Password Hashing** - Bcrypt encryption
- **Role-Based Access** - Admin vs Citizen roles
- **Rate Limiting** - 5 complaints per hour per user
- **Input Validation** - Pydantic models
- **CORS Protection** - Configurable origins
- **File Validation** - Type and size checks

## 📈 API Endpoints

**Public:**
- `GET /api/complaints/track/{tracking_id}` - Track complaint
- `GET /api/complaints/statistics` - Public stats
- `GET /api/areas/heatmap` - Get heatmap data

**Auth:**
- `POST /api/auth/register` - Register citizen
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh token

**Citizen:**
- `POST /api/complaints/submit` - Submit complaint
- `GET /api/complaints/my-complaints` - Get my complaints

**Admin:**
- `GET /api/admin/dashboard` - Admin dashboard
- `POST /api/admin/complaints/{id}/approve` - Approve complaint
- `POST /api/admin/complaints/{id}/reject` - Reject complaint
- `POST /api/admin/complaints/{id}/update-status` - Update status

See [API.md](docs/API.md) for detailed documentation.

## 🌐 Deployment

### Local Development
```bash
# Terminal 1: Backend
cd backend && python -m uvicorn app.main:app --reload

# Terminal 2: Frontend
cd frontend && npm run dev
```

### Docker
```bash
docker-compose up --build
```

### Production
See [SETUP.md](docs/SETUP.md) for detailed deployment instructions for:
- Heroku
- Vercel
- AWS/GCP/Azure
- Self-hosted servers

## 🧪 Testing

```bash
# Backend tests
cd backend && pytest

# Frontend tests
cd frontend && npm test
```

## 📚 Documentation

- [API Reference](docs/API.md) - Complete API documentation
- [Setup Guide](docs/SETUP.md) - Installation & configuration
- [Deployment Guide](docs/DEPLOYMENT.md) - Production deployment

## 🎨 UI Features

- **Dark Mode** - Government-grade dark theme
- **Responsive Design** - Mobile-first approach
- **Accessibility** - WCAG compliant
- **Real-time Updates** - Live status tracking
- **Interactive Maps** - Google Maps integration
- **Analytics Charts** - Chart.js visualizations

## 🚀 Future Enhancements

- 📧 Email notifications
- 💬 SMS alerts
- 🌍 Multilingual support (English + Hindi + Regional languages)
- 📱 Mobile apps (React Native)
- 🔔 Push notifications
- ⏰ Escalation workflows
- 🎖️ Reputation system
- 📸 Before/After tracking

## 📄 License

MIT License - See LICENSE file for details

## 🤝 Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Commit changes
4. Push to branch
5. Create Pull Request

## 💼 Support & Contact

For support, issues, or questions:
- GitHub Issues: [Create an issue]
- Email: support@citywatch.local
- Documentation: See `/docs` folder

---

**Built with ❤️ for better cities**

Made with FastAPI, React, MongoDB, and Google Gemini AI
