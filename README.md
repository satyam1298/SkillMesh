# InfraPulse

**InfraPulse** is a full-stack **cloud-to-code service topology, release-risk, incident response, and FinOps control plane** built with the **MERN stack** (MongoDB, Express 5, React 19, Node.js).

Modern platform and DevOps teams spread operational context across separate tools — architecture diagrams, CI/CD release logs, incident trackers, runbooks, and cloud billing consoles. InfraPulse brings them together inside one connected data model so engineers can trace dependencies across **AWS, GCP, and Azure**, simulate outage blast radii, score deployment risk before incidents escalate, correlate active outages to recent upstream changes, generate Markdown postmortems, and identify cloud cost waste.

---

## Key Features

### 1. Multi-Cloud Service Topology & Blast-Radius Simulator
- **Interactive DAG canvas** built with SVG cubic Bézier edges and draggable service cards across **AWS**, **GCP**, and **Azure** (`http`, `grpc`, `database`, `cache`, `queue` protocols).
- **Cycle Detection (DFS):** Rejects direct, self-loop, and transitive circular dependencies on the server (`400 Bad Request`).
- **Blast-Radius Simulation (Reverse BFS):** Because `A → B` means *A depends on B*, simulating an outage on `B` traverses reverse edges to highlight every directly and transitively affected caller, count critical tiers impacted, and calculate total monthly stack cost at risk.
- **Topological Auto-Layout:** Organizes edge/API gateways on the left and backing datastores/queues on the right.
- **Safe Chaos Game-Day Drills:** Injects synthetic outages directly in MongoDB (no outbound SSRF requests) to rehearse incident triage.

### 2. Deployment Tracking, Risk Scoring & One-Click Rollback
- Scores every deployment **0–100** dynamically on the server from:
  - Environment (`prod` vs `staging` vs `dev`)
  - Service tier (`critical`, `high`, `standard`)
  - Downstream blast radius
  - Change size (`small`, `medium`, `large`)
  - Missing rollback plan
  - Active open incidents on the service
  - Recent failed or rolled-back deployments (last 7 days)
- Stores the full breakdown (`riskReasons`) so engineers see *why* a release is risky.
- One-click **Rollback** marks the deployment `rolled_back` and appends a rollback event to any correlated active incident timeline.

### 3. Incident War Room, Change Correlation & Postmortems
- Complete incident lifecycle: `open → investigating → identified → mitigating → resolved`.
- **Automatic Upstream Deployment Correlation:** Declaring an incident traverses upstream dependencies and inspects `prod` deployments from the previous **48 hours** to flag the most recent suspect release.
- **MTTR Tracking & Recovery:** Resolving an incident automatically calculates **MTTR** (`resolvedAt - startedAt` in minutes) and restores the service to `healthy` when no other incidents remain open.
- **Markdown Postmortem Generator:** Produces a structured report containing severity, commander, MTTR, impacted blast radius, correlated deployment, timeline, and action items with one-click copy.

### 4. Multi-Cloud FinOps & Waste Analyzer
- Tracks monthly and annualized spend across AWS, GCP, and Azure with a 6-month trend chart and provider breakdown donut.
- Automated finding rules flag:
  - **Over-provisioned workloads** (`cpu < 22% && mem < 35%`, monthly cost ≥ `$100`)
  - **Orphaned resources** (zero incoming or outgoing dependencies, monthly cost > `$0`)
  - **High-saturation risks** (`cpu >= 85% || mem >= 88%`)
  - **Governance gaps** (paid services missing an `ownerTeam`)
- Estimates monthly savings per finding and across the fleet.

### 5. Operational Runbooks & Production Readiness
- Attach step-by-step recovery playbooks with trigger conditions, SLA targets, escalation owners, and copyable CLI commands (`kubectl`, `psql`, `redis-cli`).
- Computes a **0–100% Production Readiness Score** per service from owner assignment, linked repository URL, runbook coverage, SLO target, active incidents, and utilization headroom.

### 6. Security, RBAC & Control-Plane UX
- JWT + `bcryptjs` authentication (`passwordHash` excluded from queries by default via `select: false`).
- Role-based access control (`viewer < sre < admin`):
  - `viewer`: read-only access
  - `sre`: manage services, dependencies, deployments, rollbacks, incidents, runbooks, and chaos drills
  - `admin`: full access including permanent service decommissioning (`DELETE /api/topology/services/:id` returns `403` for `sre`/`viewer`)
- Chronological **Audit Log** recording mutations across the control plane.
- Global **`Ctrl+K` / `Cmd+K` Quick Jump** palette and **Dark/Light theme** toggle (persisted in `localStorage`).

---

## Tech Stack

| Layer | Technologies |
| ----- | ------------ |
| **Frontend** | React 19, Vite 6, `lucide-react`, plain CSS with design tokens & custom SVG charts |
| **Backend** | Node.js, Express 5, Mongoose 8, `cors`, `dotenv`, `morgan` |
| **Database** | MongoDB (local / Atlas, or `mongodb-memory-server` for zero-setup demo & tests) |
| **Auth & Security** | `bcryptjs`, `jsonwebtoken`, role-based middleware, ObjectId & URL validation |
| **Testing** | Node.js built-in test runner (`node:test`), `supertest`, `mongodb-memory-server` |

---

## Architecture

```mermaid
flowchart LR
  Browser["React 19 + Vite Client\n(client/ :5173)"] -->|"/api/* (Vite Proxy)"| API["Express 5 REST API\n(server/ :5000)"]
  API --> Auth["JWT Auth & RBAC Middleware\n(auth.js, rbac.js)"]
  Auth --> Engines["Core Engines\ntopology.js · risk.js\nfinops.js · postmortem.js"]
  Engines --> DB[("MongoDB\n8 Mongoose Collections")]
```

### Data Models (`server/models/`)

| Collection | Purpose |
| ---------- | ------- |
| `User` | Account credentials (`passwordHash` hidden by default), team, role (`admin` / `sre` / `viewer`) |
| `Service` | Cloud service metadata, provider/region/runtime, health, utilization, SLO, cost, canvas `x/y` |
| `DependencyEdge` | Directed edge (`fromService` depends on `toService`), protocol, criticality flag |
| `Deployment` | Release version, commit SHA, env, status, dynamic `riskScore` & `riskReasons` |
| `Incident` | Key (`INC-103`), severity, lifecycle status, `suspectedDeployment`, timeline, action items, MTTR |
| `Runbook` | Recovery playbook, trigger condition, SLA target, steps with CLI commands |
| `CostSnapshot` | Monthly AWS / GCP / Azure spend records for the 6-month trend |
| `AuditLog` | Chronological record of user actions across the control plane |

### Project Structure

```text
├── package.json                  # Root scripts for install, dev, build, seed, test
├── server/
│   ├── index.js                  # Standard entry point (MONGODB_URI)
│   ├── app.js                    # Express app factory (exported for tests)
│   ├── .env.example              # Environment template
│   ├── config/db.js              # Mongoose connection helper
│   ├── middleware/
│   │   ├── auth.js               # JWT Bearer verification
│   │   ├── rbac.js               # Role guard + audit logger
│   │   └── errorHandler.js       # Centralized error & 404 handler
│   ├── models/                   # 8 Mongoose schemas
│   ├── routes/
│   │   ├── auth.js               # Register, login, me
│   │   ├── overview.js           # Unified control-plane snapshot
│   │   ├── topology.js           # Services, edges, blast-radius, layout, chaos drill
│   │   ├── deployments.js        # Risk-scored releases & rollbacks
│   │   ├── incidents.js          # Lifecycle, correlation, timeline, postmortem MD
│   │   └── runbooks.js           # Operational playbooks
│   ├── utils/
│   │   ├── AppError.js           # Custom HTTP error class
│   │   ├── topology.js           # DFS cycle check, reverse BFS blast radius, layout, readiness
│   │   ├── risk.js               # 0–100 deployment risk scoring
│   │   ├── finops.js             # Multi-cloud waste & right-sizing analyzer
│   │   ├── postmortem.js         # Markdown postmortem formatter
│   │   └── validators.js         # ObjectId, email, URL & text validation
│   ├── scripts/
│   │   ├── seedData.js           # Seeded 11-service multi-cloud scenario
│   │   ├── seed.js               # Seeds MONGODB_URI
│   │   └── runMemory.js          # Starts API with temporary seeded in-memory MongoDB
│   └── tests/
│       ├── engines.test.js       # Unit tests for topology, risk & FinOps engines
│       └── api.test.js           # End-to-end API & RBAC integration tests
└── client/
    ├── vite.config.js            # Dev proxy (/api -> http://localhost:5000)
    └── src/
        ├── App.jsx               # Shell, sidebar, Ctrl+K quick jump, modals
        ├── index.css             # Dark/light design tokens & responsive layout
        ├── api/client.js         # Fetch wrapper with Bearer token handling
        ├── context/              # AuthContext, ThemeContext
        ├── utils/format.js       # Currency, relative time & risk badge helpers
        ├── components/
        │   ├── Modal.jsx         # Native <dialog> modal wrapper
        │   ├── TopologyCanvas.jsx
        │   ├── ServiceInspector.jsx
        │   └── views/            # OverviewView, IncidentsView, DeploymentsView,
        │                         # FinOpsView, RunbooksView
        └── pages/AuthPage.jsx
```

---

## API Reference

All routes except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <token>`.

| Method | Endpoint | Min Role | Description |
| ------ | -------- | -------- | ----------- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register a new SRE account |
| `POST` | `/api/auth/login` | Public | Sign in and obtain a JWT |
| `GET` | `/api/auth/me` | Viewer | Current authenticated user |
| `GET` | `/api/overview` | Viewer | Full snapshot (KPIs, services, edges, deploys, incidents, runbooks, FinOps, audit) |
| `POST` | `/api/topology/services` | SRE | Register a new cloud service |
| `PATCH` | `/api/topology/services/:id` | SRE | Update service fields or canvas position |
| `DELETE` | `/api/topology/services/:id` | Admin | Permanently decommission a service and linked edges/deploys/runbooks |
| `GET` | `/api/topology/services/:id/blast-radius` | Viewer | Compute reverse-BFS outage blast radius |
| `POST` | `/api/topology/edges` | SRE | Add dependency edge (blocks cycles with `400`) |
| `DELETE` | `/api/topology/edges/:id` | SRE | Remove dependency edge |
| `POST` | `/api/topology/auto-layout` | SRE | Compute and save topological layer positions |
| `POST` | `/api/topology/simulate-drill` | SRE | Run a safe in-DB chaos drill and open a drill incident |
| `POST` | `/api/deployments` | SRE | Log a deployment and compute its `0–100` risk score |
| `POST` | `/api/deployments/:id/rollback` | SRE | Roll back a deployment and note it on correlated incidents |
| `POST` | `/api/incidents` | SRE | Declare an incident with automatic 48h upstream deploy correlation |
| `PATCH` | `/api/incidents/:id` | SRE | Update status/root cause/action items; computes MTTR on resolve |
| `POST` | `/api/incidents/:id/timeline` | SRE | Append a timeline event |
| `GET` | `/api/incidents/:id/postmortem` | Viewer | Generate structured Markdown postmortem |
| `POST` | `/api/runbooks` | SRE | Create an operational runbook |
| `DELETE` | `/api/runbooks/:id` | SRE | Delete a runbook |

---

## Installation & Execution

### Prerequisites
- Node.js 20+ and npm
- Either **MongoDB Atlas / local MongoDB** (recommended for fast startup and persistence) **or** no database at all using the included in-memory mode.

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Run the Application

**Option A — MongoDB Atlas or local MongoDB (fast & persistent)**

Copy `server/.env.example` to `server/.env` and set your values:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/infrapulse
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

Then seed sample data and start both servers in separate terminals:

```bash
npm run seed          # loads demo accounts & 11-service multi-cloud scenario
npm run dev:server    # Terminal 1 — API on http://localhost:5000
npm run dev:client    # Terminal 2 — UI on http://localhost:5173 (or :5174 if 5173 is busy)
```

**Option B — Zero-setup in-memory MongoDB**

```bash
# Terminal 1 (first run downloads the MongoDB binary once if not cached)
npm run dev:server:memory

# Terminal 2
npm run dev:client
```

### 3. Demo Accounts

| Role | Email | Password | Permissions |
| ---- | ----- | -------- | ----------- |
| Admin | `satyam@example.com` | `Password123` | Full access (including decommissioning services) |
| SRE | `rohan@example.com` | `Password123` | Manage services, deploys, incidents & runbooks; cannot delete services |

The seeded scenario includes:
- **11 microservices** across AWS (`ap-south-1`, `us-east-1`), GCP (`asia-south1`), and Azure (`centralindia`).
- **13 dependency edges** (HTTP, gRPC, database, cache, queue).
- **Active incident `INC-103`** on `orders-api`, auto-correlated with high-risk prod release `v2.14.3`.
- **2 resolved incidents (`INC-101`, `INC-102`)** producing a real `30m` average MTTR.
- **3 operational runbooks** with copyable CLI commands.
- **6 months of cost trend snapshots** and **5 FinOps findings** (`$747/mo` estimated savings).

### 4. Production Build

```bash
npm run build
```

---

## Screenshots / Demonstration

### Main Control-Plane Views

#### Overview Dashboard
KPIs, active incident banner (`INC-103`), 6-month multi-cloud spend trend, provider cost breakdown donut, service health matrix, and audit trail.

![Overview Dashboard](screenshots/03-overview.png)

#### Service Topology & Blast-Radius Simulation
Interactive multi-cloud dependency graph showing `orders-postgres` outage simulation (`5 total services affected`, `$3,230/mo` stack at risk) alongside the live Service Inspector.

![Outage Blast-Radius Simulation](screenshots/08-outage-simulation.png)

#### Incident War Room & Generated Postmortem
Active incident `INC-103` correlated to suspect deployment `v2.14.3` with one-click Markdown postmortem export.

![Incident Investigation](screenshots/09-incident-investigation.png)
![Postmortem Report Modal](screenshots/11-postmortem.png)

#### Deployments & Dynamic Risk Scoring
Release log displaying calculated `0–100` risk scores, statuses, and one-click rollback controls.

![Deployments and Risk Scoring](screenshots/12-deployment-risk.png)

#### Multi-Cloud FinOps & Waste Analysis
Monthly/annualized spend, top spending services, and actionable right-sizing, orphan, saturation, and governance findings.

![FinOps Waste Analysis](screenshots/14-finops.png)

#### Operational Runbooks
Recovery playbooks linked to services with SLA targets, escalation owners, and copyable CLI commands.

![Operational Runbooks](screenshots/15-runbooks.png)

<details>
<summary><strong>More workflow screenshots (Auth, Quick Jump, Modals & Forms)</strong></summary>

#### Sign In & Engineer Registration
![Sign In](screenshots/01-sign-in.png)
![Register an Engineer](screenshots/02-register-an-engineer.png)

#### Quick Jump Palette (`Ctrl+K`)
![Quick Jump Command Palette](screenshots/04-quick-jump.png)

#### Topology Canvas & Service Management
![Service Topology Canvas](screenshots/05-topology.png)
![Register a Service Modal](screenshots/06-register-a-service.png)
![Service Inspector Panel](screenshots/07-service-inspector.png)

#### Incident, Deployment & Runbook Forms
![Declare an Incident Modal](screenshots/10-declare-an-incident.png)
![Log a Deployment Modal](screenshots/13-log-a-deployment.png)
![Create a Runbook Modal](screenshots/16-create-a-runbook.png)

</details>

---

## Testing

```bash
npm test
```

Automated test coverage (**5/5 tests across 2 suites**):

- **Unit tests (`server/tests/engines.test.js`):**
  - DFS cycle detection (self-loops, direct, and transitive cycles).
  - Reverse-BFS blast-radius counts, cost at risk, and upstream dependency extraction.
  - Deployment risk scoring comparison (`prod` high-risk vs `staging` low-risk).
  - FinOps detection of over-provisioned, orphaned, saturated, and unowned spend.
- **Integration tests (`server/tests/api.test.js`):**
  - Service registration, cyclic edge rejection (`400`), upstream deployment correlation when declaring an incident, MTTR calculation and service recovery on resolve, Markdown postmortem output, and RBAC enforcement (`403` when `sre` attempts admin-only service deletion).

---

## Known Limitations

- **Simulated telemetry:** CPU, memory, error rate, p95 latency, and chaos drills operate on MongoDB state rather than scraping a live Prometheus, CloudWatch, or Kubernetes cluster.
- **Manual cost inputs:** Cloud spend and 6-month trend snapshots are stored/seeded locally rather than synced from AWS Cost Explorer or GCP Billing APIs.
- **Single-workspace inventory:** Authenticated engineers share one workspace inventory; multi-tenant org isolation would be the next milestone for SaaS use.
- **No WebSocket streaming:** The UI refreshes automatically after each API mutation rather than pushing live updates over sockets.
- **Account recovery:** Email verification and forgot-password reset flows are outside the scope of this assessment.
- **FinOps savings overlap:** If a single service is both orphaned and over-provisioned (such as `legacy-report-worker`), both findings report independent savings estimates rather than deduplicating savings for the same resource.

---

## Code0 Usage Experience

> Complete these entries after running the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) on this repository so they accurately reflect your real session. Each activity includes a ready-to-paste prompt you can run in Code0.

1. **Verifying reverse-BFS blast radius & DFS cycle detection (`server/utils/topology.js`)**
   - *Suggested prompt:* `"Review server/utils/topology.js for edge cases in wouldCreateCycle, computeBlastRadius, and computeTopologyLayout (disconnected graphs, duplicate edges, self-loops)."`
   - *How Code0 helped:* [Replace with what Code0 actually returned.]
   - *What I independently verified:* [Explain how you checked `orders-postgres` blast radius and circular dependency rejection using `npm test` and the Topology UI.]
   - *Final outcome:* [Note what you kept, changed, or fixed.]

2. **Reviewing deployment risk scoring & 48h incident correlation (`server/utils/risk.js`, `server/routes/incidents.js`)**
   - *Suggested prompt:* `"Audit the risk scoring weights in server/utils/risk.js and the 48-hour upstream deployment correlation query in server/routes/incidents.js."`
   - *How Code0 helped:* [Replace with Code0's actual feedback.]
   - *What I independently verified:* [Describe testing `INC-103` correlation with `v2.14.3` and checking `npm test`.]
   - *Final outcome:* [State the resulting changes or confirmation.]

3. **Auditing FinOps waste rules & double-counted savings (`server/utils/finops.js`)**
   - *Suggested prompt:* `"In server/utils/finops.js, check how orphan and over_provisioned savings are summed so a single service cannot exceed 100% of its monthlyCostUsd."`
   - *How Code0 helped:* [Replace with Code0's actual suggestions.]
   - *What I independently verified:* [Note checking `legacy-report-worker` on the FinOps screen (`$264 + $130 > $310`).]
   - *Final outcome:* [Record whether you patched or documented it.]

4. **Checking RBAC middleware & service deletion guards (`server/middleware/rbac.js`, `server/routes/topology.js`)**
   - *Suggested prompt:* `"Audit server/middleware/rbac.js and all routes under server/routes/ for any missing role guards or ObjectId validation gaps."`
   - *How Code0 helped:* [Replace with Code0's actual review findings.]
   - *What I independently verified:* [Note testing Admin (`satyam@example.com`) vs SRE (`rohan@example.com`) access on `DELETE /api/topology/services/:id`.]
   - *Final outcome:* [Record what changed.]
