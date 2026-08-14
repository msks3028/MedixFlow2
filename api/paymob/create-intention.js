import { createPaymobIntention } from "../../server/paymob.js";

export default async function handler(req, res) {
  let body = {};
  try {
    if (req.body && typeof req.body === "object") {
      body = req.body;
    } else if (typeof req.body === "string") {
      body = JSON.parse(req.body || "{}");
    }
  } catch {
    return res.status(400).json({ error: "Invalid JSON body." });
  }

  return createPaymobIntention(req, res, body);
}
