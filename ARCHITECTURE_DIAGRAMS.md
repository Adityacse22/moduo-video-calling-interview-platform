# Moduo: Architecture Diagrams & Flowcharts

This document contains visual Mermaid diagrams for the system design.

---

## 1. High-Level System Architecture

```mermaid
graph TB
    subgraph Client["🖥️ Frontend Layer"]
        A["React App<br/>(Vite)"]
        B["Clerk Auth"]
        C["Monaco Editor"]
    end

    subgraph Backend["🔧 Application Layer"]
        D["Express Server<br/>(Port 3000)"]
        E["Auth Middleware"]
        F["Route Handlers"]
    end

    subgraph Database["💾 Data Layer"]
        G["MongoDB<br/>(Users, Sessions)"]
    end

    subgraph RealTime["⚡ Real-Time Layer"]
        H["Stream.io<br/>(Video + Chat)"]
    end

    subgraph External["🌐 External Services"]
        I["Inngest<br/>(Events)"]
        J["Piston API<br/>(Code Execution)"]
    end

    A -->|REST API| D
    B -->|Webhooks| I
    I -->|User Events| D
    D -->|User Lookup| G
    D -->|Token Generation| H
    D -->|Code Request| J
    A -->|Clerk JWT| B
    C -->|Run Code| J
    H -->|Video/Chat| A
    
    style A fill:#61dafb,stroke:#333,stroke-width:2px
    style H fill:#00d4aa,stroke:#333,stroke-width:2px
    style G fill:#13aa52,stroke:#333,stroke-width:2px
    style J fill:#ff9e64,stroke:#333,stroke-width:2px
```

---

## 2. User Authentication & Sync Flow

```mermaid
sequenceDiagram
    participant User
    participant Clerk as Clerk SDK
    participant ClerkBackend as Clerk Backend
    participant Inngest
    participant MongoDB
    participant Stream as Stream.io

    User->>Clerk: Sign up (email, password)
    activate Clerk
    Clerk->>ClerkBackend: Send credentials
    ClerkBackend->>ClerkBackend: Validate & store
    ClerkBackend->>Clerk: Session token
    Clerk->>User: Session ready
    deactivate Clerk

    ClerkBackend->>Inngest: Webhook (clerk/user.created)
    activate Inngest
    Inngest->>MongoDB: Create user document
    activate MongoDB
    MongoDB-->>Inngest: User created
    deactivate MongoDB

    Inngest->>Stream: upsertUser(clerkId, name, image)
    activate Stream
    Stream-->>Inngest: User synced
    deactivate Stream
    deactivate Inngest

    User->>User: User ready to use app
```

---

## 3. Session Creation Flow

```mermaid
graph TD
    A["Host Clicks<br/>'Create Session'"] --> B["Select Problem<br/>& Difficulty"]
    B --> C["POST /api/sessions<br/>(with JWT)"]
    C --> D["Backend Auth<br/>(requireAuth)"]
    D --> E["Generate<br/>callId"]
    E --> F["Create MongoDB<br/>Session Document"]
    F --> G["Create Stream<br/>Video Call"]
    G --> H["Create Stream<br/>Chat Channel"]
    H --> I["Return 201<br/>+ Session Data"]
    I --> J["Redirect to<br/>/session/:id"]
    J --> K["Initialize<br/>StreamVideoClient"]
    K --> L["Initialize<br/>StreamChat"]
    L --> M["Load Monaco<br/>Editor"]
    M --> N["Host Ready<br/>for Interview"]

    style A fill:#4CAF50,stroke:#333,stroke-width:2px,color:#fff
    style N fill:#4CAF50,stroke:#333,stroke-width:2px,color:#fff
    style E fill:#FF9800,stroke:#333
    style F fill:#2196F3,stroke:#333,color:#fff
    style G fill:#00BCD4,stroke:#333,color:#fff
    style H fill:#00BCD4,stroke:#333,color:#fff
```

---

## 4. Session Join Flow (Participant)

```mermaid
sequenceDiagram
    participant Participant
    participant Frontend
    participant Backend
    participant MongoDB
    participant Stream as Stream.io

    Participant->>Frontend: Open session URL
    Frontend->>Backend: GET /api/sessions/:id
    Backend->>MongoDB: Query session doc
    activate MongoDB
    MongoDB-->>Backend: Session found
    deactivate MongoDB

    Backend-->>Frontend: Session details
    Frontend->>Participant: Show session info<br/>+ Join button

    Participant->>Frontend: Click "Join"
    Frontend->>Backend: POST /api/sessions/:id/join
    
    activate Backend
    Backend->>Backend: Verify not already joined
    Backend->>MongoDB: Add participantId
    MongoDB-->>Backend: Updated
    
    Backend->>Stream: channel.addMembers([userId])
    Stream-->>Backend: Member added
    Backend-->>Frontend: 200 OK
    deactivate Backend

    Frontend->>Frontend: Connect StreamVideoClient
    Frontend->>Frontend: Connect StreamChat
    Frontend->>Participant: Interview ready!
```

---

## 5. Real-Time Communication Setup

```mermaid
graph TB
    subgraph Frontend["Frontend (Browser)"]
        A["Request<br/>Tokens"]
        B["StreamVideoClient<br/>Initialization"]
        C["StreamChat<br/>Initialization"]
    end

    subgraph Backend["Backend"]
        D["GET /token"]
        E["Generate<br/>Video Token"]
        F["Generate<br/>Chat Token"]
    end

    subgraph StreamIO["Stream.io Infrastructure"]
        G["Video Call<br/>Service"]
        H["Chat<br/>Service"]
    end

    subgraph Streaming["Real-Time Connection"]
        I["WebRTC<br/>P2P Video"]
        J["WebSocket<br/>Messages"]
    end

    A -->|GET /token| D
    D --> E
    D --> F
    E -->|Video Token| B
    F -->|Chat Token| C
    B -->|Connect with token| G
    C -->|Connect with token| H
    G -->|P2P Negotiation| I
    H -->|Message Sync| J
    I -->|Audio/Video Stream| I
    J -->|Chat Messages| J

    style B fill:#61dafb,stroke:#333
    style C fill:#00d4aa,stroke:#333
    style G fill:#FF6B6B,stroke:#333,color:#fff
    style H fill:#4ECDC4,stroke:#333
```

---

## 6. Code Execution Pipeline

```mermaid
graph LR
    A["Monaco<br/>Editor"] --> B["User Writes<br/>Code"]
    B --> C["Click<br/>Run Code"]
    C --> D["Detect<br/>Language"]
    D --> E["Build Piston<br/>Request"]
    E --> F["POST<br/>emkc.org/api/v2/piston/execute"]

    F -->|HTTP POST| G["Piston<br/>Sandbox"]
    G --> H["Write File"]
    H --> I["Execute<br/>Runtime"]
    I --> J{Execution<br/>Result}

    J -->|Success| K["Capture<br/>stdout"]
    K --> L["Return<br/>JSON Response"]

    J -->|Error| M["Capture<br/>stderr"]
    M --> L

    L -->|HTTP 200| N["Frontend<br/>Receives<br/>Result"]
    N --> O{Status<br/>Check}

    O -->|Exit Code 0| P["Display Output<br/>Green ✓"]
    P --> Q["Show Confetti"]
    Q --> R["Success Toast"]

    O -->|Exit Code != 0| S["Display Error<br/>Red ✗"]
    S --> T["Error Toast"]

    R --> U["User Sees<br/>Result"]
    T --> U

    style A fill:#61dafb,stroke:#333
    style P fill:#4CAF50,stroke:#333,color:#fff
    style S fill:#F44336,stroke:#333,color:#fff
    style U fill:#FFC107,stroke:#333,color:#000
```

---

## 7. Session Termination Workflow

```mermaid
graph TD
    A["Host Clicks<br/>'End Session'"] --> B["Confirmation<br/>Dialog"]
    B --> C["Confirm End"]
    C --> D["POST /api/sessions/:id/end"]
    D --> E["Verify Host<br/>Ownership"]
    E -->|Not Host| F["❌ 403 Forbidden"]
    E -->|Valid Host| G["Delete Stream<br/>Video Call"]
    G --> H["Delete Stream<br/>Chat Channel"]
    H --> I["Update MongoDB<br/>status = completed"]
    I --> J["Return 200 OK"]
    J --> K["Frontend:<br/>Disconnect Video"]
    K --> L["Frontend:<br/>Disconnect Chat"]
    L --> M["Redirect to<br/>Dashboard"]
    M --> N["Session Archived<br/>in History"]

    style A fill:#F44336,stroke:#333,color:#fff,stroke-width:2px
    style F fill:#F44336,stroke:#333,color:#fff
    style G fill:#FF9800,stroke:#333
    style H fill:#FF9800,stroke:#333
    style N fill:#4CAF50,stroke:#333,color:#fff,stroke-width:2px
```

---

## 8. Complete Interview Session Lifecycle

```mermaid
stateDiagram-v2
    [*] --> HostCreatesSession: Host initiates
    
    HostCreatesSession --> SessionActive: Session created<br/>+ stored in MongoDB<br/>+ Stream resources ready
    
    SessionActive --> ParticipantJoins: Participant clicks<br/>join link
    
    ParticipantJoins --> BothConnected: Both added to<br/>MongoDB + Stream<br/>Video & chat ready
    
    BothConnected --> CodeExecution: Interview starts
    
    CodeExecution --> CodesRun: User runs code<br/>via Piston API
    
    CodesRun --> CodeExecution: More runs or<br/>just chat
    
    CodeExecution --> HostEndsSession: Host clicks<br/>end session
    
    HostEndsSession --> SessionCompleted: Stream resources<br/>deleted<br/>MongoDB updated<br/>to completed
    
    SessionCompleted --> ArchivedHistory: Session stored<br/>in history
    
    ArchivedHistory --> [*]

    style HostCreatesSession fill:#FF6B6B
    style SessionActive fill:#4ECDC4
    style BothConnected fill:#45B7D1
    style CodeExecution fill:#FFA07A
    style SessionCompleted fill:#98D8C8
    style ArchivedHistory fill:#6C5CE7
```

---

## 9. Database Collections Relationship

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "hostId"
    USERS ||--o{ SESSIONS : "participantId"

    USERS {
        ObjectId _id
        String clerkId
        String name
        String email
        String profileImageUrl
        DateTime createdAt
        DateTime updatedAt
    }

    SESSIONS {
        ObjectId _id
        String problemTitle
        String difficulty
        String callId
        ObjectId hostId
        ObjectId participantId
        String status
        DateTime createdAt
        DateTime endedAt
        DateTime updatedAt
    }
```

---

## 10. API Route Protection & Execution Flow

```mermaid
graph LR
    A["Client<br/>Request"] -->|HTTP + JWT| B["Express<br/>Server"]
    B --> C["clerkMiddleware<br/>req.auth = {userId}"]
    C --> D["requireAuth<br/>Validates JWT"]
    D -->|Valid| E["protectRoute<br/>Middleware"]
    D -->|Invalid| F["❌ 401<br/>Unauthorized"]
    E --> G["Fetch User<br/>from MongoDB"]
    G -->|Found| H["req.user = {user}"]
    G -->|Not Found| I["Auto-create<br/>from Clerk"]
    H --> J["Proceed to<br/>Route Handler"]
    I --> J
    J --> K["Execute Controller<br/>Logic"]
    K --> L["Send Response"]
    L -->|JSON| M["Client<br/>Receives"]

    style B fill:#4CAF50,stroke:#333,color:#fff,stroke-width:2px
    style C fill:#2196F3,stroke:#333,color:#fff
    style D fill:#2196F3,stroke:#333,color:#fff
    style E fill:#FF9800,stroke:#333
    style G fill:#FF9800,stroke:#333
    style J fill:#4CAF50,stroke:#333,color:#fff
    style F fill:#F44336,stroke:#333,color:#fff
    style M fill:#4CAF50,stroke:#333,color:#fff
```

---

## 11. Stream.io Integration Points

```mermaid
graph TB
    subgraph Auth["Authentication"]
        A["Clerk"]
        B["generateUserToken<br/>for Stream"]
    end

    subgraph Video["Video Calling"]
        C["streamClient<br/>.video"]
        D["call.getOrCreate"]
        E["call.delete"]
    end

    subgraph Chat["Messaging"]
        F["chatClient<br/>.channel"]
        G["channel.create"]
        H["channel.delete"]
        I["channel.addMembers"]
    end

    subgraph User["User Sync"]
        J["upsertStreamUser"]
    end

    A --> B
    B -->|Token| Video
    B -->|Token| Chat

    Video --> D
    D -->|Create Call| E

    Chat --> G
    G -->|Create Channel| H
    G -->|Add Members| I

    Auth --> J
    J -->|Sync Profile| Chat
    J -->|Sync Profile| Video

    style Video fill:#FF6B6B,color:#fff,stroke:#333
    style Chat fill:#4ECDC4,color:#fff,stroke:#333
    style User fill:#6C5CE7,color:#fff,stroke:#333
```

---

## 12. Error Handling & Recovery

```mermaid
graph TD
    A["API Request"]
    A --> B{Authentication<br/>Valid?}

    B -->|No| C["401<br/>Unauthorized"]
    B -->|Yes| D{Route<br/>Validation?}

    D -->|Failed| E["400<br/>Bad Request"]
    D -->|Passed| F{Database<br/>Operation}

    F -->|Error| G["500<br/>Internal Error"]
    F -->|Success| H{Stream.io<br/>Operation}

    H -->|Error| I["Rollback DB<br/>+ 500 Error"]
    H -->|Success| J["200/201<br/>Success"]

    K["Catch & Log<br/>Error"] -.-> |All Errors| L["Developer<br/>Notified"]

    C --> K
    E --> K
    G --> K
    I --> K

    style J fill:#4CAF50,color:#fff,stroke:#333,stroke-width:2px
    style C fill:#F44336,color:#fff,stroke:#333
    style E fill:#F44336,color:#fff,stroke:#333
    style G fill:#F44336,color:#fff,stroke:#333
    style I fill:#FF9800,color:#fff,stroke:#333
```

---

## Summary

These diagrams provide visual representations of:
- ✅ System architecture & component interactions
- ✅ Authentication flow & user sync
- ✅ Session creation & joining processes
- ✅ Real-time communication setup
- ✅ Code execution pipeline
- ✅ Session termination & cleanup
- ✅ Database relationships
- ✅ API protection mechanisms
- ✅ Stream.io integration
- ✅ Error handling strategies

Combined with the detailed SYSTEM_DESIGN.md document, these serve as comprehensive documentation for a B.Tech CSE final-year project.
