## Agentic AI Project Requirements — with Production AI Execution Prompts
Format Protocol: The original project specifications remain completely intact. Directly beneath each core module, a highly context-optimized 🤖 Prompt is provided in English.

Execution Directives: Each prompt is architected as an absolute, self-contained implementation sequence. They provide explicit technical constraints (Next.js 16 App Router, Node.js + Express, Native MongoDB Driver, and Frontend-driven Better Auth), definitive edge-case error metrics, and structured input/output declarations. Copy and pass these prompts sequentially (from Module 1 to 13) directly into your AI coding agent (Cursor, Claude Code, or Copilot) for zero-ambiguity, production-grade source code generation.


---
Context: I have already initialized a full-stack monorepo project named "ZenithMind AI" (a premium cognitive health, stress management, and mental burnout tracker platform). The workspace contains two base directories: `frontend/` and `backend/`.

Current Tech Stack:
- Frontend: Next.js 16 (App Router), TypeScript, Tailwind CSS, TanStack Query, and React Hook Form.
- Backend: Node.js, Express.js, and TypeScript.
- Database: Native MongoDB Driver ('mongodb' package) — STRICTLY NO MONGOOSE.
- Authentication: Better Auth (Session & Token validation) — NO CUSTOM JWT.

Task: Write the configuration files, strict TypeScript boilerplates, and setup commands to complete the integration of these ecosystem packages. Do not write feature or business logic yet.

Detailed Specifications:

1. Frontend Configuration & Setup (`frontend/`):
   - Package Additions: Ensure `react-hook-form`, `react-hot-toast`, `framer-motion`, `@tanstack/react-query`, and `lucide-react` are installed.
   - Configuration: Provide a strict `tsconfig.json` (no implicit any, strict null checks) and Next.js 16 compliant `.eslintrc.json`.
   - Environment Setup: Create a `.env.example` file containing:
     `NEXT_PUBLIC_API_URL=http://localhost:5000/api`
     `NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000`
   - Initial Layout: Update the root layout to wrap components with the React Hot Toast `<Toaster />` container and setup a global TanStack Query `QueryClientProvider`.

2. Backend Configuration & Setup (`backend/`):
   - Package Additions: Install `mongodb` (Native Driver), `better-auth`, `cors`, `dotenv`, and `morgan`. Include dev-dependencies (`ts-node-dev`, `@types/express`, `@types/cors`, `@types/morgan`).
   - Configuration: Provide a strict server-side `tsconfig.json` targeting ES2022 that outputs to a `dist/` folder.
   - Environment Setup: Create a `.env.example` file containing:
     `PORT=5000`, `MONGO_URI=mongodb://localhost:27017/zenithmind`, `BETTER_AUTH_SECRET=your_better_auth_secret_key`, `BETTER_AUTH_URL=http://localhost:5000`
   - Database Connection Utility: Create a type-safe database connection singleton in `src/config/db.ts` using `MongoClient`. It must expose a function to access the current database instance (`db()`).
   - Core Entry Point: A modular `src/app.ts` and `src/server.ts` setup that connects to MongoDB on startup, initializes standard middlewares (`cors`, `express.json`, `morgan`), handles global errors, and exposes a `/api/health` validation route.

3. Execution Plan:
   - Provide the exact terminal commands to install these specific remaining packages inside both the `frontend/` and `backend/` directories, along with the npm scripts needed to spin both servers.

Output: Provide the strict configuration code blocks and setup script commands sequentially. Absolutely NO placeholder text or loose markdown conversation.
```

---

## 1. Technology Stack

Build a complete, production-ready Full Stack Agentic AI Application using modern web technologies and Large Language Models (LLMs).

Frontend Stack:
- Next.js
- TypeScript (mandatory)
- Tailwind CSS
- TanStack Query 
- Recharts 
- React Hook Form
- React Hot Tast
- Beeter Auth

Backend Stack:
- Node.js
- Express.js
- TypeScript
- MongoDB
- Better Auth

AI Integration —  LLM provider:
- Gemini
**🤖 Prompt:**
```
Context: Frontend = Next.js + TypeScript + Tailwind CSS + TanStack Query + Recharts. Backend = Node.js + Express.js + TypeScript + MongoDB + Beeter auth. AI provider = Gemini (or OpenAI — I will provide the API key in .env as GEMINI_API_KEY).

Task: Install and wire up the core libraries in each project so they are ready to use, but don't build features yet:
- frontend: @tanstack/react-query (with a QueryClientProvider wrapper in the root layout), recharts, axios, react-hook-form, zod, lucide-react
- backend: express, cors, dotenv, mongodb, nodemainler @google/generative-ai (Gemini SDK)

Output: show me the final package.json dependency lists for both projects, and the root layout.tsx snippet where TanStack Query provider is wired up. Keep the response concise — code only, minimal explanation.
```

---

## 2. Global UI & Design Rules

- Use a maximum of 3 primary colors (+ optional neutral color).
- Maintain consistent layout, spacing, and alignment throughout the project.
- All cards and components must have the same size, border radius, and visual style.
- Fully responsive for mobile, tablet, and desktop.
- No placeholder or dummy content allowed.

**🤖 Prompt:**
```
Context: Next.js + TypeScript + Tailwind CSS project. This app is "[ZenithMind AI]".

Task: Define the global design system.
1. In tailwind.config.ts, add exactly these colors under theme.extend.colors: primary (#1e293b), secondary (#10b981), accent (#6366f1), neutral (#f8fafc). Do not introduce any other color in the whole project — enforce this rule strictly in every component you generate from now on.
2. Define a reusable spacing convention: page container = "px-4 md:px-8 lg:px-16", section vertical spacing = "py-12 md:py-20". Use these exact classes in every section/page component going forward.
3. Create these shared, strictly-typed components in src/components/ui/: Button.tsx (variants: primary/secondary/outline/ghost), Card.tsx, Skeleton.tsx, Badge.tsx, Modal.tsx, Input.tsx, Textarea.tsx, Select.tsx. All must share the same border-radius (rounded-xl) and shadow style (shadow-sm hover:shadow-md).
4. Test responsiveness at 375px (mobile), 768px (tablet), 1280px (desktop) breakpoints for every component you build in this project — mobile-first Tailwind classes only.
5. Never use lorem ipsum, "Sample Title", or placeholder images — always use realistic content relevant to "[ZenithMind AI]".

Output: the tailwind.config.ts colors block, and the 8 component files listed above.


---

## 3. Home / Landing Page

### Navbar
- Full-width background.
- Minimum 3 routes (logged out).
- Minimum 5 routes (logged in).
- Sticky or fixed position.
- Fully responsive.

**🤖 Prompt:**
```
Context: Next.js App Router project "ZenithMind AI". The design system uses Tailwind CSS (primary, secondary, accent, and neutral colors already configured). Auth state is derived from a custom React Hook/Context named 'AuthContext' (provides { user, logout } where 'user' object contains { name, email, role, imageUrl }).

Task: Build a fully production-ready, highly clean, and type-safe Next.js layout component: `src/components/shared/Navbar.tsx`.

Strict Specifications:
1. Layout & Styling: Full-width, 'sticky top-0 z-50', using a clean neutral background with a subtle backdrop blur and bottom border.
2. Logged-Out Routes (Exactly 3):
   - Home ('/')
   - Explore Kits ('/explore')
   - Login ('/login') [Presented as a prominent Call-to-Action / Active Button]
3. Logged-In Routes (Exactly 5 Unique & Non-Repetitive Routes):
   - Home ('/')
   - Explore Kits ('/explore')
   - Dashboard ('/dashboard') [The core gateway for user/admin workspace]
   - About Us ('/about') [Assignment Extra Page 1]
   - Support ('/support') [Assignment Extra Page 2]
4. Dynamic User State Handling:
   - When logged in, hide the Login CTA and display a global User Profile Avatar Dropdown containing link to 'Profile' and a 'Logout' button.
5. Responsiveness:
   - Below 768px (Mobile/Tablet), replace horizontal desktop links with a functional Hamburger Menu icon that triggers a clean mobile drawer containing the respective routes.
6. UX Enhancement:
   - Use Next.js 'usePathname()' to detect and visibly highlight the active route based on the global theme colors.

Output: Provide the complete, clean, well-commented TypeScript implementation of Navbar.tsx only. No markdown formatting inside code blocks, no dummy placeholders.
```


### Hero Section
- Height limited to 60–70% of the screen.
- Interactive elements (slider, animation, CTA).
- Clear visual flow to the next section.

**🤖 Prompt:**
```
Context: Next.js App Router project "ZenithMind AI". Design system already defined (Tailwind configured with primary/accent/neutral colors, custom Button components exist in src/components/ui/). Framer Motion and Lucide React are installed.

Task: Build src/components/home/Hero.tsx using TypeScript.
- Section height: Exactly h-[65vh] (flex layout, content vertically and horizontally centered).
- Headline & Subheadline: Write a real, impactful headline describing "ZenithMind AI" as a premium cognitive health & burnout tracker platform (NO placeholder / lorem ipsum text).
- Animation: Animate the headline and subheadline on mount using Framer Motion (fade-in + 20px upward slide).
- Functional Search Input: Add a clean search input inside the hero. On submit (Enter key or search icon click), navigate to '/explore?search={query}' using Next.js 'useRouter()'.
- Call to Action: Add one primary CTA button ("Explore Wellness Kits") that links to '/explore'.
- Visual Flow Indicator: At the bottom of the hero, add a bouncing down-arrow icon (using Lucide-react) that smooth-scrolls to the next section (id="features") upon clicking.
- Background: A polished, subtle gradient using only configured primary and accent colors. No external stock images or high-contrast distracting elements.

Output: Provide the complete, type-safe Hero.tsx file only. No explanations outside the code block.
```

### Sections
Minimum 7 meaningful sections. Examples include Features, Services, Categories, Highlights, Statistics, Testimonials, Blogs, Newsletter, FAQ, Call to Action, etc.

Note: These are just examples; you are free to design your own sections based on project context and ideas.

**🤖 Prompt:**
```
Context: Next.js App Router project "ZenithMind AI". Hero section already exists at the top of the home page. Design system tokens (primary, secondary, accent, neutral) are configured in Tailwind CSS. Shared spacing convention must be strictly followed: container spacing (px-4 md:px-8 lg:px-16) and vertical section spacing (py-12 md:py-20). Framer Motion and Lucide React are available.

Task: Build the following 8 standalone home page section components inside `src/components/home/` using clean, type-safe TypeScript. Write REAL, impactful mental health, burnout tracking, and AI-SaaS business copy (Strictly NO placeholder / lorem ipsum text). Then, provide the updated main `src/app/page.tsx` file combining them in order.

Detailed Specifications:
1. Features.tsx — id="features". Render a responsive grid showing 3-4 core features (e.g., Real-time Burnout Index, AI Therapist Chat, Smart Wearable Data Sync) using Lucide Icons + Title + 1-sentence description.
2. Categories.tsx — A clean card grid representing categories (e.g., Stress Relief, Sleep Optimization, Executive Recovery, Focus Boost). Each card must programmatically link to '/explore?category={slug}'.
3. FeaturedItems.tsx — Accepts an `items` prop typed against a shared `IWellnessItem[]` interface (built previously). Render up to 4 items in a 4-column grid layout for desktop. Show a clean empty/loading skeleton state if no items are passed.
4. Stats.tsx — Display 3-4 key platform metrics (e.g., Active Minds Tracked, Burnout Reduced %, Certified Therapists Joined). Must implement a clean 'useIntersectionObserver' pattern to trigger an animated number count-up effect from 0 to target value when scrolled into view.
5. Testimonials.tsx — Render 3-4 realistic user/corporate testimonials in a beautiful grid or horizontal-swipe track. Include Mock Avatar, User Name, Corporate Role (e.g., Tech Lead, HR Director), Star Rating, and a short text review.
6. AIHighlight.tsx — A high-converting split-row or callout box previewing the two major Agentic AI capabilities: AI Conversational Guide & File Data Analyzer. Include a prominent primary CTA button ("Launch AI Space") linking to '/dashboard'.
7. FAQ.tsx — An accessible Accordion structure containing 5-6 realistic questions about "ZenithMind AI" data privacy, AI reliability, and doctor participation. Implement custom state toggle ensuring only one accordion item expands at a time with smooth transition.
8. Newsletter.tsx — Features a sleek email input and a "Join ZenithCircle" subscription button. Must handle internal React state for form submission status ('idle' | 'loading' | 'success' | 'error'), mocking a POST request to '/api/newsletter'.

Output Order: Provide the fully functional, isolated code implementations for all 8 files sequentially, followed by the complete `src/app/page.tsx` showing the correct rendering stack layout. No external markdown conversation or usage guides.
```
----


### Footer
- Fully functional footer.
- Working links only.
- Contact information and social links included.

**🤖 Prompt:**
```
Context: Next.js App Router project "ZenithMind AI" (Current Year: 2026). The global layout layout.tsx exists. Design system design tokens (primary, secondary, accent, neutral) are pre-configured in Tailwind CSS. Lucide React is available for icons. Spacing guidelines (px-4 md:px-8 lg:px-16, py-12) must be applied.

Task: Build a fully functional, production-ready `src/components/shared/Footer.tsx` using type-safe TypeScript. Write REAL, project-specific information (Strictly NO placeholder hashtags "#" or lorem ipsum text). Then, show how to import and wrap it inside the root `src/app/layout.tsx` file.

Detailed Specifications:
1. Layout Structure: Implement a full-width background using the configured neutral color. The upper part must feature a 4-column responsive grid layout (grid-cols-1 md:grid-cols-2 lg:grid-cols-4) with consistent spacing.
2. Grid Columns Breakdown:
   - Column 1 (Brand Info): Present the "ZenithMind AI" logo/typography with a powerful one-sentence description about cognitive health management and burnout tracking.
   - Column 2 (Quick Links): Provide active Next.js <Link> tags to actual project routes: Home ('/'), Explore ('/explore'), About Us ('/about'), and Support ('/support').
   - Column 3 (Categories): Include direct links filtering the workspace: Stress Relief, Sleep Optimization, Executive Recovery, and Focus Boost, programmatically routing to '/explore?category={slug}'.
   - Column 4 (Contact & Socials): Display realistic support email, helpline number, and corporate office address. Below this, line up 4 fully functional social media icons (Facebook, X, LinkedIn, Instagram via lucide-react), each wrapping a valid external anchor href pointing to active landing pages.
3. Bottom Compliance Bar: Add a subtle divider line followed by a row showing: "© 2026 ZenithMind AI. All rights reserved." flanked by active links leading to '/privacy-policy' and '/terms-of-service'.

Output Order: Provide the complete, isolated implementation of Footer.tsx first, followed by the updated `src/app/layout.tsx` hierarchy showing exactly where the footer component injects relative to the {children} wrapper. Do not include loose explanation markdown outside the code block blocks.
```
---

## 4. Core Listing / Card Section

Each card must include: Image, Title, Short description, Meta info (price, date, rating, location, etc.), "View Details" button

Card Rules:
- Same height and width
- Same border radius and layout
- Desktop view: 4 cards per row
- Skeleton loader while data is loading

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Global style variables (primary, accent, neutral) are configured via Tailwind CSS. The dataset originates from Native MongoDB, meaning the unique identifier is '_id' (string format on frontend). Lucide React icons are available.

Task: Build the foundational listing cards and skeleton components using clean, type-safe TypeScript.

Detailed Specifications:

1. src/types/item.ts:
   - Export a strict TypeScript interface `IWellnessItem` representing the product schema: 
     { _id: string; title: string; imageUrl: string; shortDescription: string; price: number; date: string; rating: number; location: string; category: string; }

2. src/components/ui/ItemCard.tsx:
   - Design: An elegant, clickable card wrapper. Use a flexible flexbox layout (`h-full flex flex-col justify-between`) inside the card container to enforce the exact same total height across a row regardless of uneven text length.
   - Core Anatomy: 
     * Top: Fixed-ratio image framework (`aspect-[4/3] w-full object-cover rounded-t-xl`).
     * Body: Title (`font-semibold text-lg line-clamp-1`), Short Description (`text-sm text-neutral-500 line-clamp-2`).
     * Meta Row: A structured row using small Lucide Icons (e.g., DollarSign, Calendar, Star, MapPin) mapping price, date, rating, and location horizontally.
     * Footer/CTA: A full-width "View Details" Next.js `<Link>` leading directly to the public path `/explore/${item._id}` or `/items/${item._id}` customized with our brand button styles.

3. src/components/ui/CardSkeleton.tsx:
   - Provide a skeleton loading fallback component duplicating the EXACT dimensional matrix, aspect ratio, border-radius, and flex layout of `ItemCard.tsx`. Utilize Tailwind's `animate-pulse bg-neutral-200` to render high-fidelity shimmer blocks for loading state transitions.

4. Layout Guidelines for Parent Grid Implementation:
   - Define a responsive 4-column desktop responsive viewport grid: `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6`. Include a conditional loop logic demonstrating how 8 sequential instances of `CardSkeleton` replace the content track when `isLoading` is evaluated as true.

Output: Provide the complete file contents for `item.ts`, `ItemCard.tsx`, and `CardSkeleton.tsx` sequentially. No conversational fluff or partial implementations.
```
---

## 5. Details Page

- Publicly accessible
- Multiple images or media (if applicable).
- Separate sections:
  - Description / Overview
  - Key information / Specifications
  - Reviews / Ratings (if applicable).
  - Related items (if applicable).

**🤖 Prompt:**
```
Context: Same project "[PROJECT_NAME]". Item interface already defined in src/types/item.ts. ItemCard component exists. Backend has (or will have) GET /api/items/:id returning { item, relatedItems }.

Task: Build src/app/items/[id]/page.tsx — publicly accessible, no auth check.
- Fetch data with TanStack Query (useQuery) calling GET /api/items/:id via axios.
- If item has multiple images, show a gallery: one large main image + a thumbnail row below that swaps the main image on click.
- Render exactly 4 clearly separated sections with headings:
  1. Overview — title, category badge, price/date, full description
  2. Key Information / Specifications — a key-value grid or table (e.g. category, location, availability — adapt fields to "[PROJECT_NAME]")
  3. Reviews / Ratings — average star rating summary at top, then a list of individual review cards (name, rating, comment, date)
  4. Related Items — render relatedItems using the existing ItemCard component in a horizontal-scroll row or 4-column grid
- Show a full-page skeleton while loading, and a friendly "Item not found" state on 404.

Also build the backend endpoint GET /api/items/:id in src/controllers/item.controller.ts: fetch the item by id, then fetch up to 4 other items with the same category (excluding itself), return { item, relatedItems }.

Output: page.tsx and the controller function (plus its route registration).
```

---

## 6. Listing / Explore Page

- Search bar
- Filtering must be implemented using at least 2 fields (e.g., category, price, rating, date, location).
- Sorting options
- Pagination or infinite scroll
- Fully functional filtering

**🤖 Prompt:**
```
Context: Same project "[PROJECT_NAME]". ItemCard + CardSkeleton exist. Backend Item model has fields: title, category, price, rating, date, location.

Task, Backend first — GET /api/items in src/controllers/item.controller.ts:
- Read query params: search, category, minPrice, maxPrice, sort (one of "newest" | "price_asc" | "price_desc" | "rating"), page (default 1), limit (default 12).
- Build a MongoDB filter: search → $regex on title (case-insensitive); category → exact match if provided; price → $gte/$lte between minPrice/maxPrice if provided.
- Apply .sort() based on the sort param, then .skip((page-1)*limit).limit(limit).
- Return { data, totalCount, totalPages, currentPage }.

Task, Frontend — src/app/explore/page.tsx:
- Search input, debounced 400ms, synced to the URL as ?search=.
- Two filter controls: Category <select>, Price Range (min/max number inputs) — both synced to the URL (?category=&minPrice=&maxPrice=).
- Sort <select> with the 4 options above, synced to the URL as ?sort=.
- Pagination: numbered page buttons + prev/next, synced to ?page=. (If you prefer infinite scroll instead, use TanStack Query's useInfiniteQuery with an IntersectionObserver sentinel — pick one approach, don't mix both.)
- All the above must combine into a single GET /api/items request via TanStack Query's useQuery, re-fetching whenever any filter/search/sort/page value changes.
- Render results using ItemCard in the same grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 layout; show CardSkeleton x8 while loading; show an empty state ("No items found matching your filters") when data is [].

Output: the controller function + route, and the complete explore/page.tsx.
```

---

## 7. Authentication System

- Login and Registration pages
- Proper validation and error handling
- Demo login button (auto-fill credentials required)
- Social login (Google Required)
- Clean and professional UI

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Full user session generation and lifecycle management are handled strictly on the Frontend via Better Auth client hooks. The Backend uses Node.js + Express and communicates via the Native MongoDB Driver ('mongodb') to securely read user sessions and roles.

Task, Backend (`backend/`):
1. Database Schema Alignment: Ensure the native MongoDB database contains standard collections ('user', 'session', 'account') auto-managed by the frontend Better Auth pipeline. 
2. Session Resolution Logic: Create a lightweight, type-safe middleware `src/middlewares/auth.middleware.ts`. This middleware must extract the session token from incoming headers/cookies, run a swift native `.findOne()` query against the 'session' and 'user' collections, and attach the resolved user document (including their role) to the Express `req.user` object.
3. Admin Seeding Script (`src/scripts/seedDemoUser.ts`): Write a strict native MongoDB script that injects a credential-safe Demo Admin user (`demo@zenithmind.ai` with a hashed password and `role: "admin"`) directly into the 'user' collection if it doesn't already exist.

Task, Frontend (`frontend/`):
1. Route Interface (`login/page.tsx` & `register/page.tsx`): Build responsive interfaces using React Hook Form + Zod. Support full client-side input validations (email validation, password strength constraints, and mismatch safety). Show native error status banners for unauthorized attempts near the top of the form layout.
2. Try Demo Admin Mode: Integrate a visible "Try Demo Admin Account" action triggers. Clicking this must programmatically inject the static email `demo@zenithmind.ai` and password `DemoAdmin2026!` directly into the React Hook Form states without auto-submitting the request.
3. Google OAuth Flow: Wire up a "Continue with Google" button calling Better Auth's standard client method `signIn.social({ provider: "google" })` to offload authentication handling completely from the custom backend.
4. Auth Context Framework (`src/context/AuthContext.tsx`): Expose global properties via custom React hooks (`useSession()` wrapper): `{ user, session, isLoading, logout }`. Trigger routing redirections to `/dashboard` instantly once a valid session state is verified.

Output: Provide the backend native token verification middleware, the native seeding script, the frontend global AuthContext.tsx, and both clean page.tsx components. No narrative commentary outside the code blocks.
```
---

## 8. Protected Page: Add Items (/items/add) [x]

- Only accessible when logged in; redirect others to /login
- Form fields:
  - Title
  - Short description
  - Full description
  - Price/date/priority/relevant field
  - Imgbb image URL
- Buttons: Submit (add)

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Full user session tracking is driven entirely by Better Auth. Backend uses Native MongoDB Driver ('mongodb'). Image uploads must be handled by uploading directly to the ImgBB API from the frontend, then saving the secure hosting URL string into the database.

Task, Frontend — `src/app/items/add/page.tsx`:
1. Route Guarding: Protect this view layout. On component mount, if the Better Auth `status` evaluation finishes and indicates no active session (`!session`), execute an immediate `router.push('/login')` redirection block.
2. Form Integration: Architect a robust form structure utilizing React Hook Form coupled with Zod validation bindings.
   - Input Fields: 
     * title: String, mandatory, max 100 chars.
     * shortDescription: String, mandatory, max 200 chars.
     * fullDescription: String, mandatory.
     * price: Number, mandatory, positive.
     * category: Select drop-down options matching project scopes.
     * image: File input field (accepts image files only).
3. Image Upload Pipeline (ImgBB): Before dispatching the form to our backend, intercept the submission. Extract the image file from the input, wrap it inside a FormData object, and POST it to the ImgBB API using the key from `process.env.NEXT_PUBLIC_IMGBB_API_KEY`. Extract the resulting `data.url` secure image string.
4. Interaction Layer: Submit an HTTP POST request targeting `/api/items` via a TanStack Query mutation, passing all form string properties along with the newly fetched ImgBB image URL string. Display an active loader layout during this entire async lifecycle.
5. Feedback Routing: Trigger a professional success notification via React Hot Toast upon generation, followed by a layout route navigation redirecting straight into `/items/manage`.

Task, Backend — POST `/api/items` via Express:
1. Session Middleware: Protect this endpoint using our native `auth.middleware.ts` which decodes the frontend session cookie/headers directly against the MongoDB collection.
2. Database Operation: Perform strict server-side validation. Securely map the authenticated operator's reference database ID (`req.user._id`) into the item document structure under the `createdBy` object property field, alongside the ImgBB image URL string. Persist the schema cleanly into the native `items` collection.

Output: Provide the complete frontend `add/page.tsx` showing the ImgBB upload handler, the backend controller function, and the active Express route binding syntax sequentially. No conversational summaries.
```
---

## 9. Protected Page: Manage Items (/items/manage)

- List all products in a table/grid
- Each row/card with actions: View, Delete
- The layout should be clean, readable, and responsive

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Frontend utilizes TanStack Query for data fetching and caching. Authentication state is read via Better Auth client hooks (`useSession`). Backend is driven by Node.js + Express and Native MongoDB Driver ('mongodb'). 

Task, Backend:
1. GET `/api/items/manage`: 
   - Protect with `auth.middleware.ts` (which resolves the native session and attaches `req.user` containing `_id` and `role`).
   - Query Logic: If `req.user.role === 'admin'`, fetch ALL documents from the native `items` collection. If it is a regular user, use `.find({ createdBy: req.user._id })` to filter only their own items. Return the array.
2. DELETE `/api/items/:id`:
   - Protect with `auth.middleware.ts`.
   - Query Logic: Fetch the item from the native `items` collection using `new ObjectId(id)`. Allow deletion only if `item.createdBy.toString() === req.user._id.toString()` OR `req.user.role === 'admin'`. Otherwise, return a `403 Forbidden` status. If authorized, execute `.deleteOne()` and return a success message.

Task, Frontend — `src/app/items/manage/page.tsx`:
1. Route Guarding: Protect this view layout. On mount, if the Better Auth status resolves to unauthenticated (`!session`), redirect to `/login` via `router.push`.
2. Data Fetching: Retrieve data from GET `/api/items/manage` using TanStack Query's `useQuery`.
3. Responsive Layout Matrix:
   - Viewport Desktop (`md` and up): Render a clean Tailwind CSS HTML table containing columns: Image (ImgBB thumbnail), Title, Category, Price, and Actions.
   - Viewport Mobile/Tablet (Below `md`): Switch responsively to a clean stacked card layout displaying the same data tokens without running duplicate network fetches.
4. Action Pipeline:
   - "View" Trigger: A Next.js `<Link>` routing straight to the dynamic public view `/items/${item._id}`.
   - "Delete" Trigger: Instantiates a modular confirmation dialog modal ("Are you sure you want to delete this item?"). Upon user affirmation, invoke a TanStack Query `useMutation` hitting DELETE `/api/items/${id}`. On success, trigger `queryClient.invalidateQueries({ queryKey: ['manageItems'] })` to drop the row instantly with a React Hot Toast confirmation.
5. Empty Framework Fallback: If the returned dataset length evaluates to zero, display a clean empty-state vector or description: "No items managed yet", followed by a premium branded redirect button leading straight to `/items/add`.

Output: Provide the backend GET and DELETE controller functions with their respective Express routing attachments, followed by the complete, fully-typed `manage/page.tsx` client component. No conversational text.
```
---

## 10. Additional Pages

At least 2 additional pages, such as:
- About
- Contact
- privacy

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Frontend utilizes Tailwind CSS, React Hook Form, and Zod. Backend is driven by Node.js + Express and communicates via the Native MongoDB Driver ('mongodb') — strictly NO Mongoose models.

Task, Frontend:
Create 3 structural pages using completely real, cognitive-health-focused content (absolutely no lorem ipsum):

1. `src/app/about/page.tsx`:
   - Content: Detail the core mission and story of "ZenithMind AI" as a premium cognitive tracker. Elaborate on 3-4 structured "Why Choose Us" feature points and an elegant values matrix grid layout.
2. `src/app/contact/page.tsx`:
   - Layout: Split view layout. One side shows structured corporate attributes (support email, mock physical address, and interactive social links). The other side presents an interactive form (name, email, and message inputs).
   - Validation: Wire inputs using React Hook Form bound with Zod constraints. On submission, initiate a TanStack Query mutation executing an HTTP POST towards `/api/contact`. Trigger success or error toast feedback notices using React Hot Toast.
3. `src/app/privacy/page.tsx`:
   - Layout: A clean, well-spaced typography layout containing absolute compliance disclosures tailored strictly for "ZenithMind AI" (Sections: 1. Data Collected, 2. Cognitive Metrics Security, 3. Cookie Tracks, 4. Consent Rights).

Task, Backend:
1. Interface Definition (`src/types/contact.ts`):
   - Export a strict TypeScript interface `IContactSubmission` modeling the entity: `{ name: string; email: string; message: string; createdAt: Date; }`
2. Controller & Route (`src/controllers/contact.controller.ts`):
   - Write a protected or public POST handler. Enforce body data structural verification. Use the native MongoDB collection hook `db().collection<IContactSubmission>('contacts').insertOne(...)` to persist the validated payload. Return a clean HTTP 201 response containing a success validation message.

Output: Provide the backend TypeScript contact interface, the Express controller function with its routing attachment, and all 3 frontend `page.tsx` structural source codes sequentially. Do not wrap code blocks inside narrative conversational summaries.
```
---

## 11. [x] AI Features (Minimum 1 Required)

Every project must implement at least two substantial Agentic AI features. These should go beyond simple text generation and demonstrate reasoning, decision-making, memory, or tool usage.

> Selected for this project: **C. AI Chat Assistant** and **D. AI Data Analyzer** (you may swap these for any other option from the original list — A/B/E/F/G — the same prompt structure applies, just change what is being generated/analyzed).

### C. AI Chat Assistant
A conversational assistant integrated into your application that understands the application's context.

Capabilities: Answer user questions, Assist with navigation, Understand previous conversation context, Perform follow-up reasoning

Requirements: Conversation history, Streaming responses (recommended), Suggested follow-up prompts, Typing indicators

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Full stack environment relies on Node.js + Express with the Native MongoDB Driver ('mongodb') — strictly NO Mongoose models. AI capability is driven by the official `@google/generative-ai` SDK using `GEMINI_API_KEY`. Frontend graphs leverage Recharts.

Task 1: AI Chat Assistant (Stream + Context Memory)

- Backend (`src/controllers/chat.controller.ts`):
  1. Define TypeScript interface `IChatSession` in `src/types/chat.ts`: `{ userId: string; messages: Array<{ role: 'user' | 'model'; content: string; timestamp: Date; }> }`.
  2. POST `/api/ai/chat` (Protected by auth.middleware): Fetch the user's active session document from the native `chats` collection. Extract the last 5 messages to establish context memory.
  3. Initialize Gemini (`gemini-2.5-flash` or current model). Pass the historical context combined with a strict System Prompt: "You are the ZenithMind AI executive burnout coach. Answer questions, provide cognitive optimization tips, and guide app navigation based on user history."
  4. Implement Server-Sent Events (SSE) streaming output. Write chunks directly to the connection using `res.setHeader('Content-Type', 'text/event-stream')` and `res.write()`.
  5. As a terminal response chunk, call the model to return a structured JSON string array containing 3 contextually relevant follow-up prompt suggestions. Append the unified message exchange cleanly back into the native `chats` collection using a `.updateOne()` operation.

- Frontend (`src/app/dashboard/chat/page.tsx`):
  1. Build a professional chat layout. Render chat bubbles with modern Tailwind styling (user = primary alignment, AI = neutral background). 
  2. Implement an animated three-dot typing indicator that stays active until the first SSE byte streams in. Read the pipeline incrementally via a standard JavaScript `ReadableStream` reader (avoid Axios for streaming reads).
  3. Render the dynamic follow-up prompt chips horizontally at the bottom of the conversation track upon stream termination. Clicking a chip must immediately fire it as the next user query.

Task 2: AI Data Analyzer (File Processing + Visual Insights)

- Backend (`src/controllers/analyze.controller.ts`):
  1. POST `/api/ai/analyze` (Protected): Use a memory-buffered Multer middleware instantiation restricted to a 5MB maximum threshold processing `.csv` payloads.
  2. Parse the buffer using `csv-parser` to capture aggregate metadata profiles (total records, data headers, and a structural evaluation of the first 20 rows).
  3. Transmit this concise dataset footprint to Gemini utilizing structured JSON schema constraints to guarantee an absolute structural return shape:
     `{ "summary": string, "trends": [{ "label": string, "insight": string, "value": number }], "kpis": [{ "name": string, "value": string, "change": string }], "risks": [{ "title": string, "description": string, "severity": "low"|"medium"|"high" }] }`
  4. Sanitize the string return payload by cleaning out markdown block configurations before executing `JSON.parse()`. Wrap inside a try/catch architecture returning an HTTP 422 standard response if structure integrity check fails.

- Frontend (`src/app/dashboard/analyze/page.tsx`):
  1. Embed an intuitive drag-and-drop landing boundary window restricted solely to `.csv` structures. Show high-fidelity loaders while the file processes through the AI pipeline.
  2. Output Visual Interfaces: Map KPI metadata inside structural summary banners. Map the `trends` array parameters cleanly inside a responsive Recharts `<LineChart />` canvas framework. Render risks via responsive warning blocks styled natively according to their severity flags.
  3. Integrate a client-side action button rendering the whole container section into a downloadable PDF utilizing `jsPDF` and `html2canvas`.

Output: Provide the complete structural backend TypeScript interfaces, routing blocks, controller functions, and both feature layout `page.tsx` codes sequentially. Avoid narrative descriptions.
```
### D. AI Data Analyzer
The AI analyzes structured or unstructured data and produces actionable insights.

**🤖 Prompt:**
```
Context: Next.js 16 (App Router) project "ZenithMind AI". Full stack environment uses Node.js + Express with the Native MongoDB Driver ('mongodb'). Authentication security is managed strictly via Better Auth sessions. AI capability is driven by the official `@google/generative-ai` SDK. Frontend charts leverage Recharts.

Task, Backend — POST `/api/ai/analyze` via Express:
1. Session Protection: Secure this route using the centralized `auth.middleware.ts` which decodes the frontend session cookie/headers directly against the native MongoDB collection.
2. File Ingestion: Utilize a memory-buffered Multer middleware instantiation restricted to a strict 5MB maximum threshold processing `.csv` payloads exclusively.
3. Data Summarization: Parse the memory buffer using `csv-parser` to extract structured operational metadata: total row count, data columns/headers, and a clean array sample of the first 20 rows.
4. Gemini Optimization: Transmit this concise summary footprint to Gemini using `gemini-2.5-flash`. Enforce absolute JSON schema constraints to guarantee an identical structured JSON object response:
   { 
     "summary": string, 
     "trends": [{ "label": string, "insight": string, "value": number }], 
     "kpis": [{ "name": string, "value": string, "change": string }], 
     "risks": [{ "title": string, "description": string, "severity": "low"|"medium"|"high" }] 
   }
5. Safe Serialization: Clean out any markdown block configurations (like ```json ... ```) from the raw AI response before executing `JSON.parse()`. Wrap inside a try/catch block, returning a standard HTTP 422 response if structural integrity verification fails.

Task, Frontend — `src/app/dashboard/analyze/page.tsx`:
1. Upload Interface: Embed an elegant drag-and-drop landing area framework via `react-dropzone` restricted solely to `.csv` structures, with a reliable click-to-browse fallback.
2. Async Lifecycles: Render a professional processing/loading indicator spinner while the TanStack Query mutation pipeline uploads the file and waits for the AI analysis to complete.
3. Data Visualization Dashboard:
   - Render KPIs inside independent stat banner cards displaying names, absolute values, and up/down indicator arrows color-coded based on the change trajectory.
   - Render the `trends` array parameters cleanly inside a responsive Recharts `<LineChart />` or `<BarChart />` canvas component using `label` as the X-axis and `value` as the graphic height.
   - Render risks via responsive warning blocks alert cards styled natively according to their severity levels (low=gray/secondary, medium=orange/accent, high=red).
4. Client Export Mechanism: Integrate a prominent "Download PDF Report" action button that uses client-side `jsPDF` and `html2canvas` to capture the entire rendered analytical dashboard into a single downloadable PDF document instantly.

Output: Provide the complete, fully-typed backend Express route file, the controller function handling parsing/Gemini integration, and the complete frontend `analyze/page.tsx` dashboard component sequentially. Avoid loose markdown commentary.
```
---

## 12. UX & Responsiveness

- No lorem ipsum or placeholder content
- Fully responsive across all devices
- Proper spacing and alignment
- All buttons and links must be clickable

**🤖 Prompt:**
```
Context: Next.js 16 + Tailwind CSS project "ZenithMind AI". All preceding interface assets (Auth, Add, Manage, Details, and Custom views) are syntactically built. We need a definitive final production quality pass ensuring uniform layouts and fully validated assets.

Task, Frontend Refactoring:
1. Hardcoded Semantic Text Audit: Ensure absolutely NO instances of "lorem ipsum", placeholder metrics, "TODO", or dummy text exist across the codebase. Implement highly realistic, context-appropriate mental wellness and cognitive tracking metadata.
2. Link Integrity Protocol: Eliminate all empty anchor tags (`href="#"`). Ensure every Next.js `<Link>` component and dynamic action button maps directly to active functional routes or hooks (`/dashboard`, `/items/manage`, `/items/add`, `/about`, `/contact`, `/privacy`).
3. Viewport Consistency Framework: Enforce identical, strict breakpoint structural wrappers across all component views using global theme design constants:
   - Layout Padding: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
   - Vertical Spacing: `py-8 md:py-16 space-y-8`
   - Responsive Layouts: Prevent element overlapping or container overflows at 375px (Mobile), 768px (Tablet), and 1280px (Desktop) boundary viewports.
4. Color Architecture Constraints: Restrict styling variables solely to the pre-defined 3-color palette (Primary Brand, Accent Highlight, and Neutral Slate Backgrounds) to ensure full design system integrity.

Output: Provide a comprehensive checklist of UX alignment enhancements, along with any updated global layout components (`src/app/layout.tsx` wrapper updates) or utility tailwind configurations needed to lock in this design. Do not output dummy strings.
```
---

## 13. Final Submission Requirements

- Live Website URL
- GitHub Repository Link (frontend and backend)

**🤖 Prompt:**
```
Context: Next.js 16 + Express + Native MongoDB Full-Stack project "ZenithMind AI". Frontend image pipeline uses ImgBB, and session lifecycle is powered strictly by Better Auth. We are preparing both individual code tracks for cloud deployment.

Task, Documentation (README.md Architecture):
1. Write `frontend/README.md` and `backend/README.md` using strict, highly technical markdown templates containing:
   - Project Narrative: A clean summary of the "ZenithMind AI" premium cognitive tracking ecosystem.
   - Comprehensive Tech Stack Breakdown.
   - Sequential Local Startup Guide: (a) git clone, (b) npm install, (c) Local `.env` Blueprint setup mapping the exact target variables, (d) npm run dev.
   - Demo Credentials Context: `demo@zenithmind.ai` / `DemoAdmin2026!` explicitly designated with "Admin" privilege.
   - Live URL Integration Matrix: Leave clear string targets for the production endpoint URLs.

2. Frontend Environment Variables (`frontend/.env` specification):
   - `NEXT_PUBLIC_API_URL` (Express base connection)
   - `NEXT_PUBLIC_IMGBB_API_KEY` (ImgBB API upload key)
   - `BETTER_AUTH_URL` (Deployment domain link)

3. Backend Environment Variables (`backend/.env` specification):
   - `PORT` (Dynamic execution threshold)
   - `MONGO_URI` (Native connection path string)
   - `GEMINI_API_KEY` (Official Google Generative AI validation token)
   - `BETTER_AUTH_SECRET` (Cryptographic session token hash)

Task, Deployment Readiness Audit Validation:
1. Verify the Backend infrastructure explicitly mounts `process.env.PORT` dynamically and that CORS parameters accept standard production wildcard strings or custom domain parameters instead of restricting to localhost. Ensure zero encryption values are hardcoded.
2. Verify the Frontend uniformly calls `process.env.NEXT_PUBLIC_API_URL` across all network requests.
3. Validate `.gitignore` profiles across both directories to permanently seal `.env`, `node_modules`, and compilation outputs from accidental version tracking.

Output: Provide both comprehensive `README.md` file code blocks sequentially, followed by a rigorous production-readiness checkbox matrix summary. Avoid unnecessary conversation fluff.
```