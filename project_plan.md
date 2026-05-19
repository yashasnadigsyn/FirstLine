# FirstLine — Project Plan & Architecture Document

> **Project Context**: This is a **Final Year College Project**. "EatIron" is a fake company created specifically for this project. The EatIron storefront exists solely as a demonstration environment to show the judges how the chat flows and appears in the TMS. Furthermore, certain architectural simplifications have been made—such as granting the AI direct read-only access to the database instance (which would not be exposed in a real-world production setup) and pre-filling the database with fake people, orders, and interactions.

## 1. Vision & Problem Statement

**FirstLine** is an AI-powered customer service chatbot for small businesses (<250 customers). It handles the **first line of conversation** with customers — answering repetitive questions and escalating complex issues to business owners.

### The Core Problem

Small businesses spend disproportionate time answering the same questions repeatedly:

- **Pre-sales (Catalog):** "Is this gluten-free?", "What's the shelf life?", "Do you deliver to my area?"
- **Post-sales (Support):** "My order arrived damaged", "I got 4 bars instead of 5", "I want a refund"

FirstLine automates the first line of both, only escalating genuine issues to the owner.

---

## 2. System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     EatIron (Fake Client)                    │
│  React (Vite) — Product pages, Cart, Fake checkout, Chat    │
│                     widget (customer-facing)                │
└──────────────────────────┬──────────────────────────────────┘
                           │ Socket.IO + REST
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                  FastAPI Backend Server                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ REST APIs    │  │ Socket.IO   │  │ DSPy H-MAS Engine   │ │
│  │ (Orders,    │  │ Server      │  │ (6 AI Agents)       │ │
│  │  Customers) │  │ (Real-time) │  │                      │ │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
│         │                │                     │            │
│  ┌──────▼───────────────▼─────────────────────▼──────────┐ │
│  │              PostgreSQL + pgvector                      │ │
│  │  (Customers, Orders, Tickets, Messages, Products,       │ │
│  │   Knowledge Base with vector embeddings)               │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────┬──────────────────────────────────┘
                           │ Socket.IO + REST
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              TMS (Tauri + React + TypeScript)                │
│  Dashboard — Analytics, Chat View, Priority Queue,          │
│  Owner Direct Chat, Ticket Management                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Tech Stack Summary

| Layer | Technology | Reason |
|---|---|---|
| **TMS Desktop App** | Tauri v2 + React + TypeScript | Lightweight, native feel, Rust backend for local ops |
| **TMS UI Components** | Shadcn/ui + Tailwind CSS | Modern, accessible dashboard components |
| **EatIron Frontend** | React (Vite) | Consistent with TMS, shared types/API client |
| **Chat Widget** | Separate npm package (`firstline-chat-widget`) | Reusable, clean separation, importable into EatIron |
| **Backend API** | Python + FastAPI | Async, WebSocket support, DSPy-native ecosystem |
| **Real-time** | Socket.IO (Python `python-socketio` + JS `socket.io-client`) | Auto-reconnect, rooms, broadcasting, fallback transport |
| **AI Framework** | DSPy | Declarative multi-agent system with optimizers |
| **LLM** | OpenAI GPT-4o-mini (routing/catalog/policy), GPT-4o (resolution/vision) | Cost-effective for simple tasks, powerful for complex reasoning |
| **Database** | PostgreSQL + pgvector | Relational integrity, JSONB for flexible metadata, vector search for RAG |
| **RAG** | pgvector (vector similarity search) | Semantic product/policy search using embeddings |
| **ORM** | SQLAlchemy (async) + Alembic | Migrations, async support for FastAPI |
| **Shared Types** | Shared TypeScript package (`shared/`) | Shared between TMS and EatIron, prevents duplication |
| **Object Storage** | Local filesystem (demo) | No cloud needed for local demo |
| **Deployment** | Local (docker-compose) | Self-contained demo setup |

---

## 4. Database Schema

### 4.1 Core Tables

```sql
-- Customers (synced from EatIron fake checkout)
CREATE TABLE customers (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) UNIQUE,
    phone       VARCHAR(50) UNIQUE,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Products (pre-seeded for EatIron)
CREATE TABLE products (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    description TEXT,
    price       DECIMAL(10,2) NOT NULL,
    category    VARCHAR(100),
    ingredients TEXT[],
    allergens   TEXT[],
    shelf_life  VARCHAR(100),
    nutrition   JSONB,           -- iron_content, calories, protein, etc.
    is_gluten_free  BOOLEAN,
    is_vegan         BOOLEAN,
    image_url   TEXT,
    available   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Orders (created from EatIron fake checkout)
CREATE TABLE orders (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(20) UNIQUE NOT NULL, -- e.g., "EI-2026-0088"
    customer_id UUID REFERENCES customers(id),
    status      VARCHAR(20) DEFAULT 'confirmed',
    total       DECIMAL(10,2) NOT NULL,
    address     TEXT,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE order_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    UUID REFERENCES orders(id),
    product_id  UUID REFERENCES products(id),
    quantity    INT NOT NULL,
    unit_price  DECIMAL(10,2) NOT NULL
);

-- Chat Sessions (each unique conversation)
CREATE TABLE chat_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id     UUID REFERENCES customers(id),
    channel         VARCHAR(20) DEFAULT 'web', -- 'web', 'tms_owner'
    status          VARCHAR(20) DEFAULT 'active', -- 'active', 'closed'
    current_agent   VARCHAR(50), -- 'router', 'catalog', 'resolution', etc.
    is_ai_handled   BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Messages (all chat messages, both customer and AI)
CREATE TABLE messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID REFERENCES chat_sessions(id),
    sender_type     VARCHAR(20) NOT NULL, -- 'customer', 'ai', 'owner', 'system'
    sender_name     VARCHAR(255),
    content         TEXT NOT NULL,
    content_type    VARCHAR(20) DEFAULT 'text', -- 'text', 'image', 'video'
    attachments     JSONB, -- [{url, type, filename}]
    ai_metadata     JSONB, -- {agent, intent, confidence, reasoning}
    is_internal     BOOLEAN DEFAULT FALSE, -- visible only to owner
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Tickets (raised by Ticketing Agent for complex issues)
CREATE TABLE tickets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID REFERENCES chat_sessions(id),
    customer_id     UUID REFERENCES customers(id),
    order_id        UUID REFERENCES orders(id),
    subject         VARCHAR(500) NOT NULL,
    description     TEXT,
    priority        VARCHAR(10) DEFAULT 'normal', -- 'urgent', 'high', 'normal', 'low'
    category        VARCHAR(100), -- 'refund', 'missing_item', 'damaged_product', 'other'
    status          VARCHAR(20) DEFAULT 'open', -- 'open', 'in_progress', 'waiting', 'resolved', 'closed'
    resolution      TEXT,
    ai_summary      TEXT, -- AI-generated summary of the issue
    suggested_resolution TEXT, -- AI's suggested resolution
    owner_notes     TEXT,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Knowledge Base (product docs, policies, FAQs for RAG)
CREATE TABLE knowledge_base (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category    VARCHAR(100) NOT NULL, -- 'product', 'policy', 'faq'
    title       VARCHAR(500) NOT NULL,
    content     TEXT NOT NULL,
    metadata    JSONB,
    embedding   VECTOR(1536), -- pgvector for semantic search
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_ticket_customer ON tickets(customer_id);
CREATE INDEX idx_ticket_status ON tickets(status);
CREATE INDEX idx_ticket_priority ON tickets(priority);
CREATE INDEX idx_message_session ON messages(session_id);
CREATE INDEX idx_message_created ON messages(session_id, created_at);
CREATE INDEX idx_session_customer ON chat_sessions(customer_id);
```

### 4.2 Why This Schema

- **`customers` + `orders` + `order_items`** — pre-filled with fake people/orders and seeded by EatIron fake checkout; the DB Agent reads these directly (a deliberate simplification for the college project demonstration).
- **`chat_sessions`** — tracks each conversation, which agent is active, and whether AI or owner is handling it
- **`messages`** — complete chat history with `ai_metadata` storing the DSPy trace (which agent, intent, confidence)
- **`tickets`** — only created when the Ticketing Agent escalates; the owner sees these in TMS
- **`knowledge_base`** — stores product info, policies, FAQs; uses pgvector for semantic similarity search

---

## 5. DSPy Hierarchical Multi-Agent System (H-MAS)

### 5.1 Architecture

```
                      ┌──────────────┐
                      │ Router Agent │  ← First receiver of every message
                      └──────┬───────┘
                             │ Classifies intent
              ┌──────────────┼──────────────────┐
              ▼              ▼                   ▼
     ┌────────────┐  ┌────────────┐    ┌───────────────┐
     │Catalog Agent│  │Resolution  │    │Policy Agent   │
     │(Sales/FAQ) │  │Agent       │    │(Store Policies│
     │            │  │(Support)   │    │ Refunds, etc.)│
     └────────────┘  └─────┬──────┘    └───────────────┘
                          │
                 ┌────────┼────────┐
                 ▼        ▼        ▼
           ┌────────┐ ┌────────┐ ┌──────────────┐
           │DB Agent│ │Policy  │ │Ticketing     │
           │(R/O DB)│ │Agent   │ │Agent         │
           └────────┘ └────────┘ └──────────────┘
```

### 5.2 Agent Definitions (DSPy Signatures & Modules)

#### Router Agent

```python
class IntentClassification(dspy.Signature):
    """Classify the intent of a customer message to route to the correct agent.
    Sales intents are pre-purchase questions about products.
    Support intents are post-purchase issues requiring help.
    Greeting intents are simple hellos or thank-yous.
    """
    conversation_history: list[dict] = dspy.InputField(desc="Previous messages in the conversation")
    customer_message: str = dspy.InputField(desc="The customer's latest message")
    customer_context: dict = dspy.InputField(desc="Customer data: name, order history, if available")
    intent: Literal["sales_catalog", "support_complaint", "support_inquiry", "greeting", "general"] = dspy.OutputField()
    confidence: float = dspy.OutputField(desc="Confidence score 0-1")
    reasoning: str = dspy.OutputField(desc="Why this intent was chosen")
```

#### Catalog Agent (Sales)

```python
class CatalogAnswer(dspy.Signature):
    """Answer a pre-sales question about an EatIron product using available product information.
    Be friendly, concise, and accurate. If unsure, say so and offer to connect to the owner.
    """
    conversation_history: list[dict] = dspy.InputField()
    customer_question: str = dspy.InputField(desc="Customer's question about a product")
    product_context: str = dspy.InputField(desc="Relevant product information from knowledge base")
    answer: str = dspy.OutputField(desc="Helpful, friendly answer to the customer's question")
    needs_escalation: bool = dspy.OutputField(desc="Whether this question needs a human")
```

#### DB Agent (Read-Only Database Access)

```python
class DatabaseQuery(dspy.Signature):
    """Given a customer query about their order or account, determine what database
    information is needed and formulate a SQL-safe query to retrieve it.
    """
    customer_question: str = dspy.InputField()
    customer_id: str = dspy.InputField()
    available_tables: str = dspy.InputField(desc="Available tables and their schemas")
    query_needed: str = dspy.OutputField(desc="What information to look up")
    sql_query: str = dspy.OutputField(desc="SQL query to execute (SELECT only)")
```

The DB Agent executes the generated SQL (validated as SELECT-only), retrieves results, and returns them to the calling agent.

#### Policy Agent

```python
class PolicyAnswer(dspy.Signature):
    """Answer questions about store policies based on the policy documents provided.
    Policies cover: returns, refunds, missing items, damaged products, delivery zones, etc.
    """
    question: str = dspy.InputField(desc="Question about a store policy")
    policy_documents: str = dspy.InputField(desc="Relevant policy documents from knowledge base")
    answer: str = dspy.OutputField(desc="Policy-compliant answer")
    policy_reference: str = dspy.OutputField(desc="Which policy section this is based on")
```

#### Resolution Agent (the orchestrating support agent)

```python
class ResolveIssue(dspy.Signature):
    """You are a customer support resolution agent. Given a customer's complaint or issue,
    their order details, and relevant store policies, formulate a helpful response that
    addresses their concern. You can offer solutions within policy bounds.
    If the issue requires owner action (refund processing, special exception), indicate escalation.
    """
    conversation_history: list[dict] = dspy.InputField()
    customer_message: str = dspy.InputField()
    customer_context: dict = dspy.InputField(desc="Customer profile and order history")
    order_details: str = dspy.InputField(desc="Relevant order details from DB lookup")
    policy_info: str = dspy.InputField(desc="Relevant policies from Policy Agent")
    response: str = dspy.OutputField(desc="Your response to the customer")
    needs_ticket: bool = dspy.OutputField(desc="Whether to raise a ticket for the owner")
    ticket_priority: Literal["urgent", "high", "normal", "low"] = dspy.OutputField()
    ticket_summary: str = dspy.OutputField(desc="Summary for the ticket, if needed")
    needs_photo: bool = dspy.OutputField(desc="Whether to ask the customer for photo evidence")
```

#### Ticketing Agent

```python
class CreateTicket(dspy.Signature):
    """Create a structured support ticket from the conversation context and resolution agent's assessment.
    The ticket should capture all essential information for the owner to take action.
    """
    customer_id: str = dspy.InputField()
    order_id: str = dspy.InputField()
    conversation_summary: str = dspy.InputField()
    customer_message: str = dspy.InputField()
    resolution_assessment: str = dspy.InputField()
    suggested_resolution: str = dspy.InputField()
    ticket_title: str = dspy.OutputField(desc="Concise ticket title")
    ticket_description: str = dspy.OutputField(desc="Detailed ticket description")
    priority: Literal["urgent", "high", "normal", "low"] = dspy.OutputField()
    category: Literal["refund", "missing_item", "damaged_product", "wrong_item", "delivery_issue", "other"] = dspy.OutputField()
```

### 5.3 Orchestrator Module

```python
class FirstLineOrchestrator(dspy.Module):
    def __init__(self, knowledge_retriever, db_executor):
        super().__init__()
        self.router = dspy.ChainOfThought(IntentClassification)
        self.catalog = dspy.ChainOfThought(CatalogAnswer)
        self.db_agent = dspy.ReAct(
            "question -> db_results",
            tools=[db_executor.lookup_customer, db_executor.lookup_order, db_executor.search_products]
        )
        self.policy = dspy.ChainOfThought(PolicyAnswer)
        self.resolution = dspy.ChainOfThought(ResolveIssue)
        self.ticketing = dspy.ChainOfThought(CreateTicket)

    def forward(self, conversation_history, customer_message, customer_context):
        # Step 1: Route the message
        routing = self.router(
            conversation_history=conversation_history,
            customer_message=customer_message,
            customer_context=customer_context
        )

        # Step 2: Handle based on intent
        if routing.intent == "sales_catalog":
            product_context = knowledge_retriever(customer_message, category="product")
            response = self.catalog(
                conversation_history=conversation_history,
                customer_question=customer_message,
                product_context=product_context
            )
            return dspy.Prediction(response=response.answer, agent="catalog", needs_ticket=False)

        elif routing.intent in ("support_complaint", "support_inquiry"):
            # Resolve needs DB + Policy context
            order_details = self.db_agent(question=f"Lookup order for customer: {customer_context}")
            policy_info = knowledge_retriever(customer_message, category="policy")
            resolution = self.resolution(
                conversation_history=conversation_history,
                customer_message=customer_message,
                customer_context=customer_context,
                order_details=str(order_details),
                policy_info=policy_info
            )
            if resolution.needs_ticket:
                ticket = self.ticketing(
                    customer_id=customer_context.get("customer_id"),
                    order_id=customer_context.get("order_id", ""),
                    conversation_summary=str(conversation_history),
                    customer_message=customer_message,
                    resolution_assessment=resolution.response,
                    suggested_resolution=resolution.response
                )
                return dspy.Prediction(
                    response=resolution.response,
                    agent="resolution",
                    needs_ticket=True,
                    ticket_data=ticket
                )
            return dspy.Prediction(response=resolution.response, agent="resolution", needs_ticket=False)

        elif routing.intent == "greeting":
            return dspy.Prediction(
                response="Hello! I'm FirstLine, your EatIron assistant. How can I help you today?",
                agent="router",
                needs_ticket=False
            )

        else:  # "general"
            product_context = knowledge_retriever(customer_message, category="product")
            response = self.catalog(
                conversation_history=conversation_history,
                customer_question=customer_message,
                product_context=product_context
            )
            return dspy.Prediction(response=response.answer, agent="catalog", needs_ticket=False)
```

### 5.4 DSPy Optimization Plan

After the system works end-to-end, we will optimize with DSPy:

1. **Collect 20-30 example conversations** as training data (manually crafted for each intent)
2. **Define metrics:**
   - Intent classification accuracy (exact match)
   - Answer quality (LLM-as-judge with rubric)
   - Correct escalation (whether ticket was raised when it should be)
3. **Optimize with MIPROv2:** Start with `BootstrapFewShot` for each agent individually, then `MIPROv2` for end-to-end optimization.

---

## 6. EatIron Fake Client — Detailed Spec

> **Demonstration Purpose**: The EatIron storefront is built exclusively to show judges the customer-facing chat flow. We can simulate customer questions here and immediately show how the AI handles them and how high-priority escalations are reflected in the TMS.

### 6.1 Pages & Flow

| Page | Route | Purpose |
|---|---|---|
| Landing | `/` | Hero section, "Iron-rich foods for iron will" tagline, CTA |
| Product Catalog | `/products` | Grid of all EatIron products with filters |
| Product Detail | `/products/:id` | Full product info: nutrition, ingredients, allergens, reviews |
| Cart | `/cart` | Cart items, total, checkout button |
| Login/Register | `/login`, `/register` | Fake auth — creates entry in `customers` table |
| Checkout | `/checkout` | Address, fake payment — creates entry in `orders` table |
| Order Confirmation | `/order-confirmed/:orderId` | Shows order details with order number |
| Chat Widget | (overlay on all pages) | Floating chat bubble (from `firstline-chat-widget` package) → opens chat with FirstLine |

### 6.2 Seed Products (Iron-Rich Packaged Foods)

| Product | Price (INR) | Key Features |
|---|---|---|
| IronBoost Protein Bar | 120 | 20g protein, 14mg iron, gluten-free |
| FerroGranola Mix | 250 | Oats + iron-fortified granola, vegan |
| Hematime Crackers | 80 | Iron-rich ragi crackers, gluten-free |
| IronPulse Laddu | 150 | Traditional laddu with jaggery + dates, 8mg iron |
| GreenIron Smoothie Mix | 300 | Spinach + moringa powder, vegan, 12mg iron/serving |
| IronBite Cookies | 100 | Ragi + jaggery cookies, nut-free option |

### 6.3 Chat Widget Integration

The chat widget (`firstline-chat-widget`) is a separate npm package imported into the EatIron site. On open:

1. Socket.IO client connects to FastAPI backend
2. If user is logged in, `customer_id` is sent; if not, anonymous session
3. Customer types message → sent via Socket.IO → FastAPI → DSPy pipeline
4. DSPy response streamed back via Socket.IO
5. If ticket is raised, notification appears in TMS dashboard

### 6.4 Fake Checkout Flow

The checkout is **not a real payment gateway**. It:

1. Collects: name, phone, address (fake form)
2. On submit: POSTs to FastAPI, creating a `customer` row (or finding existing) + `order` + `order_items`
3. Returns an order confirmation page with `order_number` (e.g., "EI-2026-0088")
4. This data is now queryable by the DB Agent during support chats

---

## 7. Ticket Management System (TMS) — Detailed Spec

### 7.1 TMS Screens

| Screen | Purpose |
|---|---|
| **Dashboard** | Overview: open tickets, avg resolution time, tickets by priority, agent activity chart |
| **Live Chats** | See all active AI chats in real-time, filter by agent type, click to view full conversation |
| **Tickets** | List of all escalated tickets with filters (priority, status, category, date) |
| **Ticket Detail** | Full conversation thread, customer info, order details, AI summary, owner reply box |
| **Owner Chat** | Direct chat with a customer when owner takes over from AI |
| **Analytics** | Charts: ticket volume over time, resolution rate, avg response time, top categories |
| **Knowledge Base** | CRUD for products, policies, FAQs — these feed the RAG system |
| **Settings** | Store policies configuration, business hours, auto-response settings |

### 7.2 TMS Key Features

- **Real-time updates** — new tickets appear instantly via Socket.IO
- **Priority queue** — urgent/high tickets float to top with color coding (specifically, high-priority issues show up as RED so they are distinct for the judge)
- **Live AI Chat View** — actively monitor the AI chatting with the customer in real-time
- **Intervention** — owner can take over any chat from the AI with one click
- **AI trace viewer** — click any AI message to see which agent handled it, reasoning, confidence
- **Quick actions** — "Approve refund", "Send replacement", "Close ticket" buttons
- **Notification system** — Tauri native notifications on new urgent tickets

---

## 8. API Endpoints

### 8.1 REST Endpoints

```
# Customer & Order Management (from EatIron)
POST   /api/customers              — Create/register customer
GET    /api/customers/:id           — Get customer details
POST   /api/orders                 — Create order (from fake checkout)
GET    /api/customers/:id/orders   — Get customer's orders

# Product Catalog
GET    /api/products               — List all products
GET    /api/products/:id           — Get product details

# Chat Sessions
POST   /api/chat/sessions          — Create chat session
GET    /api/chat/sessions          — List sessions (for TMS)
GET    /api/chat/sessions/:id      — Get session + messages

# Tickets
GET    /api/tickets                — List tickets (with filters)
GET    /api/tickets/:id            — Get ticket details
PATCH  /api/tickets/:id            — Update ticket (status, priority, resolution)
POST   /api/tickets/:id/reply      — Owner sends message to customer

# Knowledge Base (TMS admin)
GET    /api/knowledge              — List KB entries
POST   /api/knowledge              — Add KB entry
PUT    /api/knowledge/:id          — Update KB entry
DELETE /api/knowledge/:id          — Delete KB entry

# Analytics
GET    /api/analytics/dashboard    — Dashboard stats
GET    /api/analytics/tickets      — Ticket analytics

# File Upload
POST   /api/upload                 — Upload image/video for complaint
```

### 8.2 Socket.IO Events

```
# Client → Server
chat:message          — Customer sends a message
chat:typing           — Customer is typing
chat:photo            — Customer sends photo evidence
chat:owner_takeover   — Owner takes over from AI

# Server → Client (EatIron chat widget)
chat:response         — AI response (streamed token-by-token)
chat:agent_info       — Which agent is handling the message
chat:request_photo    — AI asks customer for photo evidence

# Server → Client (TMS)
ticket:new            — New ticket created
ticket:updated        — Ticket status/priority changed
chat:new_message      — New message in any active session
chat:session_update   — Session agent/intent changed
```

---

## 9. End-to-End Flow Examples

### 9.1 Sales Question (No Ticket)

```
Customer: "Is the IronBoost Protein Bar gluten free?"

→ FastAPI receives message via Socket.IO
→ DSPy Router Agent: intent = "sales_catalog", confidence = 0.95
→ DSPy Catalog Agent: retrieves product info from knowledge base via RAG (pgvector)
    "The IronBoost Protein Bar is gluten-free! It's made with rice protein
     and contains 20g protein and 14mg iron per bar."
→ Message sent back to customer via Socket.IO
→ No ticket raised. Conversation logged in DB with ai_metadata.
```

### 9.2 Support Complaint (Ticket Raised)

```
Customer: "I ordered 5 protein bars but only received 4! I want a refund for the missing one."

→ FastAPI receives message via Socket.IO
→ DSPy Router Agent: intent = "support_complaint", confidence = 0.92
→ DSPy Resolution Agent takes over:
    Action 1: Calls DB Agent — "Did customer +91-9876543210 order 5 protein bars?"
        DB Agent → Order #EI-2026-0088, 5x IronBoost, confirmed
    Action 2: Calls Policy Agent — "What is the policy for missing items?"
        Policy Agent → "Offer full refund for the missing item or free replacement on next order"
    Action 3: Replies to customer:
        "I'm really sorry about that! I can see your Order #EI-2026-0088 for 5 protein bars.
         Did you receive only 4? Could you share a photo of what you received so I can help faster?"
→ Customer: [sends photo of 4 bars via chat widget]
→ DSPy Resolution Agent (using GPT-4o vision): confirms 4 bars in photo
→ Resolution Agent: "Would you like a refund of ₹120 for the missing bar, or a free bar added to your next order?"
→ Customer: "Refund please."
→ DSPy Ticketing Agent raises ticket:
    Title: "Missing item in Order #EI-2026-0088"
    Priority: "high"
    Category: "missing_item"
    Description: "Customer ordered 5 IronBoost Protein Bars, received 4.
                 Customer requested ₹120 refund for missing bar."
    Suggested Resolution: "Process partial refund of ₹120"
→ Ticket appears in TMS dashboard with HIGH priority flag
→ Owner opens ticket, reviews AI summary, chats with customer, processes refund
```

### 9.3 General Greeting (No Ticket)

```
Customer: "Hi there!"

→ DSPy Router Agent: intent = "greeting", confidence = 0.99
→ Response: "Hello! I'm FirstLine, your EatIron assistant. I can help with:
    • Product info (ingredients, nutrition, allergens)
    • Order inquiries
    • Delivery questions
    • Support for any issues with your order
    How can I help you today?"
→ No ticket raised.
```

### 9.4 Owner Taking Over

```
[In TMS Dashboard]
→ Owner sees a HIGH priority ticket in the queue
→ Clicks "Take Over" button
→ TMS sends: Socket.IO event `chat:owner_takeover` to FastAPI
→ FastAPI updates session: is_ai_handled = false
→ Customer receives message: "I'm connecting you with the EatIron team. They'll be with you shortly."
→ Owner now types directly in TMS chat interface
→ All owner messages go via Socket.IO with sender_type = 'owner'
→ When done, owner marks ticket as resolved
→ Customer receives: "Your issue has been resolved. Thank you for your patience!"
```

---

## 10. Step-by-Step Implementation Plan

### Phase 1: Foundation (Week 1-2)

| Step | Task | Details |
|---|---|---|
| 1.1 | Project setup | Monorepo: `backend/` (FastAPI), `tms/` (Tauri+React), `eatiron/` (React Vite), `shared/` (types) |
| 1.2 | PostgreSQL schema | Create all tables, seed data for products |
| 1.3 | FastAPI base | Project structure, CORS, SQLAlchemy models, Alembic migrations |
| 1.4 | Basic REST APIs | Products CRUD, Customer registration, Order creation |
| 1.5 | Docker Compose | PostgreSQL + FastAPI for local dev |

### Phase 2: EatIron Frontend (Week 2-3)

| Step | Task | Details |
|---|---|---|
| 2.1 | React + Vite setup | Tailwind, React Router, component structure |
| 2.2 | Landing + Product pages | Hero, product grid, product detail with all info |
| 2.3 | Cart + Checkout | Add to cart, fake checkout form, order creation POST |
| 2.4 | Auth (fake) | Login/register forms → POST to create customer in DB |
| 2.5 | Order confirmation | Show order ID and details |

### Phase 3: Chat Infrastructure (Week 3-4)

| Step | Task | Details |
|---|---|---|
| 3.1 | Socket.IO server | `python-socketio` server integrated with FastAPI for real-time chat |
| 3.2 | Chat session model | Create/read/update chat sessions and messages |
| 3.3 | Chat widget (`firstline-chat-widget`) | Separate npm package: floating bubble, message input, AI responses |
| 3.4 | Message streaming | Stream AI responses token-by-token via Socket.IO |
| 3.5 | Photo upload | Image upload from chat widget, stored locally, URL in message |

### Phase 4: DSPy Agent System (Week 4-6)

| Step | Task | Details |
|---|---|---|
| 4.1 | Define all DSPy signatures | IntentClassification, CatalogAnswer, DatabaseQuery, PolicyAnswer, ResolveIssue, CreateTicket |
| 4.2 | Router Agent | Implement and test intent classification |
| 4.3 | Catalog Agent + RAG | Product knowledge retrieval via pgvector + answering |
| 4.4 | DB Agent | Read-only SQL generation + execution (safety-gated, SELECT only) |
| 4.5 | Policy Agent + RAG | Policy document retrieval via pgvector + answering |
| 4.6 | Resolution Agent | Orchestrate DB + Policy + generate support responses |
| 4.7 | Ticketing Agent | Generate structured tickets |
| 4.8 | Orchestrator Module | Wire all agents together with routing logic |
| 4.9 | Vision integration | GPT-4o vision for complaint photo analysis |
| 4.10 | Testing & refinement | Manual testing with diverse conversation scenarios |

### Phase 5: TMS Desktop App (Week 6-8)

| Step | Task | Details |
|---|---|---|
| 5.1 | Tauri project setup | `create-tauri-app` with React + TypeScript template |
| 5.2 | Dashboard screen | Stats cards: open tickets, avg resolution time, tickets by priority |
| 5.3 | Live Chats screen | Real-time chat viewer with Socket.IO, filter by agent type |
| 5.4 | Tickets screen | Ticket list with filters, priority badges, status columns |
| 5.5 | Ticket Detail screen | Full conversation thread, AI metadata, customer info, order info |
| 5.6 | Owner Chat | Direct messaging when owner takes over from AI |
| 5.7 | Knowledge Base CRUD | Manage products, policies, FAQs through TMS |
| 5.8 | Native notifications | Tauri notification plugin for urgent tickets |

### Phase 6: Integration & Polish (Week 8-9)

| Step | Task | Details |
|---|---|---|
| 6.1 | End-to-end testing | Walk through all conversation scenarios |
| 6.2 | DSPy optimization | Collect sample data, define metrics, run MIPROv2 |
| 6.3 | Analytics charts | Resolution rate, response time, ticket volume charts |
| 6.4 | UI polish | Animations, loading states, error handling |
| 6.5 | Demo seed data | Pre-populate orders, conversations, tickets for showcase |

### Phase 7: Documentation & Demo (Week 9-10)

| Step | Task | Details |
|---|---|---|
| 7.1 | Architecture documentation | System diagram, data flow, API reference |
| 7.2 | DSPy optimization report | Before/after metrics, example improvements |
| 7.3 | Demo video | Record end-to-end walkthrough |
| 7.4 | Presentation slides | College presentation with visuals |

---

## 11. Project Structure

```
FirstLine/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point + Socket.IO integration
│   │   ├── config.py                # Settings, env vars
│   │   ├── database.py              # SQLAlchemy + pgvector setup
│   │   ├── models/                  # SQLAlchemy models
│   │   │   ├── customer.py
│   │   │   ├── order.py
│   │   │   ├── product.py
│   │   │   ├── chat.py
│   │   │   ├── ticket.py
│   │   │   └── knowledge.py
│   │   ├── schemas/                 # Pydantic request/response schemas
│   │   ├── api/                     # REST endpoints
│   │   │   ├── customers.py
│   │   │   ├── orders.py
│   │   │   ├── products.py
│   │   │   ├── chat.py
│   │   │   ├── tickets.py
│   │   │   ├── knowledge.py
│   │   │   └── analytics.py
│   │   ├── websocket/              # Socket.IO event handlers
│   │   │   └── chat_handler.py
│   │   ├── agents/                  # DSPy agents
│   │   │   ├── orchestrator.py     # Main H-MAS orchestrator
│   │   │   ├── router.py            # Intent classification agent
│   │   │   ├── catalog.py           # Sales/product agent
│   │   │   ├── db_agent.py          # Database lookup agent
│   │   │   ├── policy.py            # Store policy agent
│   │   │   ├── resolution.py        # Support resolution agent
│   │   │   ├── ticketing.py         # Ticket creation agent
│   │   │   └── signatures.py        # All DSPy signatures
│   │   ├── rag/                    # Knowledge base retrieval
│   │   │   ├── embedder.py          # Embedding generation (OpenAI)
│   │   │   ├── retriever.py        # pgvector similarity search
│   │   │   └── indexer.py           # Index knowledge base documents
│   │   └── services/               # Business logic
│   │       ├── chat_service.py
│   │       └── ticket_service.py
│   ├── alembic/                    # Database migrations
│   ├── seed/                       # Seed data (products, policies)
│   │   ├── products.json
│   │   ├── policies.json
│   │   └── faq.json
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── tms/                            # Tauri TMS Desktop App
│   ├── src-tauri/                  # Rust backend (Tauri)
│   │   ├── src/
│   │   │   ├── main.rs
│   │   │   └── lib.rs
│   │   ├── Cargo.toml
│   │   └── tauri.conf.json
│   ├── src/                        # React TypeScript frontend
│   │   ├── components/
│   │   │   ├── Dashboard/
│   │   │   ├── ChatViewer/
│   │   │   ├── TicketList/
│   │   │   ├── TicketDetail/
│   │   │   ├── OwnerChat/
│   │   │   ├── Analytics/
│   │   │   └── KnowledgeBase/
│   │   ├── hooks/
│   │   │   ├── useSocket.ts
│   │   │   ├── useTickets.ts
│   │   │   └── useChat.ts
│   │   ├── api/                    # API client for FastAPI
│   │   ├── types/                  # Local TypeScript types
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
├── eatiron/                        # EatIron Customer-Facing Website
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.tsx
│   │   │   ├── Products.tsx
│   │   │   ├── ProductDetail.tsx
│   │   │   ├── Cart.tsx
│   │   │   ├── Checkout.tsx
│   │   │   ├── Login.tsx
│   │   │   └── OrderConfirmation.tsx
│   │   ├── components/
│   │   │   ├── ProductCard.tsx
│   │   │   ├── Navbar.tsx
│   │   │   └── Footer.tsx
│   │   ├── hooks/
│   │   │   └── useChat.ts
│   │   ├── api/
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
├── shared/                         # Shared between TMS and EatIron
│   ├── package.json                # Separate npm package
│   ├── types.ts                    # Shared TypeScript types
│   └── api-client.ts               # Shared API client (axios/fetch wrapper)
├── firstline-chat-widget/          # Separate npm package
│   ├── src/
│   │   ├── ChatWidget.tsx          # Main widget component
│   │   ├── ChatBubble.tsx          # Floating button
│   │   ├── MessageList.tsx
│   │   ├── MessageInput.tsx
│   │   └── useSocket.ts            # Socket.IO client hook
│   ├── package.json
│   └── vite.config.ts              # Built as library
├── docker-compose.yml              # Local dev: PostgreSQL + backend
└── README.md
```

---

## 12. Key Design Decisions & Tradeoffs

| Decision | Choice | Tradeoff |
|---|---|---|
| Tauri for TMS | Lightweight, native, secure | Rust learning curve; smaller ecosystem than Electron |
| FastAPI for backend | DSPy-native (Python), async, fast | Separate process from Tauri (communicates via HTTP/Socket.IO) |
| Socket.IO for real-time | Auto-reconnect, rooms, broadcasting | Slightly heavier than raw WebSocket; extra dependency |
| DSPy over raw prompting | Declarative, optimizable, modular | More setup upfront; learning curve |
| pgvector for RAG | Semantic search within PostgreSQL | Avoids separate vector DB; leverages existing Postgres |
| GPT-4o-mini for routing/catalog | Cost-effective (~$0.15/1M tokens) | May need GPT-4o for complex resolution |
| GPT-4o for resolution/vision | Best reasoning + image understanding | Higher cost (~$2.50-5/1M tokens) |
| PostgreSQL over SQLite | Production patterns, JSONB, pgvector | More setup for local demo |
| Shared types package | DRY across TMS + EatIron | Slight build complexity (workspace) |
| Separate chat widget package | Reusable, clean separation | Extra package to build/publish locally |
| No real auth in EatIron | It's a demo — fake checkout | Must add real auth for production |

---

## 13. Local Development Setup

### Prerequisites

- Python 3.11+
- Node.js 18+
- Rust (for Tauri)
- Docker & Docker Compose
- OpenAI API key

### Quick Start (after implementation)

```bash
# 1. Start PostgreSQL + pgvector
docker-compose up -d

# 2. Run database migrations
cd backend && alembic upgrade head

# 3. Seed database
cd backend && python -m seed

# 4. Start FastAPI backend
cd backend && uvicorn app.main:app --reload --port 8000

# 5. Start EatIron frontend
cd eatiron && npm run dev

# 6. Start TMS (Tauri)
cd tms && npm run tauri dev
```

### Environment Variables

```env
# backend/.env
DATABASE_URL=postgresql://firstline:firstline@localhost:5432/firstline
OPENAI_API_KEY=sk-...
OPENAI_MODEL_ROUTER=gpt-4o-mini
OPENAI_MODEL_RESOLUTION=gpt-4o
OPENAI_MODEL_VISION=gpt-4o
EMBEDDING_MODEL=text-embedding-3-small
```

---

## 14. Future Considerations (Post-Demo)

These are **not** in scope for the current project but noted for potential future work:

- **Real authentication** — OAuth2, JWT tokens for both EatIron customers and TMS owner
- **Multi-tenant support** — Multiple businesses using FirstLine with isolated data
- **Production deployment** — Deploy to cloud (AWS/GCP) with proper SSL, CDN, managed DB
- **DSPy optimization at scale** — Collect real conversation data, fine-tune with MIPROv2
- **Voice support** — Add speech-to-text for customer calls
- **Analytics dashboard** — More advanced BI with cohort analysis, sentiment trends
- **Email/channel integration** — Accept support requests via email, WhatsApp, etc.
- **Auto-response confidence scoring** — Only auto-respond when confidence > threshold, else suggest to owner