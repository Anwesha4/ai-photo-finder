# AI Photo Finder

**Every photo you're in, without searching.**

AI Photo Finder is an AI-powered event photo discovery platform that helps attendees find their photographs without manually browsing hundreds of images. Organisers can create event galleries, upload photographs, and share access through QR codes. Attendees can upload a selfie to discover event photographs in which they appear.

The application combines a React frontend, Node.js and Express backend, MongoDB, and a Python-based facial recognition service powered by InsightFace.

## Features

### Event Management
- **Event Creation:** Create dedicated galleries for events with event access credentials.
- **Event Sharing:** Generate QR codes and shareable links for event galleries.
- **Creator Access:** Return to existing events and manage galleries.
- **Photo Management:** Upload, view, download, and delete event photographs.
- **Event Deletion:** Allow authorised organisers to delete their events.

### Authentication and Security
- **Organiser Registration and Login:** Create an organiser account and authenticate securely.
- **JWT Authentication:** Verify authenticated requests using JSON Web Tokens.
- **Event Ownership Verification:** Restrict protected management operations to the event owner.
- **Password Protection:** Protect event access using a password stored as a hash.
- **Protected Routes:** Apply authentication and authorisation middleware to management operations.

### AI-Powered Photo Discovery
- **Face Detection:** Detect faces in uploaded event photographs using InsightFace.
- **Face Embeddings:** Generate 512-dimensional numerical representations of detected faces.
- **Selfie Matching:** Compare a participant's selfie against faces detected in event photographs.
- **Similarity-Based Retrieval:** Return photographs containing faces that meet the configured matching threshold.

### User Experience
- Responsive React interface.
- QR-code-based gallery sharing.
- Separate organiser and attendee workflows.
- Photo viewing and downloading through the event gallery.

## How It Works

1. An organiser registers or logs in to the application.
2. The organiser creates an event and configures its access credentials.
3. The application creates an event gallery and generates a shareable QR code.
4. The organiser uploads event photographs.
5. The backend processes the uploads and coordinates face extraction through the Python AI service.
6. InsightFace detects faces and generates numerical embeddings for detected faces.
7. The embeddings and associated photo metadata are made available for matching.
8. An attendee opens the event and uploads a selfie through the **Find My Photos** feature.
9. The AI service extracts the selfie's face embedding.
10. The application compares the selfie embedding with stored event-photo embeddings using similarity matching.
11. Matching photographs are returned for viewing and downloading.
12. Authenticated organisers can manage their galleries, subject to event ownership and the applicable access checks.

## Architecture

```text
                     Attendees / Organisers
                              |
                              v
                     React + Vite Frontend
                              |
                         HTTP / API
                              |
                              v
                    Node.js + Express API
                       /      |       \
                      /       |        \
                     v        v         v
                 MongoDB   Photo      Auth and
                           Storage    Ownership
                                      Middleware
                              |
                              v
                       Python Flask API
                              |
                              v
                         InsightFace
                              |
                    Face Detection and
                    Embedding Extraction
                              |
                              v
                     Similarity Matching
                              |
                              v
                     Matching Photographs
```

The Python service handles face analysis, while the Node.js backend manages application APIs, event data, authentication, and coordination between services.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Axios, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| File Uploads | Multer |
| AI Service | Python, Flask, InsightFace |
| Image Processing | OpenCV, NumPy |
| Model Runtime | ONNX Runtime |
| Sharing | QR-code generation |
| Version Control | Git, GitHub |

## Project Structure

```text
ai-photo-finder/
├── client/
│   └── src/
│       ├── pages/
│       │   ├── Home.jsx
│       │   ├── CreateEvent.jsx
│       │   ├── CreatorLogin.jsx
│       │   ├── Login.jsx
│       │   ├── Register.jsx
│       │   ├── Event.jsx
│       │   └── FindMe.jsx
│       ├── App.jsx
│       └── ...
├── server/
│   ├── controllers/
│   │   ├── authController.js
│   │   └── eventController.js
│   ├── middleware/
│   │   ├── requireAuth.js
│   │   └── requireEventOwner.js
│   ├── models/
│   │   ├── User.js
│   │   └── Event.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── eventRoutes.js
│   ├── package.json
│   └── server.js
├── ai-service/
│   ├── app.py
│   ├── process_photos.py
│   └── requirements.txt
└── README.md
```

## Local Setup

### Prerequisites

- Node.js and npm
- Python 3.11 or a compatible version for the AI dependencies
- MongoDB Atlas account or a local MongoDB instance
- Git
- A Python environment capable of running InsightFace and ONNX Runtime

### 1. Clone the repository

```bash
git clone https://github.com/Anwesha4/ai-photo-finder.git
cd ai-photo-finder
```

### 2. Set up the backend

```bash
cd server
npm install
```

Create a `server/.env` file with the environment variables required by the backend. For example:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
```

These are example names. Verify the actual variable names against the backend source code and use a strong, unique JWT secret.

Start the backend using the appropriate script in `server/package.json`, for example:

```bash
npm start
```

If your project uses a development script instead, use the configured development command.

### 3. Set up the AI service

From the project root, open a separate terminal:

```bash
cd ai-service
python -m venv venv
```

On Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the dependencies:

```bash
pip install -r requirements.txt
```

Start the Flask application using its configured entry point. In the local development setup, the AI service uses port `8000`; confirm this against the Flask configuration.

### 4. Set up the frontend

Open another terminal from the project root:

```bash
cd client
npm install
```

Configure any required frontend environment variables in `client/.env.local`. For example, if the frontend uses a configurable backend URL, set the variable using the exact name expected by the code.

Start the development server:

```bash
npm run dev
```

Vite typically serves the application at `http://localhost:5173`.

### 5. Run the application

Run the frontend, backend, and AI service in separate terminals.

| Service | Development port |
|---|---:|
| React + Vite | 5173 |
| Node.js + Express | 5000 |
| Flask AI service | 8000 |

These are the expected local development ports; confirm the configured values in the source code. Ensure MongoDB is reachable and the backend can communicate with the AI service before testing photo matching.

**Note:** The application currently requires local configuration of its services. A working public deployment is not provided here.

## Authentication and Authorisation

The application includes organiser registration and login, JWT-based request authentication, and event ownership verification.

The authentication flow is designed to distinguish an authenticated organiser from an attendee browsing an event gallery.

- **Registration and login:** Organisers can create accounts and authenticate.
- **JWT verification:** Protected backend operations can verify the organiser's token through authentication middleware.
- **Ownership checks:** Event-management operations can verify whether the authenticated organiser owns the relevant event.
- **Event access:** Event passwords provide an additional access-control mechanism for event galleries.
- **Destructive operations:** Photo and event deletion should be restricted to authorised organisers and validated against the applicable credentials.

Authentication and authorisation are different: a valid token establishes the authenticated user, while ownership checks determine whether that user may manage a particular event.

## AI Face-Matching Approach

Each detected face is represented by a 512-dimensional embedding generated by InsightFace.

To compare a participant's selfie with a stored face embedding, the application uses similarity-based matching. Cosine similarity is one common way to compare face embeddings:

\[
\operatorname{sim}(A,B)=
\frac{A\cdot B}{\|A\|\|B\|}
\]

Here, \(A\) and \(B\) represent two face embeddings. A configured threshold determines whether a comparison qualifies as a match.

A photograph containing multiple detected faces can qualify if at least one face matches the uploaded selfie, depending on the application's matching logic.

Face recognition is probabilistic, so similarity thresholds require testing to balance false matches against missed photographs.

## Scalability Considerations

Processing large event galleries creates several potential bottlenecks:

- **Image uploads:** Large or simultaneous uploads can consume network bandwidth, memory, and server resources.
- **AI processing:** Face detection and embedding extraction are computationally expensive and can increase response times.
- **Matching latency:** Comparing a selfie against every stored face embedding becomes inefficient as the gallery grows.
- **Storage and delivery:** Large image collections require efficient storage, retrieval, and download strategies.

Potential improvements include:

- Direct-to-object-storage uploads using presigned URLs.
- Background job queues and retryable AI-processing workers.
- Horizontal scaling of the Python AI service.
- Approximate nearest-neighbour search for faster embedding retrieval.
- Pagination, lazy loading, and CDN-based image delivery.
- Monitoring, rate limiting, and appropriate request-size limits.

These are proposed scalability improvements, not claims that the current application already implements them.

## Security and Privacy

Facial photographs and face embeddings are sensitive personal data. A production deployment should:

- Keep database credentials, JWT secrets, and other credentials out of source control.
- Store organiser passwords and event passwords as secure hashes.
- Use HTTPS and appropriate token-storage practices.
- Verify event ownership on every protected management operation.
- Validate file types, file sizes, and uploaded content.
- Restrict access to photographs and face embeddings.
- Define retention and deletion policies for photographs and derived facial data.
- Avoid logging authentication secrets or unnecessary personal information.

## Problem Statement

Large events can generate hundreds or thousands of photographs. Finding a specific person's photographs in a shared gallery can require manually browsing the entire collection.

AI Photo Finder streamlines that experience through a simple workflow:

**Create an event → Share its QR code → Upload photographs → Upload a selfie → Discover matching photos.**

## Future Improvements

- Background processing with queue-based job management.
- Scalable object storage and CDN delivery.
- Approximate nearest-neighbour indexing for face embeddings.
- Better monitoring and failure recovery for AI processing.
- Automated gallery expiration and data-retention controls.
- Improved upload validation and rate limiting.
- Production deployment with HTTPS and a custom domain.
- Performance testing against large galleries and concurrent users.

## License

No open-source license has been specified. Unless a license is added, the repository remains subject to the default applicable copyright protections.
