# 🧭 Lalibela Wonders Tours — System Design Document (v1)

> **Superseded** by the [architecture decisions](../architecture/decisions/README.md) and the [implementation plan](../implementation-plan.md). Kept for history only.

## 🎯 Objective

Build a **high-performance, SEO-optimized, multilingual static travel website** for *Lalibela Wonders Tours* using:

* **Next.js (App Router)**
* **TailwindCSS**
* **shadcn/ui**
* **Framer Motion (for premium animations)**
* **Static JSON content (multi-language)**

Primary goals:

* Convert international tourists
* Rank on search engines + AI search
* Be scalable into a full booking platform later

---

# 🏗️ 1. System Architecture Overview

### Architecture Style:

> **Static-first + Modular Feature-Based + Content-Driven**

```txt
Frontend (Next.js SSG)
        ↓
JSON Content Layer (Multi-language)
        ↓
API Routes (Email / Booking)
        ↓
External Services (Email, Analytics, SEO)
```

---

# 📁 2. Project Structure (STRICT STANDARD)

```bash
/app
  /(marketing)
    page.tsx                  # Home
    /tours
      page.tsx
      [slug]/page.tsx
    /destinations
      page.tsx
      [slug]/page.tsx
    /about/page.tsx
    /contact/page.tsx
    /book/page.tsx

  /api
    /book/route.ts            # Booking email endpoint
    /contact/route.ts

/components
  /ui                         # shadcn base components
  /shared                     # Navbar, Footer, Container
  /sections                   # Hero, CTA, Testimonials
  /cards                      # TourCard, DestinationCard

/features
  /tours
    TourCard.tsx
    TourDetails.tsx
    tours.service.ts

  /destinations
    DestinationCard.tsx
    DestinationDetails.tsx
    destinations.service.ts

  /booking
    BookingForm.tsx
    booking.service.ts

  /contact
    ContactForm.tsx

/content
  /en
    tours.json
    destinations.json
    home.json
    common.json
  /de
  /fr

/lib
  seo.ts
  i18n.ts
  email.ts
  utils.ts

/styles
  globals.css
```

---

# 🌍 3. Multi-Language System (i18n)

## Supported Languages:

* English (default)
* German
* French

## Strategy:

* JSON-based per locale
* URL-based routing:

```txt
/en/tours
/de/tours
/fr/tours
```

## Rule:

> NEVER hardcode text in components

---

# 📦 4. Content Design Standards

## Tours JSON Structure

```json
{
  "slug": "lalibela-churches",
  "title": "...",
  "description": "...",
  "duration": "...",
  "price": "...",
  "destination": "lalibela",
  "highlights": [],
  "itinerary": [],
  "images": []
}
```

---

## Destinations JSON Structure

```json
{
  "slug": "lalibela",
  "name": "...",
  "description": "...",
  "highlights": [],
  "bestTime": "...",
  "images": []
}
```

---

## Key Rule:

* Use **slug as primary identifier**
* Cross-link via slug (NOT name)

---

# 🎨 5. Design System (Centralized)

## Tailwind Config

```ts
colors: {
  primary: "#6B4F3A",
  secondary: "#E8D9C5",
  accent: "#C9A646",
  dark: "#1A1A1A",
  white: "#FFFFFF"
}
```

## Rules:

* No inline colors
* Always use design tokens
* Consistent spacing scale

---

# 🧱 6. Core Features

## 6.1 Tours

* Listing page
* Detail page
* Linked to destinations

---

## 6.2 Destinations

* Listing page
* SEO-focused detail page
* Linked to tours

---

## 6.3 Booking System (v1)

### Flow:

```txt
User → Form → API Route → Email Sent
```

### Fields:

* Name
* Email
* Phone
* Tour/Destination
* Date
* Travelers
* Message

---

## 6.4 Contact System

* Simple inquiry form
* Email delivery

---

# ⚙️ 7. Backend (Minimal API Layer)

## Booking Endpoint

```ts
POST /api/book
```

## Responsibilities:

* Validate input
* Send email
* Return success

---

## Email Service:

* Resend (recommended)

---

# 🔍 8. SEO Strategy (CRITICAL)

## 8.1 Metadata

Each page MUST define:

* title
* description
* keywords

---

## 8.2 Structured Data (JSON-LD)

### Tour:

```json
{
  "@type": "TouristTrip"
}
```

### Destination:

```json
{
  "@type": "TouristDestination"
}
```

---

## 8.3 Internal Linking

MANDATORY:

* Tour → Destination
* Destination → Tours
* All → Contact / Book

---

## 8.4 Content Strategy

Each page includes:

* FAQ section
* Clear headings (H1–H3)
* Natural language

---

# 🤖 9. AI Search Optimization

To rank in AI tools:

### MUST:

* Structured content
* FAQ blocks
* Clear answers

### Example:

```txt
Q: What is Lalibela known for?
A: Lalibela is famous for its rock-hewn churches...
```

---

# 📱 10. UI/UX Guidelines (Travel Industry)

Inspired by platforms like Tripadvisor

## Principles:

* Visual-first design
* Minimal text
* Strong CTA
* Mobile-first

---

## Required UI Components:

* Hero section
* Tour cards
* Destination cards
* Testimonials
* CTA sections
* WhatsApp floating button

# ✨ 11. Animation Strategy (Framer Motion)

To achieve a premium, state-of-the-art feel, we use **Framer Motion** for all interactive elements.

## Guidelines:

1. **Section Entrances**:
   - Use `opacity` and `y` (vertical) transitions.
   - Smooth slide-up from 30px with 0.8s duration.
2. **Interactive Cards**:
   - Hover effects: Subtle `scale` (1.05) and `shadow` enhancement.
   - Transition durations should be fast (0.3s) for responsiveness.
3. **Staggered Lists**:
   - When displaying multiple cards (tours/destinations), stagger their entry to create a flow.
4. **Hero Impact**:
   - High-impact entry for the H1 (larger movement, longer duration).
   - Use decorative scroll indicators with subtle opacity pulses.

---

# 🔗 12. Social Media Integration

Include:

* Instagram
* Facebook
* TikTok
* YouTube
* Google Business Profile
* Tripadvisor

---

# 🚀 13. Performance Strategy

* Static Site Generation (SSG)
* Image optimization (Next/Image)
* Lazy loading
* Minimal JS

---

# 🔐 14. Scalability Principles

## DO:

* Use feature-based structure
* Keep content external (JSON)
* Isolate business logic in `/features`

## DON'T:

* Mix UI and data logic
* Hardcode content
* Duplicate components

---

# 🧠 15. Future Expansion (v2+)

* CMS (Sanity / Strapi)
* Payment integration
* User accounts
* Admin dashboard
* Reviews system

---

# 🗺️ 16. Implementation Roadmap

## Phase 1 — Foundation (Week 1)

* Setup Next.js + Tailwind + shadcn
* Configure project structure
* Setup design system
* Create JSON content

---

## Phase 2 — Core Pages (Week 2)

* Home page
* Tours (list + detail)
* Destinations (list + detail)

---

## Phase 3 — Booking System (Week 3)

* Booking form UI
* API route
* Email integration

---

## Phase 4 — SEO & AI Optimization (Week 4)

* Metadata
* Structured data
* FAQ sections
* Internal linking

---

## Phase 5 — Polish & Launch (Week 5)

* Mobile optimization
* Performance tuning
* Social integration
* Deploy (Vercel)

---

# 🧾 16. Final Guiding Principles

1. **Clarity over complexity**
2. **Speed = conversion**
3. **Content drives SEO**
4. **Structure enables scale**
5. **Every page must lead to booking**
