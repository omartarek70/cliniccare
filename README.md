# ClinicCare

Clinic management for clinics, dental centres and physiotherapy centres: appointments, patient files, visits, billing and reminders.

**Live demo:** https://cliniccare-seven.vercel.app (demo data; runs on an in-browser mock of the API, see "Live demo note" below)
**Stack:** Next.js 15 (App Router, TypeScript), ASP.NET Core 8 Web API, EF Core, PostgreSQL (SQLite for local dev), JWT auth.

![Dashboard](docs/screenshots/02-dashboard.png)

## What it does
- **Appointments:** book by doctor, date and free 30-minute slot. The API rejects past times, times outside the doctor's hours, Fridays (clinic closed), a taken slot, and a patient double-booked at the same time. Check-in, cancel, no-show.
- **Visits:** the doctor starts a checked-in appointment, records diagnosis, prescription and notes, and can add extra charges. The invoice (consultation fee + extras) is created automatically.
- **Patient files:** demographics, allergies, appointment history and visit history. Clinical notes are visible to doctors and admin only. Reception sees appointments and invoices but no diagnosis. A doctor can only open patients who have an appointment with them.
- **Billing:** invoices with partial payments (cash, card, transfer), overpayment rejected, status Unpaid/Partial/Paid.
- **Reminders:** list of appointments in the next 24 hours with the message text. **Sending is simulated** (it marks them as reminded). No SMS/WhatsApp gateway is connected.
- Roles enforced on the server: Admin, Receptionist, Doctor.

## Demo accounts
Password for all: `Demo@12345`
`admin@cliniccare.demo`, `reception@cliniccare.demo`, `doctor@cliniccare.demo` (Dr. Laila Mansour)

## Run locally
```bash
cd backend/ClinicCare.Api
ASPNETCORE_URLS=http://127.0.0.1:5054 dotnet run     # SQLite, seeds demo data
cd ../../web && npm install && npm run dev -- -p 3101
```
Hosted: set `DATABASE_URL` (postgres://...) and `JWT_KEY` on the API, `NEXT_PUBLIC_API_URL` on the web app. Dockerfile included for the API.

## Tests
`docs/smoke.sh http://127.0.0.1:5054` runs 28 API checks on a freshly seeded API: auth, role limits, patient privacy rules, booking rules, check-in and visit rules, invoice total (300 fee + 120 extra = 420), partial and full payment, dashboards. It is a smoke script, not a unit-test suite.

## Honest limits
Demo with seeded fake patients. Times are stored and shown in UTC (no clinic time-zone setting yet). No real SMS, no insurance, no lab or imaging, no multi-branch, no audit log, and it is not a certified medical system.

| Appointments | Booking | Doctor visit | Billing |
|---|---|---|---|
| ![](docs/screenshots/03-appointments.png) | ![](docs/screenshots/04-book.png) | ![](docs/screenshots/10-visit.png) | ![](docs/screenshots/06-billing.png) |


## Live demo note

The hosted demo has no server: `web/lib/mock.ts` is a TypeScript port of the API rules in `backend/`, seeded with demo data and kept in `sessionStorage` (it resets when the tab closes). Free hosting for .NET containers was not available without a card, so the real ASP.NET Core backend runs locally (`dotnet run`, or `docker build backend/ClinicCare.Api`) and is covered by its smoke script. The mock is a separate implementation and is not tested by that script. Logins: admin@, reception@, doctor@cliniccare.demo, password Demo@12345. Reminders are simulated (no SMS gateway).
