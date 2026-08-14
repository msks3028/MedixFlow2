export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  // Paymob recommends verifying the callback HMAC before trusting payment status.
  // This project currently stores app data in browser localStorage, so there is no
  // server-side invoice database to update here yet.
  // Keep this endpoint available for the next backend/database step.
  return res.status(200).json({ received: true });
}
