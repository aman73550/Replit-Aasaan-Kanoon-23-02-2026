# Aasaan Kanoon - replit.md

## Overview

Aasaan Kanoon ("Easy Law") is a legal tech platform designed to demystify Indian law for citizens, embodying the vision "Justice for Bharat." It integrates safety features (SOS, evidence collection, safe zones), AI-driven legal tools (document scanning, chatbot), advocate matching, community forums, and a unique credit-based wallet system. The platform uses a Flat Modern Dark Mode design with a 60-30-10 color rule: 60% Deep Black (#121212), 30% Navy Blue (#1A2B47), 10% Justice Gold (#C5A059). Dark mode is the default. All colors are admin-configurable via the Theme Settings panel in the Admin dashboard. No shadows, no gradients, no 3D effects — only flat layers, 1px borders, and sharp typography. The project aims to become a leading digital legal aid resource in India, empowering users with accessible legal information and services.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Monorepo Structure
The application adopts a monorepo architecture, encompassing a React frontend (`client/`), an Express backend (`server/`), and shared schema definitions (`shared/`).

### Frontend Architecture
- **Framework**: React 18 with TypeScript.
- **Build Tool**: Vite.
- **Routing**: Wouter for client-side navigation.
- **State Management**: Zustand, leveraging persist middleware for authentication and user data.
- **Data Fetching**: TanStack React Query.
- **UI Components**: shadcn/ui (New York style) built on Radix UI.
- **Styling**: Tailwind CSS v4 with flat modern design. Uses Inter and Poppins fonts.
- **Animations**: Pure CSS animations (200ms max, GPU-accelerated transforms/opacity only). No JavaScript animation libraries.
- **Design System**: Flat Modern Dark Mode with 60-30-10 rule (Deep Black #121212 / Navy #1A2B47 / Gold #C5A059). No shadows, no gradients, no 3D. 1px borders, rounded-xl corners. Admin-configurable via Theme Settings (10 color keys: bg, text, card, accent, border for both light/dark modes). Dark mode is default.

### Backend Architecture
- **Runtime**: Node.js with Express 5.
- **Language**: TypeScript.
- **API Pattern**: REST API.
- **Authentication**: Multi-stage OTP-based authentication, supporting guest sessions, legacy username/password, and Replit Auth (OIDC).
- **Storage Pattern**: Interface-based `IStorage` with a `DatabaseStorage` implementation for flexibility.

### Database
- **Database**: PostgreSQL.
- **ORM**: Drizzle ORM with `drizzle-zod` for schema validation.
- **Key Tables**: `users`, `guest_sessions`, `transactions`, `emergency_contacts`, `evidence_files`, `forum_posts`, `forum_replies`, `forum_likes`, `system_config`, `withdrawal_requests`, `reports`, `advocate_badge_requests`, `kts_events`, `wallet_locked_entries`, `referrals`, `advocate_leads`, `anon_ids`, `advocate_edit_requests`.

### Key Design Decisions
- **Guest Mode**: Allows users to explore features without immediate registration, with server-side tracked action limits.
- **Advocate Soft Entry System**: Streamlined advocate registration with post-signup verification for Bar Council IDs, incentivized with credits.
- **Credit System**: Features a dual wallet system (Locked and Withdrawable credits) central to monetization and advocate lead acquisition.
- **Monorepo with Shared Schema**: Ensures type-safe and consistent data validation between frontend and backend.
- **Build Process**: Utilizes Vite for the client and esbuild for the server, optimizing for development and production environments.
- **Admin Panel**: A comprehensive super_admin-only panel for managing users, advocates, finance, analytics, moderation, and system settings.
- **KTS Event System**: An event-driven scoring system rewarding user engagement and penalizing negative actions.
- **Referral System**: Encourages user growth through a code-based referral program with credit bonuses.
- **Advocate-Customer Connection Flow**: Facilitates advocate matching and lead acquisition, employing AI or system keywords for category matching and a credit-based unlock mechanism.
- **Race to Justice Connection System**: Real-time lead broadcasting to advocates via Socket.io, enabling quick lead acceptance and chat initiation.
- **Centralized AI Client**: All Gemini AI calls use `server/lib/gemini.ts` — a single utility exporting `gemini`, `generateText()`, `generateTextWithHistory()`, and `generateTextStream()`. Uses `AI_INTEGRATIONS_GEMINI_API_KEY` (Replit integration) with `GEMINI_API_KEY` fallback. All AI calls have feature-specific error logging.
- **Cron Jobs**: Scheduled tasks for managing credit expiry, KTS leaderboards, and anonymous ID rotation.
- **Advocate Profile Edit Requests**: After verification, advocates cannot directly edit their profiles. They submit change requests via a dialog, which admins review (accept/reject with reason) in the Admin panel. Server-side enforcement prevents bypassing.
- **Admin Server-Side Pagination**: All admin list endpoints (Users, Advocates, Transactions, Withdrawals, Reports, Badges, Edit Requests) support server-side pagination (30 records/page) with `?page=&limit=&search=` query params. Frontend uses Enter-key-triggered search (no debounce/real-time), Previous/Next navigation, and page auto-reset on filter changes. Storage methods use COUNT + LIMIT/OFFSET for efficient DB queries.
- **Database Indexing**: Comprehensive PostgreSQL indexes on all frequently queried columns across all tables (users, transactions, forum_posts, forum_replies, emergency_contacts, evidence_files, withdrawal_requests, reports, advocate_badge_requests, kts_events, wallet_locked_entries, referrals, lead_requests, advocate_leads, chat_rooms, chat_messages, anon_ids, notifications, advocate_edit_requests, sessions). Indexes cover userId, status, createdAt, and other filter/sort columns.
- **Vite Build Optimization**: Manual chunk splitting (vendor, ui, motion, query), esbuild minification with tree-shaking, no sourcemaps in production, CSS minification, 600KB chunk size warning limit.
- **Static Asset Optimization**: All assets WebP-only (favicon.webp 8KB, logo.webp 3KB, opengraph.webp 12KB). Original PNG/JPG files removed.

### Implemented Features
- **Safety Tab**: Comprehensive safety module including SOS, geo-tagged evidence camera, File Manager (local IndexedDB storage with 3-column gallery grid + lightbox for images/videos, audio list with play/pause, select mode with multi-delete/share via Web Share API), safe zone mapping, stealth voice recording, and customizable emergency contacts. Permission gate checks camera/microphone/storage at app launch.
- **File Manager**: Replaced server-side Evidence Vault with client-side IndexedDB storage. Files stored locally on device in 3 directories (images, videos, audios). Components: `useFileManagerStorage` hook, `FileManagerGallery`, `FileManagerAudioList`, `PermissionGate`.
- **Forum (Insaaf ki Chaupal)**: Anonymous forum with AI safety scanning, auto-tagging, searchable archives, advocate badges, and a credit-based advocate contact unlock feature. Auto-profanity filter (Hindi/English) flags posts/replies on creation. Unique like system (one user, one like per post/reply) with toggle like/unlike and visual states (outline Heart = not liked, solid Navy background with Gold icon = liked).
- **Forum Manager (Admin)**: Comprehensive admin section for managing all forum posts with paginated view (30/page), flagged content highlighting with banned words shown in red, shadow banning (posts hidden from others but visible to author), issue warning notifications, delete posts/replies, and unban with automated notification delivery. Routes: `/api/admin/forum/*`.
- **Legal News Stories**: Instagram-style story UI for legal news, featuring interactive elements and Web Share API integration, sourcing Hindi news from RSS feeds.
- **Advocate Registration**: A dedicated multi-step registration wizard for advocates, including Bar Council ID verification and practice area selection.
- **Customer Profile Completion**: Guided flow for customers to complete their profiles, including address details fetched via pincode and emergency contact management.
- **Dual Wallet System**: My Wallet page (`/wallet`) with Locked Balance (6-month expiry, recharge with ₹29/150AK customer pack or ₹249/599AK advocate pack) and Withdrawable Balance (lifetime validity, withdraw to bank when >= 500 AK). Low Balance modal triggers on insufficient credits during advocate unlock. Transaction ledger/passbook tracks all credit movements. Routes: `/api/wallet/purchase`, `/api/wallet/withdraw`.

## External Dependencies

### Required Services
- **PostgreSQL Database**: Essential for all persistent data storage, configured via `DATABASE_URL`.

### Key NPM Dependencies
- **Frontend**: React, Wouter, TanStack React Query, Zustand, Radix UI (dialog, toast, toggle, tooltip, label, separator, slot), Tailwind CSS v4, recharts, react-hook-form, lucide-react.
- **Backend**: Express, Drizzle ORM, pg, connect-pg-simple, express-session, passport, nanoid, rss-parser, node-cron, sharp, compression, socket.io.
- **AI/External**: @google/generative-ai (Gemini), @google/genai.
- **Shared**: Zod, drizzle-zod.

### Environment Variables
- `DATABASE_URL`: PostgreSQL connection string.
- `NODE_ENV`: Application environment (development/production).
- Additional API keys and credentials for services like Gemini, Stripe, OpenAI, and email services will be required.

### Recent Changes (Feb 2026)
- **Advocate Profile Edit Request Flow**: Verified advocates cannot directly edit their profiles. Clicking "Edit" opens a "Profile Edit Request" modal (Deep Black bg, Gold border, flat design). Admin reviews requests in the Edit Requests section. On approval, advocate gets 24-hour profile edit window (`profileEditUnlockedUntil` timestamp on users table). Dashboard shows persistent status banner (yellow=pending, gold=approved, red=rejected). In-app notifications sent on status changes.
- **Spring Cleaning (Feb 22)**: Deleted 42 unused shadcn/ui components, removed 19 unused Radix UI packages, 12 unused npm packages (passport-local, date-fns, ws, react-speech-recognition, regenerator-runtime, etc.). Removed original PNG/JPG assets (kept WebP only). Purged ALL box-shadow, gradient, and drop-shadow from entire codebase. Cleaned build script allowlist. Added tree-shaking and CSS minification to production build. PostCSS config cleaned.
- **Performance Optimization (Feb 22)**: Completely removed framer-motion (5.2MB) from 24 files, replaced with pure CSS animations (200ms max, GPU-accelerated transforms/opacity). Removed tw-animate-css, inlined minimal animation utilities. All CSS transitions capped at 200ms. Reduced font weights loaded. node_modules: 443MB→333MB (25% reduction). Total project: 500MB→401MB.
- **Profile Pic Visibility Fix (Feb 22)**: AdvocateAvatar now supports `isVerified`, `isSelf`, `isAdmin`, `isUnlocked` props. Visibility: admin=always, self=always, verified=public, unlocked=yes. Hidden pic shows flat Navy (#1A2B47) circle with Gold (#C5A059) User icon. Backend sends profilePhotoUrl only when verified.
- **Centralized AI Usage Limits (Feb 22)**: Centralized `checkAiUsage` middleware on all 5 AI endpoints. Guest=50 lifetime uses, Member=20/day with midnight auto-reset. Configurable via Admin > Settings > AI Usage Limits (system_config). Frontend: AiLimitPopup (flat Navy/Gold) + AiLimitWarning badge when ≤5 uses left. Users table: `dailyAiUses`, `aiUsesResetDate` columns.
- **GPS Camera Branding (Feb 22)**: "Click by Aasaan-Kanoon" text added to both live camera preview (DOM overlay) and saved images (Canvas API). Gold (#C5A059) text on semi-transparent Navy (#1A2B47) strip at top. Does not overlap geo-data overlay at bottom.
- **Server Optimization (Feb 22)**: 5-minute in-memory cache for news, leaderboard, advocates endpoints. Tab visibility polling pause via React Query focusManager. staleTime=30s. Cache-Control: no-store on all /api routes. Compression already enabled.
- **Production RAM Optimization (Feb 23)**: Targeting <256MB RAM for Railway deployment. 5-min server-side cache (200-entry limit, auto-eviction) for forum posts, replies, user profiles. SELECT * replaced with selective columns in getForumPosts, getForumReplies, getAdvocates, getTransactions, getAllUsers. Chat polling 3s→30s with tab visibility pausing; notification polling 30s→60s. AI maxTokens reduced: chat 4096, doc scan 2048, situation solver 1024, safety scan 512. JSON body limit 50mb→10mb. Periodic OTP/cache cleanup every 5 min. Cache invalidation on all forum mutations (likes, deletes, shadow ban/unban).
- **Deed Writer Role (Feb 23)**: New `deed_writer` role alongside customer/advocate. Schema: `isDeedWriter`, `deedWriterLicenseNumber`, `deedWriterCertificateUrl`, `deedWriterVerified` on users table. `isDeedWriter` on forum_replies. Login flow: 3 role cards (Client full-width, Advocate + Deed Writer side by side). DeedWriterRegister.tsx: 3-step form (name/photo, pincode location, license/certificate). Server: `/api/deed-writer/register` endpoint, `complete-profile` supports deed_writer role with `dw_` username prefix and `AK-DW-` master ID. Accounts page: full deed writer dashboard with KTS score, credits, master ID, verification status. Forum: DW badge (blue) on replies with `isDeedWriter` flag. Categories: `DEED_WRITER_CATEGORIES` constant (12 deed types).