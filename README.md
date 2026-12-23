# Social Media Organiser • NousKūn Brandlabs

Desktop-first agency operating system and multi-brand Instagram publishing platform for NousKūn Brandlabs. Replaces your daily agency whiteboard and provides a single place to plan, produce, and schedule Instagram content for multiple clients.

Built with **All-Pink Aesthetics** (blush tones, rose accents, raspberry gradients, and glassmorphic cards).

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Synchronize Prisma Database
npx prisma db push

# 3. Start local development server
npm run dev

# Or build and run production server
npm run build
npm start
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Features

### 1. Navigation & Multi-Brand Architecture
- **Fixed Left Sidebar** on desktop with mobile collapsible drawer.
- Pre-seeded with **Nastea Rituals** and **The Baseline** (handles and Notion links editable and initially blank).
- **+ Add Brand**: Instantly generates an independent brand calendar and Notion bookmark without code changes.
- **Notion Shortcuts (↗)**: Opens bookmark in a new tab, or redirects to that brand's Notion settings if unset.

### 2. Home Dashboard (IST / Asia/Kolkata)
- **Daily Whiteboard Checklist**: Autofocused quick-add input on desktop, check off, edit, up/down reorder, and collapsible completed group. Move unfinished checklist items from previous days to today with one click.
- **Top 3 Priorities**: Pin shortcuts directly from to-dos or pending actions; checking off here updates both places.
- **Pending Today & Overdue**: Client calls, approvals, design revisions, and manual posts with overdue badges and inline rescheduling.
- **Instagram Today**: Multi-brand block showing today's scheduled content with direct links to Content Plan and Post Composer.

### 3. Brand Calendar (Desktop & Mobile)
- **Desktop**: Current month on top with stacked future months. Month/year jump (including 2027 and beyond) and Today button.
  - Visible `+` button: Current month opens Post Composer; future months open Content Plan.
  - Cell popover menu with both "Plan content" and "Create post" on every date.
- **Mobile**: Defaults to grouped Agenda view with month picker, date selector, and toggle to full month grid.

### 4. Content Plan & Post Composer
- **Content Plan**: Full creative brief with Overview, Idea, References, Shoot Plan, Script/Breakdown (Reels scenes, Carousel slides, Statics), Production checklist, and Caption draft. Autosaves with status indicator.
- **Post Composer**: Destination handle, format selection, media uploader with carousel slide reordering, live Instagram preview, caption editor, Asia/Kolkata date/time picker, and explicit schedule actions.
- **Unified Entity**: A Content Plan and Post Composer are two views of the same content item—never duplicates calendar entries.

### 5. Meta Instagram Graph API Publishing Infrastructure
- Database-backed durable job queue (`PublishJob`) with idempotency keys and retry protection.
- Tokens kept encrypted on server; media URLs validated before scheduling.
- Safe Sandbox / Test Mode enabled by default to prevent accidental live client posts.
- Full container creation, status polling, and permalink verification logs.
