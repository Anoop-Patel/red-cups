# Red Cups – Event & Guest Management

Admin web app for registering event guests, collecting payments in installments, tracking attendance, and sending digital receipts (with a verification QR code) over WhatsApp. It is mobile-first: an admin can run a whole event from a phone.

Every screen goes through a service layer that talks to the **red-cups-be** API when `VITE_API_BASE_URL` is set, or to a LocalStorage mock when it isn't.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173 (on your network too, for testing on a phone)
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build
```

Demo login: `admin@redcups.in` / `admin123` (there is also a "Fill demo credentials" button on the login page).

To restore the original demo data, use **Settings → Reset demo data**.

## Features

| Area | What it does |
|---|---|
| Dashboard | Guests, collected, pending, fully/partially/unpaid counts, checked-in count, 14-day collection chart, status breakdown, upcoming events, recent registrations and payments. On phones: quick actions (add guest, record payment, pending dues, find guest). |
| Guests | Add / edit / view / delete. Search by name, mobile or guest ID. Filter by payment status, gender, event and attendance. Sort by registration date. Paginated. CSV export. Table on desktop, cards on phones and portrait tablets. |
| Attendance | One-tap **Check in** on every guest (table, card, menu and details page), with check-in time. Asks for confirmation if the guest still has dues. Can be undone. Shown on the QR verification page so a QR can't be reused silently. |
| Registration | Mobile number with country code (Indian numbers must be 10 digits starting 6–9), gender, event (fee pre-filled), initial payment and method. Remaining amount and status are calculated live. Duplicate mobile numbers in the same event are blocked. |
| Payments | Record installments for any guest, with quick-amount chips ("Full ₹X"). Edit or delete records with confirmation. Overpayment is blocked. Balance and status are recalculated from the payment history on every change. Transactions and Pending tabs use **infinite scroll**. |
| Receipts | An immutable receipt snapshot is issued on registration and on every payment. If the balance changes later, the old receipt is marked superseded and a fresh one is generated before sharing. |
| WhatsApp | "Send WhatsApp Receipt" opens WhatsApp (app or Web) with the guest's number and a prefilled, formatted receipt message. The admin presses send. The app never claims a message was delivered. |
| PDF | A4 receipt with branding, status, QR code, event and payment summary (~15 KB, generated in the browser). |
| QR verification | The QR encodes only `/verify/<random token>`, with no personal data. The public verification page shows registration status, dues, attendance and a masked phone number. |
| Events | Create / edit / delete (blocked while guests are registered), open or close registrations, per-event collection progress. |
| Reports | Date presets plus a custom range: revenue, collected, pending, paid vs unpaid, by payment method, daily collection chart, event-wise revenue. CSV export for each. |
| Settings | Light/dark theme, organisation name, contact details, default country code, receipt footer, live WhatsApp message preview. |

### Responsive behaviour

- **Phones (< 768 px):** bottom navigation (Home, Guests, Payments, Events, More), floating add-guest button, guest cards with a ⋮ menu, full-screen dialogs, sticky search and filter bar, sticky action bars (WhatsApp / Add payment) on guest details. Touch targets are at least 44 px. Checked with no horizontal overflow at 320, 360, 375, 390 and 430 px wide.
- **Tablets (768–1023 px):** collapsible icon rail sidebar. Guest cards in two columns below 900 px; a slimmed table above that.
- **Desktop (≥ 1024 px):** full sidebar (collapsible), data tables whose columns adapt at 1280 and 1440 px, side panels.

## Project structure

```
src/
  config/constants.ts      # brand, demo login, storage keys, routes, country codes
  types/index.ts           # Guest, EventItem, Payment, Receipt, Admin, AppSettings …
  services/                # ALL data access + business rules (the API boundary)
    storage.ts             #   LocalStorage adapter + seeding (mock only)
    ledger.ts              #   balance recalculation shared by guests/payments
    guestService.ts        #   CRUD, validation, attendance (check-in)
    paymentService.ts      #   installments, overpayment rules
    eventService.ts
    receiptService.ts      #   receipt snapshots, QR verification lookup
    whatsappService.ts     #   message builder + click-to-chat provider
    pdfService.ts          #   A4 receipt (jsPDF, lazy-loaded)
    qrService.ts
    reportService.ts       #   dashboard/report aggregations
    settingsService.ts, authService.ts
    http.ts                #   API client (error mapping, 401 handling, USE_API flag)
  mock/seed.ts             # demo events, guests, payments
  context/                 # Auth, Theme, Data store, Feedback (toast/confirm), PaymentFlow
  hooks/                   # useResponsive, useReceiptActions, useAttendance, useInfiniteList …
  components/              # StatCard, StatusChip, GuestCard, PaymentDialog, ReceiptView, charts …
  layouts/                 # AdminLayout (sidebar, top bar, bottom nav, More sheet), global search
  pages/                   # Dashboard, Guests, Payments, Events, Receipts, Reports, Settings, Auth, Verify
  routes/                  # route table, protected admin routes
  styles/                  # SCSS tokens (light/dark), layout, components, pages; MUI theme
```

## Backend

The API lives in the sibling repo **red-cups-be** (Express + MongoDB). The services pick their mode at build time:

- `VITE_API_BASE_URL` **set** (e.g. in `.env.local`: `VITE_API_BASE_URL=http://localhost:4000/api`): every service calls the API. Server field errors come back as `ValidationError`s so forms highlight them, and a 401 signs the admin out. The demo-data reset button is hidden.
- `VITE_API_BASE_URL` **empty**: the app runs fully offline on the LocalStorage mock with the same demo data.

Run both:

```bash
# terminal 1
cd ../red-cups-be && npm install && npm run seed && npm run dev
# terminal 2
cd red-cups && npm run dev
```

The theme preference stays per device. Organisation settings are stored on the server. The QR verification page uses only the public `GET /verify/:token` endpoint, so door staff don't need to sign in.

The business rules (no overpayment, derived balances, one registration per mobile per event, immutable receipts, random QR tokens) are enforced by the API. See red-cups-be/README.md.
