# System Architecture Document

## 1. Overview

SentinelStream is a multi-tenant video processing platform designed for enterprise use. It handles video uploads, automated sensitivity analysis, and secure streaming with real-time status updates.

## 2. Core Components

### 2.1 API Server (Express.js)

The API server is the central hub handling:
- Authentication & authorization
- REST API endpoints
- WebSocket connections
- Request validation & sanitization

**Design Principles:**
- Stateless request handling (horizontal scaling)
- Middleware-based request pipeline
- Controller-Service-Repository pattern

### 2.2 Database (MongoDB)

MongoDB was chosen for:
- Flexible schema for video metadata
- Native JSON support
- Horizontal scaling capabilities
- Good performance for document-based queries

**Collections:**
- `users` - User accounts with org membership
- `organizations` - Tenant definitions
- `videos` - Video metadata and processing state

### 2.3 Processing Pipeline (FFmpeg)

FFmpeg handles all video processing:
- Format validation
- Transcoding to web-friendly formats
- Thumbnail generation
- Duration/resolution extraction

**Processing Flow:**
```
[Upload] → [Validation] → [Queue] → [FFmpeg Processing] → [Sensitivity Check] → [Complete]
```

### 2.4 Real-time Layer (Socket.io)

Socket.io provides:
- Processing progress updates
- Upload progress tracking
- Live dashboard updates

**Room Strategy:**
- `video:{videoId}` - Per-video progress updates
- `org:{orgId}` - Organization-wide notifications

## 3. Security Architecture

### 3.1 Authentication Flow

```
┌────────────┐     ┌─────────────┐     ┌──────────────┐
│   Client   │────▶│  /api/auth  │────▶│   MongoDB    │
│            │     │   /login    │     │   (users)    │
└────────────┘     └─────────────┘     └──────────────┘
       │                  │
       │                  ▼
       │           ┌─────────────┐
       │           │  Generate   │
       │           │    JWT      │
       │           └─────────────┘
       │                  │
       ◀──────────────────┘
       │ (access + refresh tokens)
       │
       ▼
┌────────────────────────────────────┐
│  Subsequent requests include:      │
│  Authorization: Bearer <token>     │
└────────────────────────────────────┘
```

### 3.2 Token Strategy

| Token Type    | Lifetime | Storage        | Purpose               |
|---------------|----------|----------------|-----------------------|
| Access Token  | 15 min   | Memory         | API authentication    |
| Refresh Token | 7 days   | HttpOnly Cookie| Token renewal         |

### 3.3 Authorization Model

```javascript
// Middleware chain for protected routes
app.use('/api/videos', 
  authenticate,      // Verify JWT
  resolveOrg,        // Attach org context
  checkPermission    // Verify RBAC
);
```

## 4. Data Models

### 4.1 User Schema

```javascript
{
  _id: ObjectId,
  email: String,           // Unique, indexed
  passwordHash: String,    // bcrypt hashed
  firstName: String,
  lastName: String,
  role: 'viewer' | 'editor' | 'admin',
  organization: ObjectId,  // Reference to Organization
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 4.2 Organization Schema

```javascript
{
  _id: ObjectId,
  name: String,
  slug: String,            // URL-friendly identifier
  settings: {
    maxUploadSize: Number, // Bytes
    allowedFormats: [String],
    retentionDays: Number
  },
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### 4.3 Video Schema

```javascript
{
  _id: ObjectId,
  title: String,
  description: String,
  organization: ObjectId,
  uploadedBy: ObjectId,
  
  // File information
  originalFilename: String,
  mimeType: String,
  fileSize: Number,
  duration: Number,        // Seconds
  resolution: {
    width: Number,
    height: Number
  },
  
  // Storage paths (relative to uploads/)
  paths: {
    original: String,
    processed: String,
    thumbnail: String
  },
  
  // Processing state
  status: 'uploaded' | 'processing' | 'completed' | 'failed',
  processingProgress: Number,  // 0-100
  processingError: String,
  
  // Sensitivity analysis
  sensitivity: {
    status: 'pending' | 'safe' | 'flagged',
    flags: [String],       // e.g., ['violence', 'adult']
    confidence: Number,
    analyzedAt: Date
  },
  
  // Metadata
  tags: [String],
  isPublic: Boolean,       // Within organization
  viewCount: Number,
  
  createdAt: Date,
  updatedAt: Date
}
```

## 5. API Design

### 5.1 RESTful Conventions

| Method | Path                    | Purpose                    |
|--------|-------------------------|----------------------------|
| POST   | /api/auth/register      | Create account             |
| POST   | /api/auth/login         | Authenticate               |
| POST   | /api/auth/refresh       | Renew access token         |
| GET    | /api/videos             | List videos (paginated)    |
| POST   | /api/videos             | Upload new video           |
| GET    | /api/videos/:id         | Get video details          |
| PATCH  | /api/videos/:id         | Update video metadata      |
| DELETE | /api/videos/:id         | Delete video               |
| GET    | /api/videos/:id/stream  | Stream video content       |

### 5.2 Response Format

**Success Response:**
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid file format",
    "details": [
      { "field": "file", "message": "Only MP4, WebM, MOV allowed" }
    ]
  }
}
```

## 6. Video Processing Pipeline

### 6.1 State Machine

```
                    ┌─────────────┐
                    │  uploaded   │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │ processing  │
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
       ┌──────▼──────┐     │     ┌──────▼──────┐
       │  completed  │     │     │   failed    │
       └──────┬──────┘     │     └─────────────┘
              │            │
              │     ┌──────▼──────┐
              │     │  flagged    │
              │     │ (if unsafe) │
              │     └─────────────┘
              │
       ┌──────▼──────┐
       │   ready     │
       │ (streamable)│
       └─────────────┘
```

### 6.2 Processing Steps

1. **Validation** - Verify file integrity, format, size
2. **Metadata Extraction** - Duration, resolution, codec info
3. **Transcoding** - Convert to H.264/AAC for web playback
4. **Thumbnail Generation** - Extract frame at 10% duration
5. **Sensitivity Analysis** - Simulated content scan
6. **Finalization** - Update database, notify client

## 7. Scalability Considerations

### 7.1 Horizontal Scaling

```
                    ┌─────────────┐
                    │   Nginx     │
                    │   (LB)      │
                    └──────┬──────┘
                           │
         ┌─────────────────┼─────────────────┐
         │                 │                 │
    ┌────▼────┐       ┌────▼────┐       ┌────▼────┐
    │ Server  │       │ Server  │       │ Server  │
    │   #1    │       │   #2    │       │   #3    │
    └────┬────┘       └────┬────┘       └────┬────┘
         │                 │                 │
         └─────────────────┼─────────────────┘
                           │
                    ┌──────▼──────┐
                    │   MongoDB   │
                    │  (Replica)  │
                    └─────────────┘
```

### 7.2 Future Enhancements

- **Message Queue** - Redis/RabbitMQ for job processing
- **Object Storage** - S3/Azure Blob for video files
- **CDN** - CloudFront/Cloudflare for video delivery
- **Kubernetes** - Container orchestration

## 8. Monitoring & Observability

### 8.1 Logging Strategy

```javascript
// Structured logging format
{
  timestamp: '2024-01-15T10:30:00Z',
  level: 'info',
  service: 'video-processor',
  traceId: 'abc-123',
  orgId: 'org-456',
  message: 'Video processing completed',
  meta: {
    videoId: 'vid-789',
    duration: 45000  // ms
  }
}
```

### 8.2 Key Metrics

- Upload success/failure rate
- Processing queue depth
- Average processing time
- Streaming bandwidth
- Error rates by type
