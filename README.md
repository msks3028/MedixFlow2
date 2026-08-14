# MedixFlow

MedixFlow is a modern clinic management platform.

## Features

- Clinic management
- Doctor management
- Patient management
- Appointment booking
- Prescriptions
- Pharmacy management
- Billing and payments
- Reports
- Notifications
- Admin dashboard

## Technology

- React
- Vite
- Tailwind CSS
- JavaScript

## Paymob online payments

This project now includes a Paymob Egypt hosted-checkout flow for pending invoices.

1. Copy `.env.example` to `.env`.
2. Add your **Paymob Secret Key** and **Public Key** to the server environment. Never commit the secret.
3. The existing Paymob Integration ID `5769383` is already configured in the example.
4. Run `npm run dev`.
5. Open Billing and use **دفع أونلاين** on a pending invoice.

For Vercel, add the same environment variables in the project settings before deploying.

The checkout is created server-side using Paymob's Intention API and the customer is redirected to Paymob Unified Checkout. Paymob recommends treating verified callbacks/webhooks as the source of truth for final payment status. This project still stores its application entities in browser localStorage, so the included webhook endpoint is only a safe placeholder; production-grade payment reconciliation requires a server-side database.


## Paymob online booking payments

This build sends patients from the appointment confirmation step to Paymob Unified Checkout.

1. Copy `.env.example` to `.env.local`.
2. Keep `PAYMOB_SECRET_KEY` server-side only.
3. Set `PAYMOB_PUBLIC_KEY` from the Paymob dashboard.
4. Keep `PAYMOB_INTEGRATION_ID=5769383` for the integration shown in the supplied Paymob dashboard screenshot, unless Paymob gives you a different integration ID.
5. For local testing, use `npm run dev`; `vite.config.js` includes the local `/api/paymob/create-intention` middleware.
6. The payment return page is `/payment-result`.
7. The app stores the appointment and invoice as `pending` before redirecting to Paymob. Final payment confirmation should be performed by a server-side Paymob callback/webhook before changing `payment_status` to `paid`.

Do not commit `.env.local` or any Paymob secret key to GitHub.


## Appointment payment choices

At the final appointment confirmation step, patients can now choose:

- **دفع أونلاين** — creates the appointment/invoice as pending and opens Paymob Unified Checkout.
- **الدفع عند العيادة** — creates the appointment as pending with `payment_status: unpaid` and `payment_method: cash`; no online payment page is opened.

Online payment still requires the Paymob server environment variables described above. Final online payment reconciliation should be handled by a verified server-side Paymob callback/webhook.
