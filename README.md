# UniServe · BMSCE

One platform for campus services at BMS College of Engineering, built with React + Vite and an Express + MongoDB API.

## Run

Start the backend first (see [Running the backend](#running-the-backend)), then run the frontend from the project root:

```
npm install
npm run dev
```

Open http://localhost:5173/

## Offline demo accounts (password: `demo123`)

These localStorage accounts are used only when the backend is unavailable.

| Role    | Login                    |
|---------|--------------------------|
| Student | `1BM24CS001`             |
| Staff   | `kavitha@bmsce.ac.in`    |
| Admin   | `admin@bmsce.ac.in`      |

## Current implementation

The project has a React + Vite frontend and an Express + MongoDB backend. The frontend integrates JWT authentication, service requests, UniHelp, availability, and in-app notifications through the API.

Implemented request workflows include student submission and tracking, service validation, staff status updates and remarks, admin department reassignment and staff assignment, and role-scoped request access. Document requests require a PDF, JPG, or PNG attachment (maximum 5 MB); the backend stores files on local disk and keeps attachment metadata on the existing request record.

## Known limitations

- Upload files live in `server/uploads/` on the API host. Production deployments need durable shared storage, backup/retention rules, and malware scanning.
- Notifications are in-app MongoDB records. Signed-in views refresh requests and notifications every 30 seconds; email, push, and socket-based delivery are not implemented.
- Service document guidance is a general prototype policy and must be confirmed against BMSCE office requirements.
- Real appointment booking, advanced role/permission editing, and system-wide settings remain future work.
- Offline demo accounts use browser localStorage. File uploads require an authenticated backend session and are never reported as saved in offline mode.
- The repository has no dedicated automated test suite; current verification uses lint, production build, backend syntax checks, and focused workflow smoke tests.

## Running the backend

1. Copy `server/.env.example` to `server/.env` and configure MongoDB and a private `JWT_SECRET`.
2. From `server/`, run `npm install` and `npm run dev`.
3. In the project root, run `npm install` and `npm run dev` for the frontend.

## Customising for BMSCE

All college-specific data (offices, services, branches, sample users) is in `src/data/bmsce.js`. Replace the sample offices and services with the real ones. The single accent colour is `--accent` in `src/index.css`.

## Structure

```
src/
  context/   AppContext.jsx   (shared state, API integration, and offline demo fallback)
  data/      bmsce.js         (campus data)
  components/ layouts/ pages/{auth,student,staff,admin}
```
