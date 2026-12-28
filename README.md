<p align="center">
  <img src="rydex/public/movexa-logo.webp" alt="Movexa" width="160" />
</p>

<h1 align="center">Movexa · Vehicle Booking with AI Chat Support</h1>

<p align="center">Intelligent mobility. Seamless booking.</p>

<p align="center">
  <a href="https://github.com/sumitsharma437/vehicle-booking-with-ai-chat-support/actions/workflows/ci.yml"><img src="https://github.com/sumitsharma437/vehicle-booking-with-ai-chat-support/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/MongoDB-8-00684A?logo=mongodb&logoColor=white" alt="MongoDB 8" />
  <img src="https://img.shields.io/badge/Socket.IO-Realtime-black?logo=socketdotio" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Gemini-Reply%20Suggestions-486AF1?logo=googlegemini&logoColor=white" alt="Gemini reply suggestions" />
</p>

Movexa is a full-stack vehicle-booking platform for bikes, autos, cars and cargo vehicles. Riders search by pickup and drop-off, review a fare estimate, book a vehicle and coordinate with their driver in ride chat. Partners manage availability, booking requests and earnings. Admins review partner and vehicle submissions and handle video KYC.

![Movexa desktop home page with pickup and drop-off fields and vehicle cards](docs/assets/home-desktop.webp)

## AI-assisted ride chat

Tap the sparkle icon in an active ride chat to request short Gemini reply drafts based on the latest message. Selecting a draft puts it in the composer. The rider or driver can edit it and decides when to send it.

Gemini requests originate from the Next.js server. Ride messages are stored in MongoDB, and chat updates use Server-Sent Events with polling as a fallback. See [AI chat setup, data flow and limits](docs/ai-chat.md).

## Features

| Role | Workflows |
| --- | --- |
| Rider | Search nearby vehicles, see route-based fares, book, pay through Razorpay, chat and track a ride |
| Partner | Submit vehicle, document and bank details, complete video KYC, accept or reject requests, share location and view earnings |
| Admin | Review applications, approve or reject partners and vehicles, conduct video KYC and monitor earnings |

## Architecture

```mermaid
flowchart LR
    Browser["Rider · Partner · Admin"] -->|"Pages and HTTP API"| Next["Next.js · React · Auth.js"]
    Next -->|"Read and write"| Database[("MongoDB")]
    Database -->|"Change streams"| Next
    Next -->|"SSE notifications"| Browser
    Browser <-->|"Live GPS · Socket.IO"| Socket["Express socket service"]
    Socket --> Database
    Next --> Gemini["Google Gemini"]
    Next --> Providers["Geoapify · OSRM · Razorpay · Cloudinary · SMTP · ZEGO"]
```

The Next.js service handles application pages, API routes, authentication and persistence. The separate Express and Socket.IO process handles live GPS and partner presence. Both use the same database. [Architecture and booking lifecycle](docs/architecture.md)

## Run locally

Use **Node.js 24**, npm and MongoDB. A standalone MongoDB instance supports database operations. Use a replica set or Atlas for change streams.

```bash
git clone https://github.com/sumitsharma437/vehicle-booking-with-ai-chat-support.git
cd vehicle-booking-with-ai-chat-support
npm --prefix rydex ci
npm --prefix socketServer ci
cp rydex/.env.example rydex/.env.local
cp socketServer/.env.example socketServer/.env
```

On Windows PowerShell, use `Copy-Item` in place of `cp` if preferred. Generate an `AUTH_SECRET` and a separate shared `SOCKET_AUTH_SECRET` locally. Set the same MongoDB URI in both files, then configure the providers you intend to use. The [setup guide](docs/setup.md) lists the environment variables and includes instructions for credentials, Google sign-in and optional services.

Start each command in its own terminal.

```bash
npm --prefix socketServer start
npm --prefix rydex run dev
```

Open [localhost:3000](http://localhost:3000). The socket service uses port `5000` by default and exposes a MongoDB readiness check at `/health`.

## Repository map

```text
.
├── rydex/                  Next.js application
│   ├── public/             Runtime assets
│   └── src/
│       ├── app/            App Router pages and API routes
│       ├── components/     Booking, dashboards, maps and chat UI
│       ├── hooks/          Realtime and profile state hooks
│       ├── lib/            Provider and domain utilities
│       └── models/         Mongoose models
├── socketServer/            Express and Socket.IO service
├── docs/                    Setup, architecture, API and AI chat guides
├── scripts/                 CI smoke checks
└── .github/                 CI, Dependabot and contribution templates
```

## Project guides

- [Setup and environment variables](docs/setup.md)
- [Architecture and booking lifecycle](docs/architecture.md)
- [HTTP API reference](docs/api.md)
- [Gemini integration](docs/ai-chat.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## Roadmap

- Add a fixture-backed browser test for the complete booking lifecycle.
- Add per-ride AI request limits and stronger reply validation.
- Expand observability for payment, location and realtime reconnects.

Maintainer · [@sumitsharma437](https://github.com/sumitsharma437)
