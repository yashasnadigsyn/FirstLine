# FirstLine — Build TODO

## Phase 1: Foundation ✅

### 1.1 Project Setup
- [x] Initialize monorepo structure: `backend/`, `tms/`, `eatiron/`, `shared/`, `firstline-chat-widget/`
- [x] Create `docker-compose.yml` with PostgreSQL + pgvector service
- [x] Create `backend/` FastAPI project skeleton (`app/main.py`, `config.py`, `database.py`)
- [x] Add `backend/requirements.txt` with all Python dependencies (fastapi, uvicorn, sqlalchemy, alembic, dspy, python-socketio, openai, pgvector, etc.)
- [x] Create `backend/.env.example` with all required environment variables
- [x] Initialize `tms/` with `create-tauri-app` (React + TypeScript template)
- [x] Initialize `eatiron/` with Vite + React + TypeScript
- [x] Initialize `shared/` as a TypeScript package (types, API client)
- [x] Initialize `firstline-chat-widget/` as a Vite library project
- [x] Setup workspace configuration for shared types across `tms/`, `eatiron/`, `firstline-chat-widget/`

### 1.2 PostgreSQL Schema
- [x] Write SQLAlchemy models: `customers`, `products`, `orders`, `order_items`
- [x] Write SQLAlchemy models: `chat_sessions`, `messages`, `tickets`
- [x] Write SQLAlchemy model: `knowledge_base` (with pgvector `embedding` column)
- [x] Create Alembic migration for all tables + indexes
- [x] Verify pgvector extension is enabled in migration

### 1.3 FastAPI Base
- [x] Setup FastAPI app with CORS middleware
- [x] Setup async SQLAlchemy session with PostgreSQL
- [x] Configure settings from `.env` using pydantic-settings
- [x] Create base Pydantic schemas (request/response models for each entity)
- [x] Wire up Socket.IO server with FastAPI (python-socketio + uvicorn)

### 1.4 Basic REST APIs
- [x] `POST /api/customers` — Create/register customer
- [x] `GET /api/customers/:id` — Get customer details
- [x] `GET /api/products` — List all products
- [x] `GET /api/products/:id` — Get product details
- [x] `POST /api/orders` — Create order (from EatIron checkout)
- [x] `GET /api/customers/:id/orders` — Get customer's orders
- [x] Test all endpoints with sample data

### 1.5 Seed Data
- [x] Create `seed/products.json` with 6 EatIron products
- [x] Create `seed/policies.json` with store policies (returns, refunds, missing items, damaged goods, delivery zones)
- [x] Create `seed/faq.json` with common FAQs
- [x] Write seed script to populate `products` and `knowledge_base` tables
- [x] Generate embeddings for knowledge base entries using OpenAI `text-embedding-3-small`

---

## Phase 2: EatIron Frontend ✅

### 2.1 React + Vite Setup
- [x] Install Tailwind CSS, React Router, shared types package
- [x] Create layout component (Navbar, Footer)
- [x] Create routing structure (`/`, `/products`, `/products/:id`, `/cart`, `/login`, `/checkout`, `/order-confirmed/:orderId`)

### 2.2 Landing + Product Pages
- [x] Landing page: hero section with EatIron branding, CTA button, featured products
- [x] Product catalog page: grid of all products with category filters
- [x] Product detail page: full info (nutrition, ingredients, allergens, iron content, shelf life, vegan/gluten-free badges)

### 2.3 Cart + Checkout
- [x] Cart state management (React context or zustand)
- [x] Add to cart / remove from cart functionality
- [x] Cart page with item list, quantities, total
- [x] Checkout page: name, phone, address form
- [x] On submit: POST to `/api/orders`, get order number, redirect to confirmation

### 2.4 Auth (Fake)
- [x] Login page: email/phone form → POST `/api/customers` (find or create)
- [x] Store `customer_id` in localStorage
- [x] Redirect back to previous page after login

### 2.5 Order Confirmation
- [x] Order confirmation page: fetch order from `/api/customers/:id/orders/:orderId`
- [x] Display order number, items, total, address

---

## Phase 3: Chat Infrastructure ✅

### 3.1 Socket.IO Server
- [x] Setup python-socketio server integrated with FastAPI (ASGI)
- [x] Define all Socket.IO event constants (shared between frontend and backend)
- [x] Implement `chat:message` event handler (receive customer message, store in DB)
- [x] Implement connection/disconnection handlers with session tracking

### 3.2 Chat Session Model
- [x] `POST /api/chat/sessions` — Create new chat session
- [x] `GET /api/chat/sessions` — List all sessions (for TMS)
- [x] `GET /api/chat/sessions/:id` — Get session + messages
- [x] Auto-create session when customer starts new conversation
- [x] Mark session closed on disconnect (with timeout grace period)

### 3.3 Chat Widget (`firstline-chat-widget`)
- [x] Create floating chat bubble component (collapsible)
- [x] Create chat window: message list, typing indicator, input box
- [x] Socket.IO client connection hook (`useSocket`)
- [x] Send `chat:message` events, receive `chat:response` events
- [x] Display agent name ("FirstLine" or "Catalog Agent", etc.) in messages
- [x] Handle `chat:request_photo` event (show upload option)
- [x] Build widget as exportable React component library

### 3.4 Integrate Chat Widget into EatIron
- [x] Import `firstline-chat-widget` into EatIron app
- [x] Pass `customer_id` from localStorage to widget (or anonymous)
- [x] Create session on widget open

### 3.5 Message Streaming
- [x] Stream AI responses token-by-token via Socket.IO from backend
- [x] Display streaming responses in chat widget (typing effect)
- [x] Store complete message in DB after streaming finishes

### 3.6 Photo Upload
- [x] `POST /api/upload` — Upload image/video endpoint (save to local filesystem)
- [x] Integrate file upload in chat widget (triggered by `chat:request_photo` or user button)
- [x] Store attachment URL in `messages.attachments` JSONB field
- [x] Add `content_type` column support (`text`, `image`, `video`)

---

## Phase 4: DSPy Agent System

### 4.1 Define All DSPy Signatures
- [x] `IntentClassification` — Router agent signature
- [x] `CatalogAnswer` — Catalog agent signature
- [x] `DatabaseQuery` — DB agent signature
- [x] `PolicyAnswer` — Policy agent signature
- [x] `ResolveIssue` — Resolution agent signature
- [x] `CreateTicket` — Ticketing agent signature
- [x] Configure DSPy with OpenAI LM (`meta-llama/llama-3.1-8b-instruct` for routing/catalog, `meta-llama/llama-3.2-11b-vision-instruct` for resolution)
- [x] Test each signature independently with sample inputs

### 4.2 Router Agent
- [x] Implement `dspy.ChainOfThought(IntentClassification)` module
- [x] Test with variety of inputs: sales questions, complaints, greetings, general queries
- [x] Verify intent classification accuracy on 10+ test cases
- [ ] Wire into Socket.IO `chat:message` handler (deferred to Phase 4.8)

### 4.3 Catalog Agent + RAG
- [x] Implement pgvector retriever: embed question → cosine similarity search in `knowledge_base`
- [x] Implement `dspy.ChainOfThought(CatalogAnswer)` module
- [ ] Test with product questions: "Is IronBoost gluten free?", "What's the iron content of FerroGranola?"
- [ ] Verify RAG retrieves relevant documents before answering

### 4.4 DB Agent
- [x] Implement read-only SQL execution layer (validate queries are SELECT only, no mutation)
- [x] Implement `dspy.ReAct` module with tools: `lookup_customer`, `lookup_order`, `search_products`
- [x] Tool: `lookup_customer(phone)` → query customers table
- [x] Tool: `lookup_order(customer_id)` → query orders + order_items tables
- [x] Tool: `search_products(query)` → query products table with filters
- [ ] Test DB Agent with queries like "Did customer +91-9876543210 order protein bars?"

### 4.5 Policy Agent + RAG
- [x] Implement pgvector retriever for policy documents (category = 'policy')
- [x] Implement `dspy.ChainOfThought(PolicyAnswer)` module
- [ ] Test with policy questions: "What's the refund policy?", "Do you deliver to my area?"
- [ ] Verify policy references are cited in responses

### 4.6 Resolution Agent
- [x] Implement `dspy.ChainOfThought(ResolveIssue)` module
- [x] Wire Resolution Agent to call DB Agent and Policy Agent
- [x] Test end-to-end: complaint → DB lookup → policy lookup → resolution response
- [x] Test `needs_ticket` and `needs_photo` flags in various scenarios

### 4.7 Ticketing Agent
- [x] Implement `dspy.ChainOfThought(CreateTicket)` module
- [x] Wire Ticketing Agent to create `tickets` row in DB when called by Resolution Agent
- [x] Emit `ticket:new` Socket.IO event to TMS when ticket is created
- [x] Test: verify ticket is created with correct priority, category, and summary

### 4.8 Orchestrator Module
- [x] Implement `FirstLineOrchestrator` class combining all agents
- [x] Wire routing logic: intent → appropriate agent(s)
- [x] Handle greeting and general intents
- [x] Integrate orchestrator into Socket.IO `chat:message` handler
- [x] End-to-end test: message in → routing → agent pipeline → response out

### 4.9 Vision Integration
- [x] When customer sends photo, pass image URL + message to llama 11b vision
- [x] Implement vision analysis in Resolution Agent for complaint photos
- [x] Test: upload broken product photo → AI identifies damage → asks follow-up
- [x] Store vision analysis results in `messages.ai_metadata`

### 4.10 Testing & Refinement
- [x] Test all intent paths: sales_catalog, support_complaint, support_inquiry, greeting, general
- [x] Test escalation flows: simple FAQ (no ticket), complaint (ticket raised)
- [x] Test edge cases: ambiguous intent, out-of-scope questions, multi-turn conversations
- [x] Test photo upload + vision analysis flow end-to-end
- [x] Refine signatures and prompts based on test results

---

## Phase 5: TMS Desktop App

### 5.1 Tauri Project Setup
- [x] Initialize Tauri v2 project with React + TypeScript template
- [x] Install Shadcn/ui + Tailwind CSS
- [x] Install `socket.io-client` and `@tauri-apps/plugin-notification`
- [x] Setup API client pointing to FastAPI backend
- [x] Setup Socket.IO client hook (`useSocket`)
- [x] Configure Tauri permissions for notifications and HTTP requests

### 5.2 Dashboard Screen
- [x] Layout: sidebar navigation + main content area
- [x] Stats cards: open tickets count, avg resolution time, tickets by priority breakdown
- [x] Recent activity feed: latest tickets and messages
- [x] `GET /api/analytics/dashboard` endpoint
- [x] Auto-refresh stats every 30 seconds

### 5.3 Live Chats Screen
- [x] List of all active chat sessions with: customer name, current agent, last message preview, timestamp
- [x] Filter/sort by agent type (router, catalog, resolution), by time
- [x] Click session to view full conversation in slide-out panel
- [x] Real-time update via Socket.IO: `chat:new_message`, `chat:session_update`
- [x] AI metadata viewer: click AI message to see `agent`, `intent`, `confidence`, `reasoning`

### 5.4 Tickets Screen
- [x] Ticket list with columns: ID, subject, priority badge, status, category, customer, created date
- [x] Highlight UI: Ensure urgent/high priority tickets appear in bold RED so they stand out clearly during the project demo
- [x] Filter by priority (urgent, high, normal, low), status (open, in_progress, resolved, closed), category
- [x] Sort by priority (urgent first), by date, by status
- [x] Click ticket to open detail view
- [x] Real-time new ticket notification via Socket.IO: `ticket:new`

### 5.5 Ticket Detail Screen
- [x] Header: ticket subject, priority badge, status, customer name, order number
- [x] Left panel: full conversation thread (customer ↔ AI ↔ owner messages)
- [x] Right panel: customer info card, order details, AI summary, suggested resolution
- [x] Quick actions: "Approve refund", "Send replacement", "Close ticket", "Escalate"
- [x] Owner reply box: type response, send as `owner` sender_type

### 5.6 Owner Chat
- [x] "Take Over" button on ticket detail → sends `chat:owner_takeover` via Socket.IO
- [x] Owner chat view: real-time messaging with customer (same session)
- [x] Messages sent with `sender_type = 'owner'`
- [x] Option to hand back to AI ("Return to AI")
- [x] Mark ticket as resolved when done

### 5.7 Knowledge Base CRUD
- [x] List knowledge base entries with filters (product, policy, faq)
- [x] Add new KB entry: title, content, category, metadata
- [x] Edit existing KB entry
- [x] Delete KB entry
- [x] "Re-index embeddings" button: regenerate pgvector embeddings for modified entries
- [x] Product management: add/edit/delete EatIron products

### 5.8 Native Notifications
- [x] Configure `tauri-plugin-notification` in Tauri
- [x] Emit native desktop notification on `ticket:new` with priority = "urgent" or "high"
- [x] Click notification → open TMS and navigate to ticket detail
- [x] Notification sound for urgent tickets

---

## Phase 6: Integration & Polish

### 6.1 End-to-End Testing
- [x] Test full sales flow: browse EatIron → ask product question → get AI response → no ticket
- [x] Test full support flow: order product → complain in chat → AI resolution → ticket raised → owner resolves
- [x] Test photo upload flow: complain → AI asks for photo → customer uploads → AI vision analysis → ticket
- [x] Test owner takeover: owner clicks take over → chats with customer → resolves ticket
- [x] Test edge cases: multiple sessions, disconnected reconnection, long conversations

### 6.2 DSPy Optimization
- [ ] Collect 20-30 example conversations as training data (diverse intents)
- [ ] Define evaluation metrics: intent accuracy, answer quality, escalation correctness
- [ ] Run `BootstrapFewShot` optimizer on Router Agent
- [ ] Run `BootstrapFewShot` optimizer on Catalog Agent
- [ ] Run `BootstrapFewShot` optimizer on Resolution Agent
- [ ] Run `MIPROv2` end-to-end optimization on full orchestrator
- [ ] Compare before/after metrics

### 6.3 Analytics Implementation
- [ ] `GET /api/analytics/dashboard` — stats cards data
- [ ] `GET /api/analytics/tickets` — ticket analytics (volume over time, resolution rate, avg response time, top categories)
- [ ] TMS Analytics screen: line charts, bar charts, pie charts
- [ ] Filter analytics by date range

### 6.4 UI Polish
- [ ] EatIron: responsive design, product image placeholders, loading skeletons
- [ ] Chat widget: smooth animations (open/close), message bubble styling, typing indicator
- [ ] TMS: sidebar active states, transition animations, empty states
- [ ] Error handling: API error toasts, retry buttons, offline indicators
- [ ] Loading states: skeleton screens, spinners for data fetching

### 6.5 Demo Seed Data
- [ ] Build the fake database for the judges: Pre-populate fake people, orders, conversations, and tickets
- [ ] Pre-populate 5-10 customers with order history
- [ ] Pre-populate 3-5 active chat sessions with varied intents
- [ ] Pre-populate 5-10 tickets at various statuses and priorities
- [ ] Pre-populate knowledge base with product info, policies, FAQs
- [ ] Create a "demo reset" script to restore seed data

---

## Phase 7: Documentation & Demo

### 7.1 Architecture Documentation
- [ ] Update `project_plan.md` with any architectural changes made during development
- [ ] Document project simplifications (e.g., AI direct DB access, fake EatIron company) for the final college report
- [ ] Write API reference documentation (all endpoints, Socket.IO events)
- [ ] Write DSPy agent pipeline diagram (updated from initial design)
- [ ] Document environment setup and local dev instructions in `README.md`

### 7.2 DSPy Optimization Report
- [ ] Document baseline metrics (pre-optimization)
- [ ] Document optimized metrics (post-optimization)
- [ ] Include example conversations showing improvement
- [ ] Write methodology section: training data, metrics, optimizer config

### 7.3 Demo Video
- [ ] Record EatIron customer browsing and chatting with AI (showcasing the customer flow for the judges)
- [ ] Record support complaint flow: order → chat → photo → ticket → owner resolution
- [ ] Record TMS dashboard: ticket management, live chat view, analytics
- [ ] Edit and add annotations

### 7.4 Presentation
- [ ] Create slide deck: problem statement, solution architecture, demo, DSPy details, results
- [ ] Include system architecture diagram
- [ ] Include before/after DSPy optimization results
- [ ] Include future work slide