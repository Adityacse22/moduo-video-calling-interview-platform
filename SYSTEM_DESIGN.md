# Moduo: Real-Time Collaborative Coding Interview Platform
## System Design & Architecture Documentation

---

## 📋 Table of Contents
1. [System Overview](#system-overview)
2. [High-Level Architecture](#high-level-architecture)
3. [Module 1: User Authentication Flow](#module-1-user-authentication-flow)
4. [Module 2: Session Creation Flow](#module-2-session-creation-flow-host)
5. [Module 3: Session Join Flow](#module-3-session-join-flow-participant)
6. [Module 4: Real-Time Communication Setup](#module-4-real-time-communication-setup)
7. [Module 5: Code Execution Flow](#module-5-code-execution-flow)
8. [Module 6: Session Termination Flow](#module-6-session-termination-flow)
9. [Database Schema](#database-schema)
10. [API Endpoints Reference](#api-endpoints-reference)

---

## System Overview

**Moduo** is a MERN-based real-time collaborative coding interview platform that enables:
- **Live Video Calling** for face-to-face interviews
- **Real-Time Chat** for communication during sessions
- **Code Execution** in a sandboxed environment
- **Session Management** for interview coordination

### Tech Stack
| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite, TailwindCSS, Monaco Editor |
| **Backend** | Node.js, Express, MongoDB |
| **Authentication** | Clerk |
| **Real-Time Communication** | Stream.io (Video + Chat) |
| **Code Execution** | Piston API |
| **Background Jobs** | Inngest |

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                            │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ React App (Vite)                                         │   │
│  │ - Authentication (Clerk)                                 │   │
│  │ - Session Management (TanStack Query)                    │   │
│  │ - Video Call UI (StreamVideoClient)                      │   │
│  │ - Chat UI (StreamChat)                                   │   │
│  │ - Code Editor (Monaco Editor)                            │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↕ HTTP/REST + WebSocket
┌─────────────────────────────────────────────────────────────────┐
│                      APPLICATION SERVER LAYER                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Express.js Server (Port 3000)                            │   │
│  │                                                          │   │
│  │ ┌──────────────────────────────────────────────────┐    │   │
│  │ │ API Routes                                       │    │   │
│  │ │ - POST /api/sessions (create session)           │    │   │
│  │ │ - GET /api/sessions/active (list sessions)      │    │   │
│  │ │ - POST /api/sessions/:id/join (join session)    │    │   │
│  │ │ - POST /api/sessions/:id/end (end session)      │    │   │
│  │ │ - GET /api/chats/:sessionId/token (chat token)  │    │   │
│  │ └──────────────────────────────────────────────────┘    │   │
│  │                                                          │   │
│  │ ┌──────────────────────────────────────────────────┐    │   │
│  │ │ Middleware Stack                                 │    │   │
│  │ │ - Clerk Authentication (requireAuth)             │    │   │
│  │ │ - User Sync to DB                                │    │   │
│  │ │ - CORS Handling                                  │    │   │
│  │ └──────────────────────────────────────────────────┘    │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
           ↕                    ↕                    ↕
      ┌─────────┐          ┌──────────┐      ┌──────────────┐
      │ MongoDB │          │Stream.io │      │ Piston API   │
      │  Users  │          │Video/Chat│      │(Code Exec)   │
      │Sessions │          │  Tokens  │      │              │
      └─────────┘          └──────────┘      └──────────────┘
           ↕
      ┌─────────┐
      │ Inngest │
      │ (Events)│
      └─────────┘
           ↕
      ┌─────────┐
      │ Clerk   │
      │Webhooks │
      └─────────┘
```

---

## Module 1: User Authentication Flow

### Overview
Users authenticate via Clerk, which automatically syncs to MongoDB and Stream.io for unified user management.

### Step-by-Step Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  STEP 1: USER SIGNUP (Client-side)                             │
│  ├─ User fills signup form (email, password)                   │
│  ├─ Clerk SDK handles signup securely                          │
│  └─ Session stored in browser (via Clerk middleware)           │
│                                                                 │
│  STEP 2: WEBHOOK TRIGGER (Clerk → Backend)                    │
│  ├─ Clerk triggers: clerk/user.created event                  │
│  ├─ Inngest receives webhook at /api/inngest                  │
│  └─ Event: { userId, email, firstName, lastName, imageUrl }   │
│                                                                 │
│  STEP 3: USER CREATION (Backend)                               │
│  ├─ Inngest calls userCreated function                        │
│  ├─ Backend extracts clerk user data                           │
│  ├─ Creates document in MongoDB:                               │
│  │  {                                                          │
│  │    clerkId: "user_xxx",                                     │
│  │    name: "John Doe",                                        │
│  │    email: "john@example.com",                               │
│  │    profileImageUrl: "https://...",                          │
│  │    createdAt: timestamp                                     │
│  │  }                                                          │
│  └─ MongoDB saves user                                         │
│                                                                 │
│  STEP 4: STREAM SYNC (Backend)                                 │
│  ├─ Backend calls Stream API: upsertUser()                    │
│  ├─ Stream creates user record for chat/video                │
│  └─ User profile synced with: name, image, custom data        │
│                                                                 │
│  STEP 5: USER READY (Client)                                   │
│  ├─ Frontend detects authenticated session                    │
│  ├─ Axios interceptor attaches Clerk JWT token               │
│  └─ User redirected to dashboard                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Sequence Diagram

```
User          Clerk SDK       Clerk Backend    Inngest         MongoDB      Stream.io
 │               │                │               │               │            │
 │─Sign Up request─>               │               │               │            │
 │               │─Validate & Store─>              │               │            │
 │               │<─Session Token──│               │               │            │
 │<──Session────│                │               │               │            │
 │               │                │─Webhook(created)─>             │            │
 │               │                │               │               │            │
 │               │                │               │─Create User─>  │            │
 │               │                │               │<─User Created─ │            │
 │               │                │               │                │            │
 │               │                │               │────Upsert User────────────>│
 │               │                │               │<─User Synced──────────────│
 │               │                │               │                │            │
 │<──Ready──────────────────────────────────────────────────────────────────────│
```

### Key Implementation Details

**Backend Code (protectRoute.middleware.js)**
```javascript
import { requireAuth, clerkClient } from "@clerk/express";
import User from "../models/User.js";
import { upsertStreamUser } from "../lib/stream.js";

const protectedRoutesHandlers = [
  requireAuth(),
  async (req, res, next) => {
    const clerkId = req.auth.userId;
    
    let user = await User.findOne({ clerkId });
    
    // Auto-create if not found
    if (!user) {
      const clerkUser = await clerkClient.users.getUser(clerkId);
      user = await User.findOneAndUpdate(
        { clerkId },
        { $set: {
          clerkId: clerkUser.id,
          name: `${clerkUser.firstName || ""} ${clerkUser.lastName || ""}`.trim(),
          email: clerkUser.emailAddresses?.[0]?.emailAddress,
          profileImageUrl: clerkUser.imageUrl
        }},
        { upsert: true, new: true }
      );
      
      // Sync to Stream
      await upsertStreamUser({
        id: user.clerkId,
        name: user.name,
        image: user.profileImageUrl
      });
    }
    
    req.user = user;
    next();
  }
];
```

### Data Flow Summary
- **Client**: JWT stored in browser after Clerk signup
- **Webhook**: Inngest receives `clerk/user.created` event
- **Backend**: Creates MongoDB user + Stream sync
- **Protection**: All API routes require valid JWT token via `requireAuth()` middleware

---

## Module 2: Session Creation Flow (Host)

### Overview
When a host creates an interview session, the system creates corresponding records in MongoDB and Stream.io to enable video calling and messaging.

### Step-by-Step Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  STEP 1: USER INITIATES SESSION CREATION (Frontend)            │
│  ├─ Host clicks "Create Session" button                        │
│  ├─ Modal opens with:                                          │
│  │  - Problem Selection (dropdown)                             │
│  │  - Difficulty Level (Easy/Medium/Hard)                      │
│  │  - Description field                                        │
│  └─ Host clicks "Create" button                                │
│                                                                 │
│  STEP 2: FRONTEND SENDS REQUEST                                │
│  ├─ POST /api/sessions                                         │
│  ├─ Body: { problemTitle, difficulty }                         │
│  ├─ Header: { Authorization: "Bearer <JWT_TOKEN>" }            │
│  └─ Request interceptor attaches Clerk token                   │
│                                                                 │
│  STEP 3: BACKEND AUTHENTICATION (Express Middleware)           │
│  ├─ requireAuth() validates JWT token                          │
│  ├─ protectRoute middleware fetches user from MongoDB          │
│  ├─ req.user populated with: { _id, clerkId, name, email }    │
│  └─ Proceeds to session creation handler                       │
│                                                                 │
│  STEP 4: GENERATE UNIQUE SESSION ID                            │
│  ├─ Format: session_<timestamp>_<randomString>                │
│  ├─ Example: session_1702561234000_a7x9k2                      │
│  └─ Used as callId for Stream.io                               │
│                                                                 │
│  STEP 5: CREATE SESSION DOCUMENT (MongoDB)                     │
│  ├─ Collection: sessions                                       │
│  ├─ Document:                                                  │
│  │  {                                                          │
│  │    _id: ObjectId,                                           │
│  │    problemTitle: "Merge k Sorted Lists",                    │
│  │    difficulty: "hard",                                      │
│  │    callId: "session_1702561234000_a7x9k2",                 │
│  │    hostId: ObjectId (ref to User._id),                      │
│  │    participantId: null,                                     │
│  │    status: "active",                                        │
│  │    createdAt: timestamp,                                    │
│  │    updatedAt: timestamp                                     │
│  │  }                                                          │
│  └─ Session persisted in MongoDB                               │
│                                                                 │
│  STEP 6: CREATE STREAM VIDEO CALL                              │
│  ├─ API Call: streamClient.video.call("default", callId)      │
│  │          .getOrCreate({                                    │
│  │            data: {                                          │
│  │              created_by_id: clerkId,                       │
│  │              custom: {                                      │
│  │                problemTitle,                                │
│  │                difficulty,                                  │
│  │                sessionId: session._id                       │
│  │              }                                              │
│  │            }                                                │
│  │          })                                                 │
│  ├─ Stream generates unique call ID                            │
│  ├─ Recording infrastructure initialized                       │
│  └─ Call ready for participants to join                        │
│                                                                 │
│  STEP 7: CREATE STREAM CHAT CHANNEL                            │
│  ├─ Type: "messaging" (direct messaging channel)              │
│  ├─ Channel ID: same as callId                                 │
│  ├─ Configuration:                                             │
│  │  {                                                          │
│  │    name: "Merge k Sorted Lists session",                   │
│  │    created_by_id: clerkId,                                 │
│  │    members: [clerkId]  // only host initially              │
│  │  }                                                          │
│  ├─ Channel created in Stream                                  │
│  └─ Ready to accept chat messages                              │
│                                                                 │
│  STEP 8: SUCCESS RESPONSE (Backend → Frontend)                 │
│  ├─ HTTP 201 Created                                           │
│  ├─ Response body:                                             │
│  │  {                                                          │
│  │    session: {                                               │
│  │      _id: "...",                                            │
│  │      problemTitle: "...",                                   │
│  │      difficulty: "...",                                     │
│  │      callId: "...",                                         │
│  │      hostId: "...",                                         │
│  │      status: "active"                                       │
│  │    }                                                        │
│  │  }                                                          │
│  └─ Frontend receives response                                 │
│                                                                 │
│  STEP 9: REDIRECT TO SESSION PAGE (Frontend)                   │
│  ├─ URL: /session/:sessionId                                   │
│  ├─ Loads:                                                     │
│  │  ├─ StreamVideoClient → connects to call                  │
│  │  ├─ StreamChat client → joins channel                      │
│  │  ├─ Monaco Editor → loads with template                    │
│  │  └─ UI rendered: Video + Chat + Code Editor               │
│  └─ Host can now receive participants                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Architecture Diagram

```
┌─────────────────┐
│  React Frontend │
│                 │
│ ┌─────────────┐ │
│ │ Create Form │ │
│ │ - Problem   │ │
│ │ - Difficulty│ │
│ └────────┬────┘ │
│          │      │
│    POST /api/sessions
│          │      │
└──────────┼──────┘
           │
           ↓
┌─────────────────────────────────────────────┐
│   Express Backend (Port 3000)               │
│                                             │
│  ┌────────────────────────────────────┐    │
│  │  handleCreateSession Controller    │    │
│  │                                    │    │
│  │  1. Extract req.user (from auth)   │    │
│  │  2. Generate unique callId         │    │
│  │  3. Create MongoDB session doc     │    │
│  │  4. Create Stream video call       │    │
│  │  5. Create Stream chat channel     │    │
│  └────────┬─────────────────────────┬─┘    │
│           │                         │      │
│           ↓                         ↓      │
│     ┌──────────┐          ┌──────────────┐│
│     │  MongoDB │          │ Stream.io    ││
│     │          │          │              ││
│     │ {        │          │ Call: ready  ││
│     │  session │          │ Channel: set ││
│     │ }        │          │              ││
│     └──────────┘          └──────────────┘│
│                                             │
│  Response: 201 Created + session data      │
│                                             │
└──────────────────┬──────────────────────────┘
                   │
                   ↓
         ┌─────────────────────┐
         │ Frontend Router     │
         │ /session/:sessionId │
         │                     │
         │ Initialize:         │
         │ - StreamVideoClient │
         │ - StreamChat        │
         │ - Monaco Editor     │
         └─────────────────────┘
```

### Code Implementation (Backend)

```javascript
// handleCreateSession in sessions.controller.js
export async function handleCreateSession(req, res) {
  try {
    const { problemTitle, difficulty } = req.body;
    const dbUserId = req.user._id;
    const clerkUserId = req.user.clerkId;

    // Generate unique call ID
    const callId = `session_${Date.now()}_${Math.random()
      .toString(36)
      .substring(7)}`;

    // Create MongoDB session
    const session = await Session.create({
      problemTitle,
      difficulty: difficulty.toLowerCase(),
      hostId: dbUserId,
      callId
    });

    // Create Stream video call
    await streamClient.video.call("default", callId).getOrCreate({
      data: {
        created_by_id: clerkUserId,
        custom: {
          problemTitle,
          difficulty,
          sessionId: session._id.toString()
        }
      }
    });

    // Create Stream chat channel
    const channel = chatClient.channel("messaging", callId, {
      name: `${problemTitle} session`,
      created_by_id: clerkUserId,
      members: [clerkUserId]
    });
    await channel.create();

    return res.status(201).json({ session });
  } catch (error) {
    console.error("Create session error:", error);
    return res.status(500).json({
      message: "Failed to create session. Please try again."
    });
  }
}
```

### Error Handling
- **Missing fields**: Return 400 Bad Request
- **Stream API failure**: Delete MongoDB session (rollback)
- **Database error**: Return 500 Internal Server Error

---

## Module 3: Session Join Flow (Participant)

### Overview
When a participant joins an existing session, the backend verifies the session, adds the participant to MongoDB, and grants access to video/chat channels.

### Step-by-Step Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  STEP 1: PARTICIPANT OPENS SESSION URL (Frontend)              │
│  ├─ URL: https://moduo.com/session/:sessionId                  │
│  ├─ React Router: SessionPage component loads                  │
│  └─ useEffect triggers: fetchSessionData(sessionId)            │
│                                                                 │
│  STEP 2: FRONTEND FETCHES SESSION DATA                         │
│  ├─ GET /api/sessions/:sessionId                               │
│  ├─ Headers: { Authorization: "Bearer <JWT>" }                 │
│  └─ Axios interceptor attaches Clerk token                     │
│                                                                 │
│  STEP 3: BACKEND AUTHENTICATES REQUEST                         │
│  ├─ requireAuth() validates JWT                                │
│  ├─ protectRoute fetches user from MongoDB                     │
│  └─ Proceeds to handleGetSession                               │
│                                                                 │
│  STEP 4: FETCH SESSION FROM DATABASE                           │
│  ├─ Query: Session.findById(sessionId)                         │
│  │         .populate("hostId", "name email profileImageUrl")   │
│  │         .populate("participantId", "...")                   │
│  ├─ Response includes:                                         │
│  │  {                                                          │
│  │    _id: sessionId,                                          │
│  │    problemTitle: "...",                                     │
│  │    difficulty: "...",                                       │
│  │    callId: "...",                                           │
│  │    hostId: { _id, name, email, image },                    │
│  │    participantId: null or { ... },                         │
│  │    status: "active"                                         │
│  │  }                                                          │
│  └─ Sent to frontend                                           │
│                                                                 │
│  STEP 5: FRONTEND DISPLAYS SESSION INFO                        │
│  ├─ Shows problem title & difficulty                           │
│  ├─ Displays host information                                  │
│  ├─ Shows "Join Session" button                                │
│  └─ User confirms to join                                      │
│                                                                 │
│  STEP 6: PARTICIPANT INITIATES JOIN (Frontend)                 │
│  ├─ Click "Join Session" button                                │
│  ├─ POST /api/sessions/:sessionId/join                         │
│  └─ Headers: { Authorization: "Bearer <JWT>" }                 │
│                                                                 │
│  STEP 7: BACKEND VALIDATES JOIN REQUEST                        │
│  ├─ Authenticate request → get req.user                        │
│  ├─ Check: Is session active?                                  │
│  │  └─ If not → return 409 Conflict                            │
│  ├─ Check: Already a participant?                              │
│  │  └─ If yes → return 400 Bad Request                         │
│  └─ Proceed to add participant                                 │
│                                                                 │
│  STEP 8: ADD PARTICIPANT TO MONGODB                            │
│  ├─ Update session document:                                   │
│  │  Session.findByIdAndUpdate(                                │
│  │    sessionId,                                               │
│  │    { participantId: req.user._id },                        │
│  │    { new: true }                                            │
│  │  )                                                          │
│  ├─ Session status remains "active"                            │
│  └─ Participant ID recorded                                    │
│                                                                 │
│  STEP 9: ADD PARTICIPANT TO STREAM CHAT CHANNEL                │
│  ├─ API Call:                                                  │
│  │  chatClient.channel("messaging", callId)                   │
│  │    .addMembers([clerkUserId])                               │
│  ├─ Participant added to existing channel                      │
│  └─ Now receives/sends chat messages                           │
│                                                                 │
│  STEP 10: SUCCESS RESPONSE (Backend → Frontend)                │
│  ├─ HTTP 200 OK                                                │
│  ├─ Response: { session: { ... } }                             │
│  └─ Frontend receives confirmation                             │
│                                                                 │
│  STEP 11: INITIALIZE STREAM CLIENTS (Frontend)                 │
│  ├─ Participant is now part of session                         │
│  ├─ Initialize StreamVideoClient:                              │
│  │  └─ Join call with callId                                   │
│  ├─ Initialize StreamChat client:                              │
│  │  └─ Connect and subscribe to channel                        │
│  └─ Render UI: Video + Chat + Code Editor                      │
│                                                                 │
│  STEP 12: BOTH HOST & PARTICIPANT CONNECTED                    │
│  ├─ Video call established (Stream.io handles P2P)             │
│  ├─ Chat channel shared (messages sync in real-time)           │
│  ├─ Code editor synchronized (optional with WebSocket)         │
│  └─ Session ready for interview                                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Database Update Sequence

```
BEFORE Join:
{
  _id: sessionId,
  problemTitle: "...",
  hostId: hostObjectId,
  participantId: null,      ← Empty
  status: "active"
}

                    ↓ POST /join

AFTER Join:
{
  _id: sessionId,
  problemTitle: "...",
  hostId: hostObjectId,
  participantId: participantObjectId,  ← Filled
  status: "active"
}
```

### Stream Channel Membership Update

```
Channel Members BEFORE:
[hostClerkId]

                    ↓ addMembers([participantClerkId])

Channel Members AFTER:
[hostClerkId, participantClerkId]

Result: Both can see chat history and send messages
```

---

## Module 4: Real-Time Communication Setup

### Overview
Both video calling and chat are powered by Stream.io. Tokens are generated per session to ensure secure, time-limited access.

### Video Call Setup Flow

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  FRONTEND: Initialize Stream Video Client                       │
│  ─────────────────────────────────────────                      │
│  const streamVideoClient = new StreamVideoClient({              │
│    apiKey: VITE_STREAM_ACCESS_KEY,                              │
│    user: {                                                       │
│      id: clerkUserId,                                            │
│      name: userName,                                             │
│      image: profileImage                                         │
│    },                                                            │
│    token: videoCallToken  // Generated by backend               │
│  });                                                             │
│                                                                  │
│  await streamVideoClient.connectUser();                          │
│                                                                  │
│  Then JOIN the call:                                             │
│  ─────────────────────                                           │
│  const call = streamVideoClient.call("default", callId);        │
│  await call.join({                                               │
│    create: true,      // Create if doesn't exist                │
│    data: { ... }      // Optional metadata                      │
│  });                                                             │
│                                                                  │
│  Watch call state for participants:                              │
│  ─────────────────────────────────────────                      │
│  const participants$ = call.state.participants$;               │
│  // Emits list of all connected participants                    │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### Token Generation Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  STEP 1: FRONTEND REQUESTS TOKEN                                │
│  ├─ User loads session page                                     │
│  ├─ GET /api/sessions/:sessionId/token                          │
│  └─ Or POST /api/sessions/:sessionId/join                       │
│                                                                 │
│  STEP 2: BACKEND GENERATES TOKEN                                │
│  ├─ Backend receives request with authenticated user            │
│  ├─ Calls Stream API:                                           │
│  │  const token = streamClient.generateUserToken({              │
│  │    userId: clerkUserId,                                      │
│  │    duration: 3600  // Valid for 1 hour                       │
│  │  })                                                          │
│  ├─ Token is cryptographically signed                           │
│  └─ Token includes user ID & expiration                         │
│                                                                 │
│  STEP 3: BACKEND RETURNS TOKEN                                  │
│  ├─ HTTP 200 OK                                                 │
│  ├─ Response: { token: "eyJhbGciOiJIUzI1NiIs..." }             │
│  └─ Frontend receives token                                     │
│                                                                 │
│  STEP 4: FRONTEND USES TOKEN                                    │
│  ├─ Passes token to StreamVideoClient                           │
│  ├─ Token validates with Stream.io backend                      │
│  ├─ User authenticated for 1 hour                               │
│  └─ Can now join/leave calls                                    │
│                                                                 │
│  STEP 5: TOKEN EXPIRATION HANDLING                              │
│  ├─ After 1 hour, token becomes invalid                         │
│  ├─ Frontend detects token expiration                           │
│  ├─ Requests new token from backend                             │
│  └─ Refreshes StreamVideoClient with new token                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Chat Setup Flow

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  FRONTEND: Initialize Stream Chat Client                        │
│  ─────────────────────────────────────────                      │
│  const chatClient = new StreamChat(                              │
│    VITE_STREAM_ACCESS_KEY                                        │
│  );                                                              │
│                                                                  │
│  await chatClient.connectUser({                                  │
│    id: clerkUserId,                                              │
│    name: userName,                                               │
│    image: profileImage                                           │
│  }, chatToken);  // Token from backend                           │
│                                                                  │
│  Then SUBSCRIBE to channel:                                      │
│  ────────────────────────────                                    │
│  const channel = chatClient.channel("messaging", callId);       │
│  await channel.watch();  // Start receiving messages            │
│                                                                  │
│  Listen to new messages:                                         │
│  ─────────────────────────                                       │
│  channel.on("message.new", (event) => {                         │
│    console.log(event.message);  // Display in UI                │
│  });                                                             │
│                                                                  │
│  Send messages:                                                  │
│  ───────────────                                                │
│  await channel.sendMessage({                                     │
│    text: "Your message here"                                     │
│  });                                                             │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

### Real-Time Architecture

```
┌─────────────────────────┐
│   Frontend (Browser)    │
│                         │
│ ┌─────────────────────┐ │
│ │ StreamVideoClient   │ │
│ │ - Users on call     │ │
│ │ - Audio/Video state │ │
│ └──────────┬──────────┘ │
│            │            │
│            ├────── WebRTC P2P ─────┐
│            │                       │
│ ┌──────────▼──────────┐   ┌────────▼──────┐
│ │ StreamChat Client   │   │  Video Peer   │
│ │ - Messages          │   │  (H.264)      │
│ │ - Channel state     │   │                │
│ └──────────┬──────────┘   └────────┬──────┘
│            │                       │
└────────────┼───────────────────────┼──────┘
             │                       │
        WebSocket              WebRTC/UDP
             │                       │
┌────────────▼───────────────────────▼──────┐
│         Stream.io Backend                 │
│                                           │
│  ┌───────────────────────────────────┐   │
│  │ Video Call Service                │   │
│  │ - Manages participants            │   │
│  │ - Handles P2P negotiation         │   │
│  │ - Recording (optional)            │   │
│  └───────────────────────────────────┘   │
│                                           │
│  ┌───────────────────────────────────┐   │
│  │ Chat Service                      │   │
│  │ - Message persistence             │   │
│  │ - Channel management              │   │
│  │ - Real-time sync                  │   │
│  └───────────────────────────────────┘   │
│                                           │
└───────────────────────────────────────────┘
```

---

## Module 5: Code Execution Flow

### Overview
Users write code in Monaco Editor, send to Piston API for execution, and receive output in real-time.

### Step-by-Step Flow

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  STEP 1: USER WRITES CODE (Frontend)                            │
│  ├─ Monaco Editor displays (language auto-detected)             │
│  ├─ Syntax highlighting enabled                                │
│  ├─ User types Python/JavaScript/Java code                      │
│  ├─ Changes auto-saved to local state                           │
│  └─ User clicks "Run Code" button                               │
│                                                                  │
│  STEP 2: DETECT LANGUAGE & FORMAT REQUEST                       │
│  ├─ Frontend determines language from editor mode                │
│  │  - "javascript" → language: "javascript"                     │
│  │  - "python" → language: "python3"                            │
│  │  - "java" → language: "java"                                 │
│  ├─ Extract user code from editor                               │
│  ├─ Prepare Piston API request:                                │
│  │  {                                                           │
│  │    language: "python3",                                      │
│  │    version: "*",  // Latest version                          │
│  │    files: [                                                  │
│  │      {                                                       │
│  │        name: "main.py",                                      │
│  │        content: "print('Hello')\nprint(sum([1,2,3]))"       │
│  │      }                                                       │
│  │    ],                                                        │
│  │    stdin: "",  // Optional input                             │
│  │    timeout: 3000  // 3 seconds max                           │
│  │  }                                                           │
│  └─ Ready to send                                               │
│                                                                 │
│  STEP 3: SEND TO PISTON API                                     │
│  ├─ POST https://emkc.org/api/v2/piston/execute                │
│  ├─ Headers: { "Content-Type": "application/json" }             │
│  ├─ Timeout: 5 seconds (code execution + network)               │
│  └─ Frontend shows: "Running code..."                           │
│                                                                 │
│  STEP 4: PISTON EXECUTES CODE (Sandboxed Environment)           │
│  ├─ Piston spins up isolated sandbox                            │
│  ├─ Writes code to filesystem                                   │
│  ├─ Invokes language runtime (python, node, java, etc)         │
│  ├─ Captures stdout, stderr, and exit code                      │
│  ├─ Enforces timeout (kills process if > 3 seconds)             │
│  └─ Returns result                                              │
│                                                                 │
│  STEP 5: PISTON RETURNS RESULT                                  │
│  ├─ Response includes:                                          │
│  │  {                                                           │
│  │    "language": "python3",                                    │
│  │    "version": "3.11.0",                                      │
│  │    "run": {                                                  │
│  │      "stdout": "Hello\n6",  // Program output                │
│  │      "stderr": "",          // Error messages                │
│  │      "code": 0,             // Exit code (0 = success)       │
│  │      "signal": null         // Signal (null = normal exit)   │
│  │    }                                                         │
│  │  }                                                           │
│  └─ Frontend receives result                                    │
│                                                                 │
│  STEP 6: DISPLAY RESULTS (Frontend)                             │
│  ├─ if (code === 0 && !stderr):                                 │
│  │  ├─ Display stdout in OutputPanel                            │
│  │  ├─ Color: Green ✓                                           │
│  │  ├─ Show celebration animation (confetti)                    │
│  │  └─ Success toast notification                               │
│  │                                                              │
│  ├─ else (code !== 0 or stderr):                                │
│  │  ├─ Display error message                                    │
│  │  ├─ Show line number if available                            │
│  │  ├─ Color: Red ✗                                             │
│  │  └─ Error toast notification                                │
│  │                                                              │
│  └─ User can modify and run again                               │
│                                                                 │
│  STEP 7: OPTIONAL - SHARE OUTPUT IN CHAT                        │
│  ├─ User clicks "Share Result"                                  │
│  ├─ Sends message to Stream Chat:                               │
│  │  "Just ran code! Output: 6"                                 │
│  └─ Both host & participant see result                          │
│                                                                 │
└──────────────────────────────────────────────────────────────────┘
```

### Architecture Diagram

```
┌─────────────────────────────────────┐
│    React Frontend (Browser)         │
│                                     │
│ ┌──────────────────────────────┐   │
│ │ Monaco Editor                │   │
│ │ - Syntax highlighting        │   │
│ │ - Language auto-detect       │   │
│ │ - Code: print('Hello')       │   │
│ └────────────┬─────────────────┘   │
│              │                      │
│      "Run Code" button              │
│              │                      │
│ ┌────────────▼─────────────────┐   │
│ │ Code Formatter               │   │
│ │ - Extract code text          │   │
│ │ - Detect language            │   │
│ │ - Build Piston request       │   │
│ └────────────┬─────────────────┘   │
│              │                      │
└──────────────┼──────────────────────┘
               │
          HTTP POST
               │
               ▼
┌──────────────────────────────────┐
│   Piston API (emkc.org)          │
│   POST /api/v2/piston/execute    │
│                                  │
│ Sandbox Environment:             │
│ ├─ Write file: main.py           │
│ ├─ Execute: python3 main.py      │
│ ├─ Capture stdout/stderr         │
│ ├─ Enforce timeout (3s)          │
│ └─ Return: code, stdout, stderr  │
│                                  │
└──────────────┬───────────────────┘
               │
          JSON Response
               │
┌──────────────▼──────────────────────┐
│  Frontend: Display Output            │
│                                      │
│  ┌──────────────────────────────┐   │
│  │ OutputPanel Component        │   │
│  │                              │   │
│  │ Exit Code: 0 ✓               │   │
│  │ Output:                      │   │
│  │ Hello                        │   │
│  │ 6                            │   │
│  │                              │   │
│  │ [🎉 Celebration Animation]   │   │
│  └──────────────────────────────┘   │
│                                      │
└──────────────────────────────────────┘
```

### Code Implementation (Frontend)

```javascript
// In hooks/useStream.js or CodeEditor.jsx

async function executeCode() {
  const code = editorRef.current.getValue();
  const language = editorLanguage;  // "python3", "javascript", "java"
  
  try {
    setLoading(true);
    const response = await fetch("https://emkc.org/api/v2/piston/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language,
        version: "*",
        files: [{ name: `main.${getExtension(language)}`, content: code }],
        stdin: "",
        timeout: 3000
      })
    });

    const result = await response.json();
    
    if (result.run.code === 0) {
      setOutput(result.run.stdout);
      setError(null);
      // Show celebration
      confetti();
      toast.success("Code executed successfully!");
    } else {
      setOutput("");
      setError(result.run.stderr || `Exit code: ${result.run.code}`);
      toast.error("Execution failed");
    }
  } catch (error) {
    setError("Failed to execute code");
    toast.error("Network error");
  } finally {
    setLoading(false);
  }
}
```

### Supported Languages & Runtimes
- **Python 3**: python3
- **JavaScript**: javascript (Node.js)
- **Java**: java
- **C++**: cpp
- **Go**: go
- And 30+ more languages via Piston

---

## Module 6: Session Termination Flow

### Overview
When the host ends a session, all resources (MongoDB, Stream video call, and chat channel) are cleaned up.

### Step-by-Step Flow

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  STEP 1: HOST INITIATES SESSION END (Frontend)                  │
│  ├─ Host clicks "End Session" button                            │
│  ├─ Confirmation modal appears:                                 │
│  │  "Are you sure you want to end this session?"               │
│  ├─ Host confirms                                               │
│  └─ Request initiated                                           │
│                                                                 │
│  STEP 2: FRONTEND SENDS END REQUEST                             │
│  ├─ POST /api/sessions/:sessionId/end                           │
│  ├─ Body: {} (empty)                                            │
│  ├─ Headers: { Authorization: "Bearer <JWT>" }                  │
│  └─ Axios sends request                                         │
│                                                                 │
│  STEP 3: BACKEND AUTHENTICATES & VALIDATES                      │
│  ├─ requireAuth() validates JWT                                 │
│  ├─ protectRoute fetches user from MongoDB                      │
│  ├─ handleEndSession receives request                           │
│  ├─ Check: Is requester the session host?                      │
│  │  ├─ Query: Session.findById(sessionId)                      │
│  │  ├─ Compare: req.user._id === session.hostId                │
│  │  └─ If false → return 403 Forbidden                         │
│  └─ Check: Is session already active?                           │
│     ├─ If not → return 409 Conflict                             │
│     └─ Proceed to cleanup                                       │
│                                                                 │
│  STEP 4: DELETE STREAM VIDEO CALL                               │
│  ├─ API Call: streamClient.video.call("default", callId).delete()
│  ├─ Stream terminates all peer connections                      │
│  ├─ All participants disconnected from video                    │
│  ├─ Call metadata archived (optional)                           │
│  └─ Video call deleted                                          │
│                                                                 │
│  STEP 5: DELETE STREAM CHAT CHANNEL                             │
│  ├─ API Call: chatClient.channel("messaging", callId).delete()  │
│  ├─ All channel messages preserved in database                  │
│  ├─ Channel members notified (optional)                         │
│  ├─ Channel becomes inaccessible                                │
│  └─ Chat channel deleted                                        │
│                                                                 │
│  STEP 6: UPDATE MONGODB SESSION STATUS                          │
│  ├─ Update: Session.findByIdAndUpdate(                          │
│  │   sessionId,                                                │
│  │   {                                                         │
│  │     status: "completed",                                    │
│  │     endedAt: new Date()                                     │
│  │   },                                                        │
│  │   { new: true }                                             │
│  │ )                                                           │
│  ├─ Session marked as completed                                │
│  └─ Timestamp recorded                                          │
│                                                                 │
│  STEP 7: SUCCESS RESPONSE (Backend → Frontend)                  │
│  ├─ HTTP 200 OK                                                 │
│  ├─ Response: { message: "Session ended successfully" }         │
│  └─ Frontend receives confirmation                              │
│                                                                 │
│  STEP 8: CLEANUP ON FRONTEND                                    │
│  ├─ StreamVideoClient disconnects                               │
│  │  └─ await call.leave()                                      │
│  ├─ StreamChat client disconnects                               │
│  │  └─ await chatClient.disconnectUser()                       │
│  ├─ Monaco Editor cleared                                       │
│  ├─ Stop any running code execution                             │
│  └─ Unsubscribe from all listeners                              │
│                                                                 │
│  STEP 9: REDIRECT & NOTIFY                                      │
│  ├─ User redirected to dashboard                                │
│  │  └─ URL: /dashboard                                          │
│  ├─ Success notification shown                                  │
│  │  "Session ended. You can view session history."             │
│  └─ Session no longer appears in active sessions                │
│                                                                 │
│  STEP 10: PARTICIPANT EXPERIENCE (Automatic Disconnect)         │
│  ├─ Participant receives disconnect event from Stream           │
│  ├─ Video call drops automatically                              │
│  ├─ Chat channel closes                                         │
│  ├─ Optional: Toast notification                                │
│  │  "Host ended the session"                                   │
│  └─ Participant redirected to dashboard                         │
│                                                                 │
│  STEP 11: SESSION DATA ARCHIVED                                 │
│  ├─ MongoDB stores completed session for history                │
│  ├─ User can view past sessions:                                │
│  │  ├─ Problem solved                                           │
│  │  ├─ Duration of session                                      │
│  │  ├─ Timestamp                                                │
│  │  └─ Participant information                                  │
│  └─ Data available for analytics/replay                         │
│                                                                 │
└──────────────────────────────────────────────────────────────────┘
```

### State Transition Diagram

```
Session Creation:
├─ Initial State:
│  {
│    status: "active",
│    hostId: ObjectId,
│    participantId: null,
│    createdAt: timestamp,
│    endedAt: null
│  }
│
└─ After Host Joins → Participant joins:
   {
     status: "active",
     hostId: ObjectId,
     participantId: ObjectId,  ← Filled
     createdAt: timestamp,
     endedAt: null
   }


Session Termination:
├─ End Session Triggered
│  └─ API: POST /api/sessions/:sessionId/end
│
├─ Validation Checks:
│  ├─ Is user the host? (req.user._id === session.hostId)
│  └─ Is session active? (session.status === "active")
│
├─ Cleanup Operations:
│  ├─ streamClient.video.call("default", callId).delete()
│  ├─ chatClient.channel("messaging", callId).delete()
│  └─ Session.findByIdAndUpdate(id, { status: "completed" })
│
└─ Final State:
   {
     status: "completed",  ← Changed
     hostId: ObjectId,
     participantId: ObjectId,
     createdAt: timestamp,
     endedAt: new Date()   ← Set
   }
```

### Code Implementation (Backend)

```javascript
export async function handleEndSession(req, res) {
  try {
    const { sessionId } = req.params;
    const dbUserId = req.user._id;

    // Fetch session and verify ownership
    const session = await Session.findById(sessionId);
    
    if (!session) {
      return res.status(404).json({ message: "Session not found!" });
    }

    if (!session.hostId.equals(dbUserId)) {
      return res.status(403).json({ message: "Only the host can end the session!" });
    }

    if (session.status !== "active") {
      return res.status(409).json({ message: "Session is not active!" });
    }

    // Delete Stream resources
    try {
      await streamClient.video.call("default", session.callId).delete();
      await chatClient.channel("messaging", session.callId).delete();
    } catch (streamError) {
      console.error("Stream deletion error (non-blocking):", streamError);
      // Continue even if Stream deletion fails
    }

    // Update session status in MongoDB
    const updatedSession = await Session.findByIdAndUpdate(
      sessionId,
      { status: "completed", endedAt: new Date() },
      { new: true }
    );

    return res.status(200).json({
      message: "Session ended successfully",
      session: updatedSession
    });
  } catch (error) {
    console.error("End session error:", error);
    return res.status(500).json({
      message: "Failed to end session. Please try again."
    });
  }
}
```

---

## Database Schema

### Users Collection

```javascript
{
  _id: ObjectId,
  clerkId: String,           // Unique ID from Clerk
  name: String,              // First + Last name
  email: String,             // Email address
  profileImageUrl: String,   // Avatar URL
  createdAt: Date,           // Account creation time
  updatedAt: Date            // Last update time
}
```

### Sessions Collection

```javascript
{
  _id: ObjectId,
  problemTitle: String,      // e.g., "Merge k Sorted Lists"
  difficulty: String,        // "easy" | "medium" | "hard"
  callId: String,            // Unique call ID for Stream.io
  hostId: ObjectId,          // Reference to Users._id
  participantId: ObjectId,   // Reference to Users._id (null until joined)
  status: String,            // "active" | "completed"
  createdAt: Date,           // Session creation time
  endedAt: Date,             // When session ended (null for active)
  updatedAt: Date
}
```

### Stream.io User Object

```javascript
{
  id: String,                // Same as clerkId
  name: String,              // User's full name
  image: String,             // Profile image URL
  custom: {
    // Optional custom fields
  }
}
```

### Stream.io Call Object

```javascript
{
  id: String,                // Call ID (e.g., "session_1702561234000_a7x9k2")
  type: String,              // "default"
  created_by_id: String,     // clerkId of host
  custom: {
    problemTitle: String,
    difficulty: String,
    sessionId: String        // MongoDB session._id
  },
  participants: [
    {
      user_id: String,
      role: String,          // "user"
      // ... more fields
    }
  ]
}
```

### Stream.io Channel Object

```javascript
{
  id: String,                // Same as callId
  type: String,              // "messaging"
  data: {
    name: String,            // "Merge k Sorted Lists session"
    created_by_id: String    // clerkId of host
  },
  members: [
    {
      user_id: String,       // clerkId of members
      // ... more fields
    }
  ]
}
```

---

## API Endpoints Reference

### Session Management

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|----------------|
| POST | `/api/sessions` | Create new session | ✓ |
| GET | `/api/sessions` | List all sessions | ✓ |
| GET | `/api/sessions/:sessionId` | Get single session details | ✓ |
| POST | `/api/sessions/:sessionId/join` | Join existing session | ✓ |
| POST | `/api/sessions/:sessionId/end` | End session (host only) | ✓ |
| GET | `/api/sessions/active` | Get active sessions | ✓ |
| GET | `/api/sessions/recent` | Get past sessions | ✓ |

### Chat Management

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|----------------|
| GET | `/api/chats/:sessionId/token` | Get chat token | ✓ |
| POST | `/api/chats/:sessionId/message` | Send message | ✓ |

### Request/Response Examples

**Create Session**
```bash
POST /api/sessions
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "problemTitle": "Merge k Sorted Lists",
  "difficulty": "hard"
}

Response (201):
{
  "session": {
    "_id": "507f1f77bcf86cd799439011",
    "problemTitle": "Merge k Sorted Lists",
    "difficulty": "hard",
    "callId": "session_1702561234000_a7x9k2",
    "hostId": "507f1f77bcf86cd799439012",
    "participantId": null,
    "status": "active",
    "createdAt": "2023-12-14T10:20:00Z"
  }
}
```

**Join Session**
```bash
POST /api/sessions/507f1f77bcf86cd799439011/join
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

Response (200):
{
  "session": {
    "_id": "507f1f77bcf86cd799439011",
    "problemTitle": "Merge k Sorted Lists",
    "difficulty": "hard",
    "callId": "session_1702561234000_a7x9k2",
    "hostId": "507f1f77bcf86cd799439012",
    "participantId": "507f1f77bcf86cd799439013",  ← Now filled
    "status": "active"
  }
}
```

**Get Chat Token**
```bash
GET /api/chats/session_1702561234000_a7x9k2/token
Authorization: Bearer <JWT_TOKEN>

Response (200):
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

## Complete System Flow Diagram

```
┌───────────────────────────────────────────────────────────────────────┐
│                         MODUO PLATFORM FLOW                           │
└───────────────────────────────────────────────────────────────────────┘

1️⃣  SIGNUP & AUTHENTICATION
   User → Clerk SDK → Clerk Backend → Inngest → MongoDB + Stream
   (User created and synced to all systems)

                              ↓

2️⃣  HOST CREATES SESSION
   Host → Frontend → POST /api/sessions → Backend
   ├─ Create MongoDB session doc
   ├─ Create Stream video call
   └─ Create Stream chat channel
   (Session ready for participants)

                              ↓

3️⃣  PARTICIPANT JOINS SESSION
   Participant → Frontend → Session URL → GET /api/sessions/:id
   ├─ Fetch session details
   ├─ POST /api/sessions/:id/join
   ├─ Update MongoDB (add participantId)
   └─ Add to Stream chat channel
   (Both now connected)

                              ↓

4️⃣  REAL-TIME COMMUNICATION SETUP
   Both → Frontend → Request tokens from backend
   ├─ Initialize StreamVideoClient
   │  └─ Join video call via Stream.io
   ├─ Initialize StreamChat client
   │  └─ Connect to messaging channel
   └─ Load Code Editor + UI
   (Ready for interview)

                              ↓

5️⃣  CODE EXECUTION
   User → Monaco Editor → Run Code
   ├─ Send to Piston API
   ├─ Piston executes in sandbox
   ├─ Return output/errors
   └─ Display results in UI
   (Code tested, can share in chat)

                              ↓

6️⃣  SESSION TERMINATION
   Host → Clicks "End Session"
   ├─ POST /api/sessions/:id/end
   ├─ Delete Stream video call
   ├─ Delete Stream chat channel
   ├─ Update MongoDB (status = "completed")
   └─ Redirect both users to dashboard
   (Session archived for history)

                              ↓

7️⃣  VIEW SESSION HISTORY
   User → Dashboard → GET /api/sessions/recent
   ├─ Display all past sessions
   ├─ Show problem, difficulty, duration
   └─ Optional: Review code/chat (if saved)
```

---

## Summary Table: Technologies & Responsibilities

| Component | Technology | Responsibility |
|-----------|-----------|-----------------|
| **Frontend** | React 19 + Vite | UI/UX, state management, code editing |
| **Backend** | Express.js | API routes, auth middleware, DB queries |
| **Database** | MongoDB | Persist users, sessions, metadata |
| **Authentication** | Clerk | User signup/login, JWT tokens, webhooks |
| **Real-Time Video** | Stream.io Video SDK | P2P video calls, participant management |
| **Real-Time Chat** | Stream.io Chat SDK | Messaging, channel management, history |
| **Code Execution** | Piston API | Sandboxed code compilation & execution |
| **Background Jobs** | Inngest | Event processing, webhook handling |
| **Styling** | TailwindCSS + DaisyUI | Responsive design, UI components |
| **Code Editing** | Monaco Editor | Syntax highlighting, code completion |

---

## Key Takeaways for B.Tech CSE Project

### Scalability Considerations
- ✅ Stateless backend allows horizontal scaling
- ✅ MongoDB ensures data persistence
- ✅ Stream.io handles real-time infrastructure
- ✅ Piston API scales code execution requests

### Security Features
- ✅ Clerk manages authentication securely
- ✅ JWT tokens validate API requests
- ✅ Protected routes require `requireAuth()` middleware
- ✅ Stream.io tokens are time-limited
- ✅ Piston runs code in isolated sandboxes

### Real-Time Architecture
- ✅ WebSocket connections for video/chat
- ✅ Event-driven updates for participants
- ✅ Message history persisted in Stream.io
- ✅ Automatic reconnection handling

### Error Handling
- ✅ Fallback for missing users (auto-create from Clerk)
- ✅ Rollback for failed Stream operations
- ✅ Timeout for code execution (prevents infinite loops)
- ✅ Comprehensive logging for debugging

---

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      PRODUCTION ENVIRONMENT                     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │            Frontend (React SPA)                          │  │
│  │  - Hosted: Vercel / Netlify / Render                    │  │
│  │  - Build: npm run build (Vite)                          │  │
│  │  - Assets: CDN cached                                    │  │
│  │  - Region: Global distribution                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │            Backend (Node.js)                            │  │
│  │  - Hosted: Render / Railway / Fly.io                    │  │
│  │  - Port: 3000                                            │  │
│  │  - Environment: Node 18+ LTS                             │  │
│  │  - Process Manager: PM2                                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │            Database (MongoDB)                           │  │
│  │  - Hosted: MongoDB Atlas                                │  │
│  │  - Cluster: M10+ (production)                            │  │
│  │  - Replication: 3-node replica set                       │  │
│  │  - Backup: Daily automated                               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

External Services:
├─ Clerk: Authentication SaaS
├─ Stream.io: Real-time infrastructure
├─ Piston API: Code execution service
└─ Inngest: Serverless event processing
```

---

This comprehensive system design document covers all aspects of the Moduo platform, from user authentication to session termination, with detailed explanations, code examples, and architecture diagrams suitable for a final-year B.Tech CSE project presentation.
