# NetGuard AI — IoT Based Network Intrusion Detection and Monitoring System

NetGuard AI is a full-stack **MERN (MongoDB Atlas, Express.js, React.js, Node.js)** cybersecurity web application built purely in **JavaScript** for monitoring IoT devices, inspecting network traffic in real time via **Socket.IO**, and detecting cyber intrusions directly inside Node.js.

---

## 1. Key Capabilities

- **Authentication & Role Protection**: JWT authentication, `bcryptjs` password hashing, protected React routes, and user-customizable security thresholds.
- **IoT Device Management (Full CRUD)**: Register, search, filter, update, and delete IoT devices with IP address, MAC address, device type, firmware, bandwidth cap, risk score, and live status (`online`, `offline`, `compromised`).
- **Real-Time Network Monitoring (Socket.IO)**: Tracks incoming/outgoing bytes, packets per second, Mbps bandwidth, protocol distribution, and anomaly flags without refreshing the browser.
- **Pure JavaScript / Node.js Intrusion Detection Engine**:
  1. **Port Scanning (`RULE_PORT_SCAN_SLIDING_WINDOW`)**: Detects rapid probing across distinct destination ports inside a 60-second sliding window.
  2. **Repeated Failed Logins (`RULE_REPEATED_FAILED_LOGINS`)**: Aggregates failed login attempts per source IP inside a 120-second window.
  3. **Potential DoS Activity (`RULE_PACKET_FLOOD_DOS`)**: Flags packet-per-second floods exceeding the configured threshold.
  4. **High Traffic Anomaly (`RULE_HIGH_BANDWIDTH_SPIKE`)**: Flags bandwidth spikes exceeding the global or per-device Mbps cap.
  5. **Suspicious Connections (`RULE_SUSPICIOUS_PORT_OR_PROTOCOL`)**: Flags unencrypted Telnet, exposed ADB, SMB, IRC C2, and port `4444`/`31337` activity.
- **Clear Provenance (Sensor vs. Simulation)**:
  - `Authorized Sensor` (`sourceMode: 'sensor'`): Events ingested from an authorized collector/gateway authenticated with `x-sensor-api-key`.
  - `Simulated Demo` (`sourceMode: 'simulation'`): On-demand demonstration probes run through the exact same Node.js detection pipeline, explicitly badged so demo alerts are never mistaken for live sensor captures.
- **Analytics & Reports**: Interactive **Recharts** visualizations (daily/weekly traffic, attack categories, severity pie chart, most targeted devices) plus **PDF** and **CSV** report downloads.

---

## 2. Project Structure

```text
netguard-ai/
├── backend/
│   ├── config/          # Environment loader and MongoDB Atlas connector
│   ├── models/          # Mongoose schemas: User, Device, Alert, NetworkTraffic, DetectionLog
│   ├── middleware/      # JWT auth, Sensor API key auth, validation, error handler
│   ├── services/        # Pure Node.js intrusion detection, simulation, traffic analytics
│   ├── socket/          # Socket.IO server setup & authentication
│   ├── controllers/     # REST API request handlers
│   ├── routes/          # Express route definitions
│   ├── tests/           # Automated Node.js test suite
│   ├── app.js           # Express app configuration
│   └── server.js        # HTTP + Socket.IO entrypoint
├── frontend/
│   └── src/
│       ├── context/     # AuthContext & SocketContext
│       ├── services/    # Axios instance with JWT interceptor
│       ├── components/  # Sidebar, Navbar, ProtectedRoute, StatCard, Badges, Modals
│       ├── pages/       # All 10 pages (Login, Register, Dashboard, Monitoring, Devices, Alerts, Detection, Analytics, Settings, Help)
│       └── utils/       # Formatters & PDF/CSV export utilities
└── docs/
    └── NetGuard_AI_Postman_Collection.json
```

---

## 3. Setup & Execution Guide (Step-by-Step)

### Step 1: Configure MongoDB Atlas
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, whitelist your IP address (or `0.0.0.0/0` during local testing).
4. Click **Connect → Drivers** and copy your SRV connection string.
5. Open `backend/.env` and replace `MONGO_URI`, `JWT_SECRET`, and `SENSOR_API_KEY`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=https://io-t-based-network-intrusion-detect.vercel.app
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/netguard_ai?retryWrites=true&w=majority&appName=NetGuardAI
JWT_SECRET=your_long_random_jwt_secret
JWT_EXPIRES_IN=7d
SENSOR_API_KEY=your_sensor_api_key
```

### Step 2: Install Dependencies & Run Backend
```powershell
cd backend
npm install
npm run dev
```
The Express + Socket.IO server starts on `https://iot-based-network-intrusion-detection.onrender.com`.

### Step 3: Install Dependencies & Run Frontend
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `https://io-t-based-network-intrusion-detect.vercel.app` in your browser, register an analyst account, and log in to the **Network Security Dashboard**.

---

## 4. Testing APIs with Postman

Import `docs/NetGuard_AI_Postman_Collection.json` into Postman:
1. Run **1. Health Check** (`GET /api/health`) to confirm the server is up.
2. Run **2. Register User** (`POST /api/auth/register`) and **3. Login User** (`POST /api/auth/login`) — the test script automatically saves `jwtToken`.
3. Run **4. Add IoT Device** (`POST /api/devices`) and **5. List IoT Devices** (`GET /api/devices`).
4. Run **6. Ingest Sensor Telemetry** (`POST /api/traffic/ingest` with `x-sensor-api-key`) to verify real-time sensor alert generation (`sourceMode: "sensor"`).
5. Run **7. Run Simulated Port Scan Demo** (`POST /api/detection/simulate`) to verify simulated attack detection (`sourceMode: "simulation"`).
6. Run **8. List Intrusion Alerts**, **9. Resolve Alert**, and **10. Get Dashboard Summary**.

---

## 5. Automated Backend Verification

Run the automated integration test suite (uses an isolated in-memory MongoDB instance so it does not touch your Atlas data):
```powershell
cd backend
npm test
```
