# API Documentation

## Base URL

```
Development: http://localhost:5000/api
Production:  https://api.sentinelstream.com/api
```

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <access_token>
```

---

## Auth Endpoints

### POST /auth/register

Create a new user account.

**Request Body:**
```json
{
  "email": "user@company.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "organizationName": "Acme Corp"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "email": "user@company.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "admin",
      "organization": {
        "id": "507f1f77bcf86cd799439012",
        "name": "Acme Corp"
      }
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 900
  }
}
```

**Errors:**
- `400` - Validation error
- `409` - Email already exists

---

### POST /auth/login

Authenticate a user.

**Request Body:**
```json
{
  "email": "user@company.com",
  "password": "SecurePass123!"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "email": "user@company.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "editor",
      "organization": {
        "id": "507f1f77bcf86cd799439012",
        "name": "Acme Corp"
      }
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 900
  }
}
```

**Errors:**
- `401` - Invalid credentials
- `403` - Account disabled

---

### POST /auth/refresh

Renew access token using refresh token cookie.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "expiresIn": 900
  }
}
```

**Errors:**
- `401` - Invalid or expired refresh token

---

### POST /auth/logout

Invalidate refresh token and clear cookie.

**Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## Video Endpoints

### GET /videos

List videos for the authenticated user's organization.

**Query Parameters:**
| Parameter   | Type    | Default | Description                              |
|-------------|---------|---------|------------------------------------------|
| page        | number  | 1       | Page number                              |
| limit       | number  | 20      | Items per page (max: 100)                |
| status      | string  | -       | Filter by status                         |
| sensitivity | string  | -       | Filter: 'safe', 'flagged', 'pending'     |
| search      | string  | -       | Search in title/description              |
| sortBy      | string  | createdAt | Sort field                             |
| sortOrder   | string  | desc    | 'asc' or 'desc'                          |

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "507f1f77bcf86cd799439013",
      "title": "Product Demo Q4",
      "description": "Quarterly product demonstration",
      "status": "completed",
      "sensitivity": {
        "status": "safe"
      },
      "duration": 324,
      "resolution": {
        "width": 1920,
        "height": 1080
      },
      "thumbnailUrl": "/api/videos/507f1f77bcf86cd799439013/thumbnail",
      "uploadedBy": {
        "id": "507f1f77bcf86cd799439011",
        "firstName": "John",
        "lastName": "Doe"
      },
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 47,
    "totalPages": 3
  }
}
```

---

### POST /videos

Upload a new video.

**Content-Type:** `multipart/form-data`

**Form Fields:**
| Field       | Type   | Required | Description                    |
|-------------|--------|----------|--------------------------------|
| video       | file   | Yes      | Video file (max 500MB)         |
| title       | string | Yes      | Video title                    |
| description | string | No       | Video description              |
| tags        | string | No       | Comma-separated tags           |

**Allowed Formats:** MP4, WebM, MOV, AVI, MKV

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439014",
    "title": "Training Video",
    "status": "uploaded",
    "message": "Video uploaded successfully. Processing will begin shortly."
  }
}
```

**Errors:**
- `400` - Invalid file format or size
- `403` - Insufficient permissions (Viewer role)
- `413` - File too large

---

### GET /videos/:id

Get detailed information about a specific video.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439013",
    "title": "Product Demo Q4",
    "description": "Quarterly product demonstration",
    "status": "completed",
    "sensitivity": {
      "status": "safe",
      "flags": [],
      "confidence": 0.98,
      "analyzedAt": "2024-01-15T10:35:00Z"
    },
    "originalFilename": "demo-q4.mp4",
    "mimeType": "video/mp4",
    "fileSize": 157286400,
    "duration": 324,
    "resolution": {
      "width": 1920,
      "height": 1080
    },
    "tags": ["product", "demo", "2024"],
    "viewCount": 42,
    "uploadedBy": {
      "id": "507f1f77bcf86cd799439011",
      "firstName": "John",
      "lastName": "Doe"
    },
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:35:00Z"
  }
}
```

**Errors:**
- `404` - Video not found
- `403` - Access denied (different organization)

---

### PATCH /videos/:id

Update video metadata.

**Request Body:**
```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "tags": ["new", "tags"]
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439013",
    "title": "Updated Title",
    "description": "Updated description",
    "tags": ["new", "tags"],
    "updatedAt": "2024-01-15T12:00:00Z"
  }
}
```

**Errors:**
- `403` - Cannot edit (not owner or not Admin)
- `404` - Video not found

---

### DELETE /videos/:id

Delete a video and all associated files.

**Response (200):**
```json
{
  "success": true,
  "message": "Video deleted successfully"
}
```

**Errors:**
- `403` - Cannot delete (not owner or not Admin)
- `404` - Video not found

---

### GET /videos/:id/stream

Stream video content with range request support.

**Headers:**
```
Range: bytes=0-1048575
```

**Response (206 Partial Content):**
```
Content-Type: video/mp4
Content-Range: bytes 0-1048575/157286400
Content-Length: 1048576
Accept-Ranges: bytes
```

**Errors:**
- `403` - Access denied
- `404` - Video not found
- `416` - Range not satisfiable

---

### GET /videos/:id/thumbnail

Get video thumbnail image.

**Response (200):**
```
Content-Type: image/jpeg
```

**Errors:**
- `404` - Video or thumbnail not found

---

### GET /videos/:id/progress

Get current processing progress (for videos in processing state).

**Response (200):**
```json
{
  "success": true,
  "data": {
    "videoId": "507f1f77bcf86cd799439013",
    "status": "processing",
    "progress": 67,
    "stage": "transcoding",
    "estimatedTimeRemaining": 45
  }
}
```

---

## User Endpoints

### GET /users/me

Get current user profile.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "email": "user@company.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "editor",
    "organization": {
      "id": "507f1f77bcf86cd799439012",
      "name": "Acme Corp",
      "slug": "acme-corp"
    },
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

---

### PATCH /users/me

Update current user profile.

**Request Body:**
```json
{
  "firstName": "Jonathan",
  "lastName": "Doe"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "firstName": "Jonathan",
    "lastName": "Doe",
    "updatedAt": "2024-01-15T12:00:00Z"
  }
}
```

---

### GET /users (Admin only)

List all users in the organization.

**Query Parameters:**
| Parameter | Type   | Default | Description          |
|-----------|--------|---------|----------------------|
| page      | number | 1       | Page number          |
| limit     | number | 20      | Items per page       |
| role      | string | -       | Filter by role       |
| search    | string | -       | Search by name/email |

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "507f1f77bcf86cd799439011",
      "email": "user@company.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "editor",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5
  }
}
```

---

### POST /users (Admin only)

Invite a new user to the organization.

**Request Body:**
```json
{
  "email": "newuser@company.com",
  "firstName": "Jane",
  "lastName": "Smith",
  "role": "viewer"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439015",
    "email": "newuser@company.com",
    "firstName": "Jane",
    "lastName": "Smith",
    "role": "viewer",
    "message": "Invitation sent successfully"
  }
}
```

---

### PATCH /users/:id (Admin only)

Update a user's role or status.

**Request Body:**
```json
{
  "role": "editor",
  "isActive": true
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439015",
    "role": "editor",
    "isActive": true,
    "updatedAt": "2024-01-15T12:00:00Z"
  }
}
```

---

## Organization Endpoints

### GET /organization (Admin only)

Get organization details.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439012",
    "name": "Acme Corp",
    "slug": "acme-corp",
    "settings": {
      "maxUploadSize": 524288000,
      "allowedFormats": ["mp4", "webm", "mov"],
      "retentionDays": 365
    },
    "stats": {
      "totalVideos": 47,
      "totalStorage": 5368709120,
      "userCount": 5
    },
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

---

### PATCH /organization (Admin only)

Update organization settings.

**Request Body:**
```json
{
  "name": "Acme Corporation",
  "settings": {
    "maxUploadSize": 1073741824,
    "allowedFormats": ["mp4", "webm", "mov", "avi"]
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439012",
    "name": "Acme Corporation",
    "settings": {
      "maxUploadSize": 1073741824,
      "allowedFormats": ["mp4", "webm", "mov", "avi"],
      "retentionDays": 365
    },
    "updatedAt": "2024-01-15T12:00:00Z"
  }
}
```

---

## WebSocket Events

### Connection

```javascript
const socket = io('http://localhost:5000', {
  auth: {
    token: accessToken
  }
});
```

### Events

**Client → Server:**
- `video:subscribe` - Subscribe to video updates
- `video:unsubscribe` - Unsubscribe from video updates

**Server → Client:**
- `video:progress` - Processing progress update
- `video:completed` - Processing completed
- `video:failed` - Processing failed
- `video:flagged` - Sensitivity flag detected

**Example:**
```javascript
// Subscribe to video updates
socket.emit('video:subscribe', { videoId: '507f1f77bcf86cd799439013' });

// Listen for progress
socket.on('video:progress', (data) => {
  console.log(`Progress: ${data.progress}% - ${data.stage}`);
});

// Listen for completion
socket.on('video:completed', (data) => {
  console.log('Video ready:', data.videoId);
});
```

---

## Error Codes

| Code                  | HTTP Status | Description                        |
|-----------------------|-------------|------------------------------------|
| VALIDATION_ERROR      | 400         | Invalid request data               |
| UNAUTHORIZED          | 401         | Missing or invalid token           |
| FORBIDDEN             | 403         | Insufficient permissions           |
| NOT_FOUND             | 404         | Resource not found                 |
| CONFLICT              | 409         | Resource already exists            |
| FILE_TOO_LARGE        | 413         | Upload exceeds size limit          |
| UNSUPPORTED_FORMAT    | 415         | File format not allowed            |
| RATE_LIMITED          | 429         | Too many requests                  |
| INTERNAL_ERROR        | 500         | Server error                       |
| SERVICE_UNAVAILABLE   | 503         | Service temporarily unavailable    |
