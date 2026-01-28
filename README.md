# SentinelStream

A production-grade multi-tenant video upload, sensitivity processing, and streaming platform.

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                    React + Vite Frontend                             │    │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐    │    │
│  │  │  Auth    │  │  Upload  │  │Dashboard │  │   Video Player   │    │    │
│  │  │  Module  │  │  Module  │  │  Module  │  │     Module       │    │    │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API GATEWAY                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                     Express.js Server                                │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │    │
│  │  │  JWT Auth    │  │    RBAC      │  │   Rate Limiting          │  │    │
│  │  │  Middleware  │  │  Middleware  │  │   Middleware             │  │    │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────┘  │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
┌──────────────────────┐  ┌──────────────────┐  ┌──────────────────────┐
│    REST API Layer    │  │   Socket.io      │  │   Streaming Layer    │
│  ┌────────────────┐  │  │   Real-time      │  │  ┌────────────────┐  │
│  │ /api/auth      │  │  │   ┌──────────┐   │  │  │ Range Requests │  │
│  │ /api/videos    │  │  │   │ Progress │   │  │  │ Byte Serving   │  │
│  │ /api/users     │  │  │   │ Updates  │   │  │  │ Chunked Stream │  │
│  │ /api/orgs      │  │  │   └──────────┘   │  │  └────────────────┘  │
│  └────────────────┘  │  └──────────────────┘  └──────────────────────┘
└──────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SERVICE LAYER                                      │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────────────────┐     │
│  │  Auth Service  │  │ Video Service  │  │   Processing Service       │     │
│  │                │  │                │  │  ┌──────────────────────┐  │     │
│  │  - Login       │  │  - Upload      │  │  │  FFmpeg Pipeline     │  │     │
│  │  - Register    │  │  - Metadata    │  │  │  - Transcoding       │  │     │
│  │  - Token Mgmt  │  │  - Streaming   │  │  │  - Thumbnail Gen     │  │     │
│  │                │  │                │  │  │  - Sensitivity Scan  │  │     │
│  └────────────────┘  └────────────────┘  │  └──────────────────────┘  │     │
│                                          └────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            DATA LAYER                                        │
│  ┌─────────────────────────────┐      ┌─────────────────────────────────┐   │
│  │         MongoDB             │      │        File System               │   │
│  │  ┌───────┐ ┌───────┐       │      │  ┌─────────────────────────────┐ │   │
│  │  │ Users │ │ Orgs  │       │      │  │   /uploads                   │ │   │
│  │  └───────┘ └───────┘       │      │  │   └── {orgId}/               │ │   │
│  │  ┌───────────────────┐     │      │  │       └── {videoId}/         │ │   │
│  │  │      Videos       │     │      │  │           ├── original/      │ │   │
│  │  │  (tenant-scoped)  │     │      │  │           ├── processed/     │ │   │
│  │  └───────────────────┘     │      │  │           └── thumbnails/    │ │   │
│  └─────────────────────────────┘      └─────────────────────────────────────┘
└─────────────────────────────────────────────────────────────────────────────┘
```

## 🔐 Multi-Tenant Design

### Tenant Isolation Strategy

```
Organization (Tenant)
├── Users (belong to one org)
│   ├── Viewer  → Read-only access to org videos
│   ├── Editor  → Upload + manage own videos
│   └── Admin   → Full org management
│
└── Videos (scoped to org)
    ├── Isolated storage path: /uploads/{orgId}/{videoId}/
    ├── Database queries always filtered by orgId
    └── API access validated against user's org
```

### Role-Based Access Control (RBAC)

| Permission          | Viewer | Editor | Admin |
|---------------------|--------|--------|-------|
| View videos         | ✅     | ✅     | ✅    |
| Stream videos       | ✅     | ✅     | ✅    |
| Upload videos       | ❌     | ✅     | ✅    |
| Delete own videos   | ❌     | ✅     | ✅    |
| Delete any video    | ❌     | ❌     | ✅    |
| Manage users        | ❌     | ❌     | ✅    |
| View flagged content| ❌     | ❌     | ✅    |
| Organization settings| ❌    | ❌     | ✅    |

## 🚀 Quick Start

### Prerequisites

- Node.js >= 18.x (LTS)
- MongoDB >= 6.x
- FFmpeg installed and in PATH

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd SentinelStream

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install

# Configure environment
cp ../server/.env.example ../server/.env
# Edit .env with your settings

# Start development servers
# Terminal 1 - Backend
cd server && npm run dev

# Terminal 2 - Frontend
cd client && npm run dev
```

## 📁 Project Structure

```
SentinelStream/
├── server/                    # Backend application
│   ├── src/
│   │   ├── config/           # Configuration management
│   │   ├── controllers/      # Route handlers
│   │   ├── middleware/       # Express middleware
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # API route definitions
│   │   ├── services/         # Business logic
│   │   ├── utils/            # Utility functions
│   │   ├── workers/          # Background job processors
│   │   └── app.js            # Express app setup
│   ├── uploads/              # Video storage (git-ignored)
│   └── package.json
│
├── client/                    # Frontend application
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── pages/            # Route pages
│   │   ├── hooks/            # Custom React hooks
│   │   ├── context/          # React context providers
│   │   ├── services/         # API client services
│   │   ├── utils/            # Utility functions
│   │   └── App.jsx           # Root component
│   └── package.json
│
└── docs/                      # Documentation
    ├── api.md                # API documentation
    └── deployment.md         # Deployment guide
```

## 🔑 Key Design Decisions

### 1. Tenant Isolation via Middleware
Every authenticated request passes through tenant resolution middleware. The user's `orgId` is attached to the request object and used to scope all database queries.

### 2. File Storage Strategy
Videos are stored in tenant-isolated directories (`/uploads/{orgId}/{videoId}/`). This provides:
- Clear data separation
- Easy backup/restore per tenant
- Simple cleanup on tenant deletion

### 3. Processing Pipeline
Videos go through a state machine:
```
uploaded → processing → [completed | failed]
                     ↓
              sensitivity_flagged (if detected)
```

### 4. Socket.io for Real-time
Processing progress is broadcast to connected clients via Socket.io rooms, scoped by video ID. Only users with access to that video can join the room.

### 5. HTTP Range Requests for Streaming
Video streaming uses standard HTTP range requests, enabling:
- Seek functionality
- Bandwidth optimization
- Browser-native video player support

## 📜 License

MIT
