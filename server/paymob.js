const DEFAULT_BASE_URL = "https://accept.paymob.com";
const DEFAULT_INTEGRATION_ID = "5769383";
const DEFAULT_CURRENCY = "EGP";

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function splitName(fullName = "") {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  return {
    first_name: parts[0] || "Customer",
    last_name: parts.slice(1).join(" ") || "User",
  };
}

export async function createPaymobIntention(req, res, body) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });

  const secretKey = process.env.PAYMOB_SECRET_KEY || process.env.PAYMOB_API_KEY;
  const publicKey = process.env.PAYMOB_PUBLIC_KEY;
  const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID || DEFAULT_INTEGRATION_ID);
  const currency = process.env.PAYMOB_CURRENCY || DEFAULT_CURRENCY;
  const baseUrl = (process.env.PAYMOB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");

  if (!secretKey || !publicKey) {
    return json(res, 500, {
      error: "Paymob is not configured.",
      details: "Set PAYMOB_SECRET_KEY and PAYMOB_PUBLIC_KEY in the server environment.",
    });
  }

  const amount = Number(body?.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    return json(res, 400, { error: "Amount must be a positive integer in the smallest currency unit." });
  }

  const invoiceNumber = String(body?.invoiceNumber || `INV-${Date.now()}`).slice(0, 100);
  const customerName = String(body?.customerName || "Customer");
  const { first_name, last_name } = splitName(customerName);
  const email = String(body?.email || "customer@example.com");
  const phone = String(body?.phone || "01000000000");

  const origin =
    req.headers?.origin ||
    (req.headers?.host ? `https://${req.headers.host}` : "");

  const payload = {
    amount,
    currency,
    payment_methods: [integrationId],
    items: [
      {
        name: `Medical invoice ${invoiceNumber}`,
        amount,
        description: `MedixFlow invoice ${invoiceNumber}`,
        quantity: 1,
      },
    ],
    billing_data: {
      first_name,
      last_name,
      email,
      phone_number: phone,
      apartment: "NA",
      floor: "NA",
      street: "NA",
      building: "NA",
      city: "NA",
      country: "EG",
      state: "NA",
      postal_code: "NA",
    },
    customer: { first_name, last_name, email },
    special_reference: invoiceNumber,
    extras: { invoice_number: invoiceNumber },
    ...(origin ? {
      redirection_url: `${origin}/payment-result?invoice=${encodeURIComponent(invoiceNumber)}`,
      notification_url: `${origin}/api/paymob/webhook`,
    } : {}),
  };

  try {
    const response = await fetch(`${baseUrl}/v1/intention/`, {
      method: "POST",
      headers: {
        Authorization: `Token ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { detail: text }; }

    if (!response.ok) {
      return json(res, response.status, {
        error: "Paymob rejected the payment request.",
        details: data,
      });
    }

    if (!data.client_secret) {
      return json(res, 502, { error: "Paymob did not return a client secret.", details: data });
    }

    const checkoutUrl =
      `${baseUrl}/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}` +
      `&clientSecret=${encodeURIComponent(data.client_secret)}`;

    return json(res, 200, {
      checkoutUrl,
      clientSecret: data.client_secret,
      intentionId: data.id || null,
      invoiceNumber,
    });
  } catch (error) {
    return json(res, 502, { error: "Unable to reach Paymob.", details: error?.message || String(error) });
  }
}
