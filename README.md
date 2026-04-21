# AbhayaPulse

Enterprise Task & Performance Management Portal for Group Companies.

## Overview

AbhayaPulse is a multi-tenant enterprise portal for managing tasks, performance reviews, and appraisals across multiple companies under a group.

### Features

- **Multi-Company Management** - Manage multiple companies under one group
- **Role-Based Access Control** - Super Admin, Admin, Manager, Associate roles
- **Task Management** - Create, assign, track tasks with priorities and deadlines
- **Progress Tracking** - Real-time progress updates with comments and attachments
- **Performance Reviews** - Structured review system with ratings and feedback
- **Appraisal Management** - Salary recommendations with approval workflow
- **Analytics & Reports** - Comprehensive dashboards and reporting

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, TailwindCSS, ShadCN UI
- **Backend**: NestJS, TypeScript, REST API
- **Database**: PostgreSQL, Prisma ORM
- **Authentication**: JWT with RBAC
- **Deployment**: Docker, Vercel (web), cloud API + PostgreSQL

## Deployment (production)

Step-by-step guide for GitHub, database, API, Vercel, and env vars: **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

## Project Structure

```
abhayapulse/
├── apps/
│   ├── web/          # Next.js frontend
│   └── api/          # NestJS backend
├── packages/
│   ├── database/     # Prisma schema and client
│   └── shared/       # Shared types and utilities
└── docker/           # Docker configuration
```

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- PostgreSQL 15+
- Docker (optional)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   pnpm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   ```

4. Set up the database:
   ```bash
   pnpm db:generate
   pnpm db:push
   pnpm db:seed
   ```

5. Start development servers:
   ```bash
   pnpm dev
   ```

### Available Scripts

- `pnpm dev` - Start all apps in development mode
- `pnpm build` - Build all apps for production
- `pnpm db:studio` - Open Prisma Studio
- `pnpm db:migrate` - Run database migrations
- `pnpm lint` - Run linting

## Docker

```bash
docker-compose up -d
```

## License

Private - All rights reserved.
