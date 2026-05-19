# Migration Plan: EatIron (E-commerce) → StayNest (PG Platform)

> **Prepared for**: Demo to a PG (Paying Guest) company
> **Timeline**: 1–2 days (approximately 12 hours of focused development)
> **Brand Name**: StayNest (replaces EatIron)
> **Business Model**: Multi-property PG platform offering room bookings on a monthly basis with food + stay

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Domain Mapping](#2-domain-mapping)
3. [Phase 1: Database Schema & Models](#3-phase-1-database-schema--models)
4. [Phase 2: Seed Data](#4-phase-2-seed-data)
5. [Phase 3: Backend Code](#5-phase-3-backend-code)
6. [Phase 4: Frontend — StayNest Storefront](#6-phase-4-frontend--staynest-storefront)
7. [Phase 5: TMS App Updates](#7-phase-5-tms-app-updates)
8. [Phase 6: Configuration & Cleanup](#8-phase-6-configuration--cleanup)
9. [Execution Order & Timeline](#9-execution-order--timeline)
10. [Risk Items & Mitigation](#10-risk-items--mitigation)
11. [Rollback Plan](#11-rollback-plan)
12. [Post-Migration Checklist](#12-post-migration-checklist)

---

## 1. Executive Summary

This document outlines a comprehensive migration plan to transform the current e-commerce customer support dashboard (EatIron) into a PG (Paying Guest) accommodation platform (StayNest). The migration covers database schema changes, seed data replacement, backend API refactoring, AI agent reconfiguration, and frontend rebranding.

**Key Changes:**
- **Products → Room Types**: Remove food-specific fields; add PG-specific fields (amenities, capacity, property info)
- **Orders → Bookings**: Convert order-based flow to room booking flow (monthly rent, check-in/out dates)
- **Ticket Categories**: Refund/missing_item/damaged_product → maintenance/food_quality/booking_issue/payment/amenity
- **AI Agents**: Retrain DSPy signatures and prompts for PG domain
- **Frontend**: Complete rebrand of EatIron storefront to StayNest

---

## 2. Domain Mapping

| EatIron (Current) | StayNest (Target) | Notes |
|---|---|---|
| Products (iron-fortified foods) | Room Types (single, double, shared, studio) | Remove nutrition/ingredients; add amenities/capacity |
| Orders (shipped/delivered) | Bookings (active/completed/cancelled) | Monthly rental model with check-in/out dates |
| Order Items | *(Removed)* | Booking is for one room type — no line items needed |
| Customers | Tenants/Guests | Same concept, no structural change |
| Product categories (protein_bar, granola...) | Room categories (single, double, shared, studio) | Enum values updated |
| Order number: `EI-YYYY-XXXX` | Booking number: `SN-YYYY-XXXX` | Prefix changed from EI to SN |
| Ticket: refund | Ticket: maintenance | Physical maintenance requests |
| Ticket: missing_item | Ticket: food_quality | Complaints about food quality |
| Ticket: damaged_product | Ticket: booking_issue | Room booking disputes |
| Ticket: delivery_issue | Ticket: payment | Rent/payment issues |
| Ticket: wrong_item | Ticket: amenity | Wi-Fi, AC, laundry complaints |
| Knowledge: product | Knowledge: property | Room/property information for RAG |
| Storefront: eatiron/ | Storefront: staynest/ | Full rebrand |

---

## 3. Phase 1: Database Schema & Models

### 3.1 Rename `products` table → `room_types`

**Files to modify:**
- `backend/app/models/product.py` → rename to `backend/app/models/room.py`
- `backend/app/schemas/product.py` → rename to `backend/app/schemas/room.py`
- `backend/alembic/versions/002_pg_migration.py` (new migration)

**Column changes:**

| Action | Column | Type | Notes |
|--------|--------|------|-------|
| **KEEP** | `id` | UUID | Primary key |
| **KEEP** | `name` | String(255) | Room name |
| **KEEP** | `description` | Text | Room description |
| **KEEP** | `category` | String(100) | Now stores: single, double, shared, studio |
| **KEEP** | `image_url` | Text | Room photo URL |
| **KEEP** | `available` | Boolean | Available for booking? |
| **KEEP** | `created_at` | DateTime | Auto timestamp |
| **MODIFY** | `price` → `monthly_rent` | Numeric(10,2) | Monthly rental amount |
| **ADD** | `property_name` | String(255) | e.g. "StayNest Koramangala" |
| **ADD** | `property_address` | Text | Full property address |
| **ADD** | `security_deposit` | Numeric(10,2) | One-time deposit |
| **ADD** | `capacity` | Integer | Max occupants |
| **ADD** | `amenities` | JSONB | `{wifi, ac, meals, laundry, housekeeping, parking}` |
| **ADD** | `furnishing_type` | String(50) | furnished, semi_furnished, unfurnished |
| **ADD** | `floor_area_sqft` | Integer | Room size in sqft |
| **ADD** | `available_from` | Date | Next availability date |
| **REMOVE** | `ingredients` | ARRAY(String) | Food-specific |
| **REMOVE** | `allergens` | ARRAY(String) | Food-specific |
| **REMOVE** | `shelf_life` | String(100) | Food-specific |
| **REMOVE** | `nutrition` | JSONB | Food-specific |
| **REMOVE** | `is_gluten_free` | Boolean | Food-specific |
| **REMOVE** | `is_vegan` | Boolean | Food-specific |

**Relationship changes:**
```python
# Old (product.py):
order_items: Mapped[list["OrderItem"]] = relationship("OrderItem", back_populates="product")

# New (room.py):
bookings: Mapped[list["Booking"]] = relationship("Booking", back_populates="room_type")
```

### 3.2 Rename `orders` table → `bookings`

**Files to modify:**
- `backend/app/models/order.py` → rename to `backend/app/models/booking.py`
- `backend/app/schemas/order.py` → rename to `backend/app/schemas/booking.py`
- `backend/app/api/orders.py` → rename to `backend/app/api/bookings.py`

**Column changes:**

| Action | Column | Type | Notes |
|--------|--------|------|-------|
| **KEEP** | `id` | UUID | Primary key |
| **KEEP** | `customer_id` | UUID | FK → customers |
| **KEEP** | `total` | Numeric(10,2) | Total amount (deposit + first month) |
| **KEEP** | `created_at` | DateTime | Auto timestamp |
| **MODIFY** | `order_number` → `booking_number` | String(20) | Format: `SN-YYYY-XXXX` |
| **MODIFY** | `status` | String(20) | Values: confirmed, active, completed, cancelled |
| **REMOVE** | `address` | Text | PG tenants live at the property |
| **REMOVE** | `items` relationship | — | OrderItems removed |
| **ADD** | `room_type_id` | UUID | FK → room_types |
| **ADD** | `monthly_rent` | Numeric(10,2) | Agreed monthly rent |
| **ADD** | `security_deposit` | Numeric(10,2) | Deposit paid |
| **ADD** | `check_in_date` | Date | Move-in date |
| **ADD** | `check_out_date` | Date | Move-out date (nullable) |

**Relationship changes:**
```python
# Old:
customer: Mapped["Customer"] = relationship("Customer", back_populates="orders")
items: Mapped[list["OrderItem"]] = relationship("OrderItem", back_populates="order")

# New:
customer: Mapped["Customer"] = relationship("Customer", back_populates="bookings")
room_type: Mapped["RoomType"] = relationship("RoomType", back_populates="bookings")
```

### 3.3 Remove `order_items` table entirely

Since a booking is for a single room type, the `order_items` junction table is no longer needed. Simplifies the data model.

### 3.4 Update `tickets` table

**File:** `backend/app/models/ticket.py`

| Action | Column | Change |
|--------|--------|--------|
| **MODIFY** | `order_id` → `booking_id` | FK references bookings.id |
| **MODIFY** | `category` enum | New values: `maintenance`, `food_quality`, `booking_issue`, `payment`, `amenity`, `other` |

### 3.5 Update `knowledge_base` table

**File:** `backend/app/models/knowledge.py`

| Action | Column | Change |
|--------|--------|--------|
| **MODIFY** | `category` | Values: `property`, `policy`, `faq` (replaces `product`) |

### 3.6 Create Alembic Migration

**File:** `backend/alembic/versions/002_pg_migration.py`

```python
"""PG migration: products -> rooms, orders -> bookings

Revision ID: 002
Revises: 001
"""

# Migration steps:
# 1. Drop order_items table
# 2. Drop orders table
# 3. Create bookings table with new schema
# 4. Drop products table
# 5. Create room_types table with new schema
# 6. Update tickets table: rename order_id -> booking_id, update category constraint
# 7. Update knowledge_base table category constraint
```

**Note:** Since this is a demo environment, the simplest approach is to:
1. `alembic downgrade base`
2. Replace `001_initial.py` with the new schema (or create `002_pg_migration.py` that does destructive changes)
3. `alembic upgrade head`
4. Run new seed data

---

## 4. Phase 2: Seed Data

All seed data files must be completely rewritten for the PG domain.

### 4.1 `backend/seed/room_types.json` (replaces `products.json`)

Create 6 room types across 2 properties:

**Property 1: StayNest Koramangala (Bengaluru)**
- Premium Single Room — ₹12,000/month, single occupancy, fully furnished
- Deluxe Double Room — ₹18,000/month, double occupancy, fully furnished
- Budget Shared Room — ₹8,000/month, 3-sharing, semi-furnished

**Property 2: StayNest Indiranagar (Bengaluru)**
- Studio Apartment — ₹22,000/month, single occupancy, fully furnished
- Standard Single Room — ₹14,000/month, single occupancy, fully furnished
- Twin Shared Room — ₹10,000/month, 2-sharing, fully furnished

Each entry includes:
- `name`, `description`, `property_name`, `property_address`
- `room_category`, `monthly_rent`, `security_deposit`, `capacity`
- `amenities`: `{wifi: true, ac: true, meals: true, laundry: true, housekeeping: true, parking: false}`
- `furnishing_type`, `floor_area_sqft`, `available_from`
- `image_url`, `available`

### 4.2 `backend/seed/customers_bookings.json` (replaces `customers_orders.json`)

10 tenants with 11 bookings:
- Mix of statuses: `active`, `completed`, `confirmed`, `cancelled`
- Booking numbers: `SN-2026-0001` through `SN-2026-0011`
- Various room types, check-in dates spread across 2024-2026
- Security deposit + first month rent as total

### 4.3 `backend/seed/property_knowledge.json` (replaces `product_knowledge.json`)

Knowledge base entries for RAG (7-8 entries):
- Overview of StayNest platform
- StayNest Koramangala property details
- StayNest Indiranagar property details
- Each room type description (4-5 entries)
- Amenity details (Wi-Fi, meals, housekeeping)

### 4.4 `backend/seed/faq.json`

7 PG-specific FAQs:
1. What's included in the monthly rent?
2. What are the meal timings and menu options?
3. What is the visitor policy?
4. What is the notice period for vacating?
5. What is the Wi-Fi speed and availability?
6. How does the laundry service work?
7. How do I raise a maintenance request?

### 4.5 `backend/seed/policies.json`

5 PG-specific policies:
1. **Booking & Cancellation Policy** — How to book, cancellation terms, refund of deposit
2. **Food Quality & Meal Plan** — Meal timings, menu variety, dietary accommodations
3. **Maintenance & Repair Process** — How to raise requests, response time, emergency repairs
4. **Visitor & Guest Policy** — Visitor hours, overnight guest rules, security
5. **Rent Payment & Late Fees** — Payment due date, accepted methods, grace period, late fees

### 4.6 Update `backend/seed/run_seed.py`

Update the seed runner to:
- Load `room_types.json` instead of `products.json`
- Load `customers_bookings.json` instead of `customers_orders.json`
- Load `property_knowledge.json` instead of `product_knowledge.json`
- Update model references: `Product` → `RoomType`, `Order` → `Booking`, `OrderItem` → removed
- Generate embeddings for new knowledge base entries

---

## 5. Phase 3: Backend Code

### 5.1 Shared Types (`shared/src/index.ts`)

**File:** `/home/yashasnadigsyn/Documents/FirstLine/shared/src/index.ts`

**Interface changes:**

```typescript
// REMOVE: NutritionInfo, OrderItem, Order, CreateOrderRequest

// ADD: RoomType interface
export interface RoomType {
  id: string;
  name: string;
  description?: string;
  property_name: string;
  property_address?: string;
  room_category: 'single' | 'double' | 'shared' | 'studio';
  monthly_rent: number;
  security_deposit: number;
  capacity: number;
  amenities: {
    wifi: boolean;
    ac: boolean;
    meals: boolean;
    laundry: boolean;
    housekeeping: boolean;
    parking: boolean;
  };
  furnishing_type: 'furnished' | 'semi_furnished' | 'unfurnished';
  floor_area_sqft?: number;
  available_from?: string;
  image_url?: string;
  available: boolean;
  created_at: string;
}

// ADD: Booking interface
export interface Booking {
  id: string;
  booking_number: string;
  customer_id: string;
  room_type_id: string;
  status: 'confirmed' | 'active' | 'completed' | 'cancelled';
  monthly_rent: number;
  security_deposit: number;
  total: number;
  check_in_date: string;
  check_out_date?: string;
  created_at: string;
}

// UPDATE: Ticket category
export interface Ticket {
  id: string;
  customer_id: string;
  booking_id?: string;  // was order_id
  category: 'maintenance' | 'food_quality' | 'booking_issue' | 'payment' | 'amenity' | 'other';
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
  updated_at: string;
}

// UPDATE: CreateTicketRequest
export interface CreateTicketRequest {
  customer_id: string;
  booking_id?: string;  // was order_id
  category: Ticket['category'];
  title: string;
  description: string;
}

// ADD: CreateBookingRequest
export interface CreateBookingRequest {
  customer_id: string;
  room_type_id: string;
  check_in_date: string;
  monthly_rent: number;
  security_deposit: number;
}
```

### 5.2 Backend API Endpoints

#### 5.2.1 Products API → Rooms API

**File:** `backend/app/api/products.py` → `backend/app/api/rooms.py`

| Old Endpoint | New Endpoint | Description |
|-------------|-------------|-------------|
| `GET /api/products` | `GET /api/rooms` | List room types (with filters: property_name, room_category, max_rent) |
| `GET /api/products/{id}` | `GET /api/rooms/{id}` | Get room type details |
| `POST /api/products` | `POST /api/rooms` | Create room type |
| `PUT /api/products/{id}` | `PUT /api/rooms/{id}` | Update room type |
| `DELETE /api/products/{id}` | `DELETE /api/rooms/{id}` | Delete room type |

**Update queries:**
- Filter by `property_name`, `room_category`, `monthly_rent`
- Remove dietary/allergen filtering

#### 5.2.2 Orders API → Bookings API

**File:** `backend/app/api/orders.py` → `backend/app/api/bookings.py`

| Old Endpoint | New Endpoint | Description |
|-------------|-------------|-------------|
| `POST /api/orders` | `POST /api/bookings` | Create booking (single room type) |
| `GET /api/customers/{id}/orders` | `GET /api/customers/{id}/bookings` | List customer bookings |
| `GET /api/orders/{id}` | `GET /api/bookings/{id}` | Get booking details |

**Update `generate_order_number()` → `generate_booking_number()`:**
```python
def generate_booking_number() -> str:
    return f"SN-{datetime.now().year}-{random.randint(1000, 9999):04d}"
```

**Create booking logic:**
```python
# New flow (no order_items):
# 1. Validate room_type_id exists and is available
# 2. Calculate total = security_deposit + first_month_rent
# 3. Create booking with status "confirmed"
# 4. Update room availability if needed
```

#### 5.2.3 Tickets API

**File:** `backend/app/api/tickets.py`

- Update `order_id` references → `booking_id`
- Update category enum validation
- Update ticket creation to accept new categories

#### 5.2.4 Knowledge Base API

**File:** `backend/app/api/knowledge.py`

- Update category values: `property`, `policy`, `faq` (replace `product`)
- Update search to reference `property` category for room info

### 5.3 AI Agents & DSPy

#### 5.3.1 AI Service (`backend/app/services/ai_service.py`)

Replace all e-commerce references:

| Old | New |
|-----|-----|
| "EatIron" | "StayNest" |
| "Product information (ingredients, nutrition, allergens)" | "Room availability, amenities, pricing, and property details" |
| "Order inquiries" | "Booking inquiries (check-in, check-out, rent, deposits)" |
| "Delivery questions" | "Maintenance requests and amenity issues" |
| List of food products | List of room types and properties |

**Keyword updates:**
```python
# SUPPORT_KEYWORDS (old):
["order", "refund", "damaged", "broken", "missing", "wrong", "delivery", "late", "shipping", "replacement", "cancel", "return"]

# SUPPORT_KEYWORDS (new):
["booking", "maintenance", "repair", "cleaning", "food", "meal", "rent", "payment", "check-in", "check-out", "deposit", "wifi", "laundry", "ac", "housekeeping"]

# CATALOG_KEYWORDS (old):
["product", "price", "ingredient", "nutrition", "gluten", "vegan", "iron", "allergen", "shelf life", "protein", "calorie", "food", "bar", "cookie", "granola", "smoothie", "laddu", "cracker"]

# CATALOG_KEYWORDS (new):
["room", "property", "rent", "deposit", "amenities", "wifi", "ac", "furnished", "single", "double", "shared", "studio", "koramangala", "indiranagar", "meals", "laundry", "parking", "housekeeping"]
```

#### 5.3.2 Agent Signatures (`backend/app/agents/signatures.py`)

Update all DSPy signature docstrings:

**`CatalogAnswer`:**
```python
"""Answer questions about StayNest properties and room types.

Available properties:
- StayNest Koramangala: Premium Single, Deluxe Double, Budget Shared
- StayNest Indiranagar: Studio Apartment, Standard Single, Twin Shared

Include: monthly rent, security deposit, amenities (Wi-Fi, AC, meals, laundry, housekeeping, parking),
furnishing type, capacity, floor area, and availability.
"""
```

**`DatabaseQueryReAct`:**
```python
"""You are a database query agent for StayNest, a PG accommodation platform.
Search for room availability, tenant bookings, maintenance requests, and payment records.
"""
```

**`PolicyAnswer`:**
```python
"""Answer questions about StayNest policies including:
- Booking & cancellation (deposit refund, notice period)
- Food quality & meal plans (timings, dietary needs)
- Maintenance & repairs (response time, emergency contact)
- Visitor & guest policy (hours, overnight stays)
- Rent payment & late fees (due dates, accepted methods)
"""
```

**`ResolveIssue`:**
```python
"""You are a support resolution agent for StayNest PG platform.
Rules:
- Maintenance issues: Log ticket, inform facility manager
- Food quality complaints: Log ticket, notify kitchen manager
- Booking disputes: Check booking details, offer room change or refund
- Payment issues: Verify payment status, offer payment link or waiver
- Amenity complaints: Log ticket, provide temporary alternative if possible
"""
```

**`CreateTicket`:**
```python
output_fields = {
    "category": "One of: maintenance, food_quality, booking_issue, payment, amenity, other",
    # ... rest unchanged
}
```

#### 5.3.3 Vision Agent (`backend/app/agents/vision.py`)

Update `VISION_ANALYSIS_PROMPT`:
```python
"""You are analyzing a photo sent by a StayNest tenant.
Identify:
- Maintenance issues (leakage, broken fixtures, electrical problems)
- Cleanliness issues (room condition, hygiene)
- Amenity problems (AC not working, Wi-Fi router issues)
- Food quality issues (if photo of meal)

Properties: StayNest Koramangala, StayNest Indiranagar
Do not diagnose medical conditions or identify people.
"""
```

#### 5.3.4 Database Tools (`backend/app/agents/db_tools.py`)

**`search_products()` → `search_rooms()`:**
```python
def search_rooms(query: str) -> str:
    """Search for room types by category, amenities, property name, or rent range."""
    # Query room_types table
    # Keywords: wifi, ac, meals, laundry, parking, furnished, single, double, shared, studio
    # Filters: room_category, property_name, monthly_rent <= budget, amenities contains requested
```

**`lookup_order()` → `lookup_booking()`:**
```python
def lookup_booking(booking_number: str) -> str:
    """Look up a booking by booking number."""
    # Join bookings with room_types and customers
    # Return: booking_number, room_type name, property_name, monthly_rent, status, check_in_date
```

### 5.4 Import Updates

Update all Python files that import from models:
```python
# Old:
from app.models.product import Product
from app.models.order import Order, OrderItem

# New:
from app.models.room import RoomType
from app.models.booking import Booking
```

Update `backend/app/models/__init__.py` exports.
Update `backend/app/database.py` Base metadata if needed.

---

## 6. Phase 4: Frontend — StayNest Storefront

The `eatiron/` package must be fully rebranded. Consider renaming the directory to `staynest/` if time permits.

### 6.1 Global Rebrand

**Files:**
- `eatiron/index.html` — Update `<title>` to "StayNest — Comfortable PG Living"
- `eatiron/src/components/Navbar.tsx` — Replace "EatIron" with "StayNest"
- `eatiron/src/components/Footer.tsx` — Replace contact info: `support@staynest.com`, `+91 1800-STAY-NEST`
- `eatiron/src/hooks/useAuth.tsx` — Update localStorage keys: `eatiron_customer_id` → `staynest_customer_id`, `eatiron_customer_name` → `staynest_customer_name`

### 6.2 Landing Page (`Landing.tsx`)

**Content updates:**
- Hero heading: "Comfortable PG Living, Hassle-Free" or "Find Your Home Away From Home"
- Subheading: "Premium PG accommodations with food, Wi-Fi, and housekeeping in Bengaluru"
- "Why StayNest?" section:
  - Fully Furnished Rooms
  - Delicious Home-Style Meals
  - High-Speed Wi-Fi & AC
  - Daily Housekeeping & Laundry
- Featured section: Show 3 featured room types instead of food products
- CTA: "Browse Rooms" instead of "Shop Now"

### 6.3 Products Page → Rooms Page (`Products.tsx` → `Rooms.tsx`)

**Changes:**
- Page title: "Our Rooms" or "Browse PG Rooms"
- Category filter: Single, Double, Shared, Studio (replace Protein Bars, Granola, Snacks, Sweets, Supplements, Cookies)
- Property filter: StayNest Koramangala, StayNest Indiranagar
- Price range filter: Monthly rent slider (₹5,000 – ₹25,000)
- Grid of room cards
- API endpoint: `GET /api/rooms` instead of `/api/products`

### 6.4 Product Detail → Room Detail (`ProductDetail.tsx` → `RoomDetail.tsx`)

**Changes:**
- Display room photos, description, property name, address
- Amenity icons: Wi-Fi, AC, Meals, Laundry, Housekeeping, Parking
- Monthly rent prominently displayed
- Security deposit shown
- Capacity: "Sleeps 1" / "Sleeps 2" / "Sleeps 3"
- Furnishing type badge
- Floor area: "120 sqft"
- Available from date
- "Book Now" button (replaces "Add to Cart")
- Remove: nutrition table, ingredients list, allergens, shelf life, gluten-free/vegan badges

### 6.5 Product Card → Room Card (`ProductCard.tsx`)

**Changes:**
- Show: Room photo, room category label, property name, monthly rent
- Amenity icons (small): Wi-Fi, AC, Meals
- Capacity badge: "1 Person", "2 People", "3 Sharing"
- Remove: iron content badge, dietary badges, INR price per unit

### 6.6 Cart → Booking Flow

**Cart.tsx → Booking.tsx**
- No cart state needed — booking is a single action
- Show selected room type, check-in date picker
- Cost breakdown: Security Deposit + First Month Rent = Total
- "Confirm Booking" button

### 6.7 Checkout Page (`Checkout.tsx`)

**Changes:**
- Form fields: Name, Phone, Email (same)
- Replace "Delivery Address" with "Check-in Date" picker
- Show: Room type, property name, monthly rent, security deposit
- Payment summary: Total = Deposit + First Month Rent
- "Confirm Booking" (replaces "Place Order")
- On success: navigate to booking confirmation

### 6.8 Order Confirmation → Booking Confirmation (`OrderConfirmation.tsx`)

**Changes:**
- Heading: "Booking Confirmed!"
- Booking number: `SN-2026-XXXX`
- Room details: Name, property, address
- Financials: Monthly rent, security deposit, total paid
- Dates: Check-in date, expected check-out (if applicable)
- Status badge: Confirmed / Active / Completed / Cancelled
- Remove: Order items list, delivery address, shipped/delivered status

### 6.9 API Client Updates

**File:** `eatiron/src/api/` (or `staynest/src/api/`)

Update all API calls:
```typescript
// Old:
GET /api/products
POST /api/orders
GET /api/customers/{id}/orders

// New:
GET /api/rooms
POST /api/bookings
GET /api/customers/{id}/bookings
```

Update TypeScript interfaces to match `shared/src/index.ts` changes.

---

## 7. Phase 5: TMS App Updates

The `tms/` package requires label and category updates.

### 7.1 Tickets Page (`Tickets.tsx`)

**Category label updates:**

| Old Label | New Label | Icon Suggestion |
|-----------|-----------|-----------------|
| Refund | Maintenance | Wrench |
| Missing Item | Food Quality | Utensils |
| Damaged Product | Booking Issue | Calendar |
| Wrong Item | Payment | Credit Card |
| Delivery Issue | Amenity | Wifi |
| Other | Other | Circle Help |

**Category color mapping:**
```typescript
const categoryColors = {
  maintenance: 'bg-orange-100 text-orange-800',
  food_quality: 'bg-green-100 text-green-800',
  booking_issue: 'bg-blue-100 text-blue-800',
  payment: 'bg-red-100 text-red-800',
  amenity: 'bg-purple-100 text-purple-800',
  other: 'bg-gray-100 text-gray-800',
};
```

### 7.2 Ticket Detail Page (`TicketDetail.tsx`)

**Changes:**
- Replace "Order Details" sidebar with "Booking Details"
  - Booking number (link)
  - Room type name
  - Property name and address
  - Monthly rent
  - Check-in date
  - Booking status
- Customer info: name, phone, email, booking history
- Quick actions:
  - "Schedule Maintenance" (replaces "Approve Refund")
  - "Escalate to Manager" (replaces "Send Replacement")
  - "Waive Late Fee" (for payment tickets)
  - "Offer Room Change" (for booking issues)

### 7.3 Knowledge Page (`Knowledge.tsx`)

**Product Management Tab → Room Types Tab**

Form fields update:

| Remove | Add |
|--------|-----|
| Ingredients | Property Name |
| Allergens | Property Address |
| Shelf Life | Security Deposit |
| Nutrition (JSON) | Capacity |
| Is Gluten Free | Amenities (Wi-Fi, AC, Meals, Laundry, Housekeeping, Parking) |
| Is Vegan | Furnishing Type |
| | Floor Area (sqft) |
| | Available From |

**Knowledge Entries Tab**
- Category filter options: `property`, `policy`, `faq` (replace `product`)

### 7.4 Live Chats Page (`LiveChats.tsx`)

- Agent labels remain the same (Router, Catalog, Resolution, Policy, DB, Ticketing)
- Update any hardcoded e-commerce references in the chat display

---

## 8. Phase 6: Configuration & Cleanup

### 8.1 Package & Directory Names

**Option A (Recommended for speed):** Keep directory name `eatiron/`, just update package.json name and all internal references.

**Option B (If time permits):** Rename directory:
```bash
mv eatiron/ staynest/
```
Then update:
- `pnpm-workspace.yaml`
- Root `package.json` scripts
- All import paths referencing `eatiron/`

### 8.2 Backend Configuration

**File:** `backend/app/main.py`
```python
app = FastAPI(title="StayNest API", version="1.0.0")
```

**File:** `backend/app/config.py`
- CORS origins: Ensure `localhost:5173` (Vite default) is still allowed
- No other changes needed

### 8.3 Chat Widget

**File:** `firstline-chat-widget/src/ChatWindow.tsx`
- Title can remain "FirstLine" (it's the support tool brand, not the PG brand)
- Update welcome message if it references EatIron

### 8.4 Environment Variables

**File:** `backend/.env`
- No changes needed (DATABASE_URL, OPENROUTER_API_KEY remain valid)

---

## 9. Execution Order & Timeline

| Step | Phase | Time Est. | Dependencies | Description |
|------|-------|-----------|--------------|-------------|
| 1 | 1 | 2h | None | Write new Alembic migration, update models (`room.py`, `booking.py`, `ticket.py`) |
| 2 | 2 | 1.5h | Step 1 | Write all 6 seed data JSON files, update `run_seed.py` |
| 3 | 3 | 1h | Step 1 | Update `shared/src/index.ts` types and interfaces |
| 4 | 3 | 2h | Step 3 | Update backend APIs (`rooms.py`, `bookings.py`, `tickets.py`), update imports |
| 5 | 3 | 1.5h | Step 4 | Update AI agents (`ai_service.py`, `signatures.py`, `vision.py`, `db_tools.py`) |
| 6 | 4 | 3h | Step 3 | Rebrand and refactor `eatiron/` frontend (all pages, components, hooks) |
| 7 | 5 | 1.5h | Step 3 | Update `tms/` pages (Tickets, TicketDetail, Knowledge) |
| 8 | 6 | 0.5h | Step 6,7 | Update config, package.json, cleanup imports |
| 9 | — | 1h | All | Integration testing: run backend + frontend, verify flows |
| **Total** | | **~12h** | | **1.5 days of focused work** |

### Recommended Day Split

**Day 1 (Backend):**
- Steps 1–5 (Models, Seed Data, Shared Types, APIs, AI Agents)
- Test backend independently with curl/postman

**Day 2 (Frontend):**
- Steps 6–8 (Storefront rebrand, TMS updates, config cleanup)
- Step 9 (Full integration test)

---

## 10. Risk Items & Mitigation

| Risk | Impact | Likelihood | Mitigation |
|------|--------|-----------|------------|
| **Alembic migration failure** | High | Medium | Since it's a demo, use `alembic downgrade base && alembic upgrade head` approach. Keep `001_initial.py` as backup. |
| **DSPy agent behavior degradation** | High | Medium | Update all docstrings carefully. Run a few manual chat tests after migration to verify agent routing. |
| **RAG embeddings stale** | Medium | Low | Re-run `POST /api/knowledge/reindex` after seeding new knowledge base. |
| **Frontend TypeScript type errors** | Medium | High | Update `shared/src/index.ts` first. Then fix frontend type errors systematically. |
| **Socket.IO event breakage** | Low | Low | Event names are domain-agnostic. Only verify if frontend still connects correctly. |
| **Tauri desktop app build issues** | Medium | Low | Ensure `pnpm -r build` passes after shared type changes. |
| **Seed data inconsistency** | Medium | Medium | Validate all foreign key references in seed data (customer IDs, room type IDs, booking IDs). |

---

## 11. Rollback Plan

If the migration needs to be reverted:

1. **Database:**
   ```bash
   cd backend
   alembic downgrade base
   git checkout -- alembic/versions/001_initial.py
   alembic upgrade head
   ```

2. **Seed Data:**
   ```bash
   git checkout -- backend/seed/
   .venv/bin/python -m seed.run_seed
   ```

3. **Code:**
   ```bash
   git checkout -- backend/app/models/
   git checkout -- backend/app/schemas/
   git checkout -- backend/app/api/
   git checkout -- backend/app/agents/
   git checkout -- backend/app/services/
   git checkout -- shared/src/index.ts
   git checkout -- eatiron/
   git checkout -- tms/
   ```

**Prerequisite:** Commit the current working state to a branch before starting migration:
```bash
git checkout -b migration/staynest-pg
git add -A && git commit -m "Pre-migration checkpoint: EatIron e-commerce"
```

---

## 12. Post-Migration Checklist

### Backend Verification
- [ ] `alembic upgrade head` runs without errors
- [ ] `.venv/bin/python -m seed.run_seed` populates data correctly
- [ ] `GET /api/rooms` returns 6 room types with correct fields
- [ ] `GET /api/bookings` returns 11 bookings with correct fields
- [ ] `POST /api/bookings` creates a new booking with `SN-2026-XXXX` number
- [ ] `GET /api/tickets` shows PG-specific categories
- [ ] Chat widget connects and agents respond with StayNest context
- [ ] `POST /api/knowledge/reindex` rebuilds embeddings
- [ ] RAG search returns property/room results

### Frontend Verification
- [ ] `eatiron/` (or `staynest/`) loads at `localhost:5173` with StayNest branding
- [ ] Landing page shows PG messaging
- [ ] Rooms page lists all room types with filters
- [ ] Room detail page shows amenities, rent, deposit
- [ ] Booking flow: select room → pick check-in date → confirm → booking number shown
- [ ] TMS app (`tms/`) shows correct ticket categories
- [ ] Ticket detail shows booking details sidebar
- [ ] Knowledge page allows adding room types with PG fields
- [ ] Chat widget in TMS shows correct agent info

### Integration Verification
- [ ] End-to-end: Tenant visits StayNest site → browses rooms → books a room → sees booking confirmation
- [ ] Support: Tenant raises a maintenance ticket → appears in TMS → agent resolves with StayNest context
- [ ] AI chat: Tenant asks "Do you have Wi-Fi?" → Catalog agent responds with room amenities
- [ ] AI chat: Tenant says "My AC is not working" → Ticket created as "maintenance" category

---

## Appendix A: File Rename Map

| Old File Path | New File Path | Notes |
|--------------|---------------|-------|
| `backend/app/models/product.py` | `backend/app/models/room.py` | Model renamed to `RoomType` |
| `backend/app/models/order.py` | `backend/app/models/booking.py` | Model renamed to `Booking` |
| `backend/app/schemas/product.py` | `backend/app/schemas/room.py` | Schema renamed |
| `backend/app/schemas/order.py` | `backend/app/schemas/booking.py` | Schema renamed |
| `backend/app/api/products.py` | `backend/app/api/rooms.py` | Router renamed |
| `backend/app/api/orders.py` | `backend/app/api/bookings.py` | Router renamed |
| `backend/seed/products.json` | `backend/seed/room_types.json` | Seed data |
| `backend/seed/customers_orders.json` | `backend/seed/customers_bookings.json` | Seed data |
| `backend/seed/product_knowledge.json` | `backend/seed/property_knowledge.json` | Seed data |

## Appendix B: New Database Schema (Summary)

```
customers (unchanged)
  ├── id (PK, UUID)
  ├── name, email, phone
  └── created_at

room_types (replaces products)
  ├── id (PK, UUID)
  ├── name, description
  ├── property_name, property_address
  ├── room_category (single|double|shared|studio)
  ├── monthly_rent, security_deposit
  ├── capacity, amenities (JSONB)
  ├── furnishing_type, floor_area_sqft, available_from
  ├── image_url, available
  └── created_at

bookings (replaces orders)
  ├── id (PK, UUID)
  ├── booking_number (unique)
  ├── customer_id (FK)
  ├── room_type_id (FK)
  ├── status (confirmed|active|completed|cancelled)
  ├── monthly_rent, security_deposit, total
  ├── check_in_date, check_out_date
  └── created_at

tickets (modified)
  ├── id (PK, UUID)
  ├── customer_id (FK)
  ├── booking_id (FK) [was order_id]
  ├── category (maintenance|food_quality|booking_issue|payment|amenity|other)
  ├── title, description
  ├── status
  └── created_at, updated_at

chat_sessions (unchanged)
messages (unchanged)
knowledge_base (modified category enum)
```

---

*Document prepared for the StayNest PG demo. Execute phases in order, test at each checkpoint.*
