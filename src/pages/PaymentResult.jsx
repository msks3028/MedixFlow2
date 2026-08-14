import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, ArrowLeft } from "lucide-react";

export default function PaymentResult() {
  const [params] = useSearchParams();
  const invoiceNumber = params.get("invoice") || sessionStorage.getItem("medixflow_paymob_invoice") || "";
  const [state, setState] = useState("checking");

  useEffect(() => {
    const raw = sessionStorage.getItem("medixflow_paymob_last");
    if (!raw) {
      setState("returned");
      return;
    }

    try {
      const data = JSON.parse(raw);
      if (data.invoiceNumber && invoiceNumber && data.invoiceNumber !== invoiceNumber) {
        setState("returned");
        return;
      }

      // The hosted checkout return is a UX signal only. The final payment status
      // must come from a verified Paymob callback/server-side reconciliation.
      setState("returned");
    } catch {
      setState("returned");
    }
  }, [invoiceNumber]);

  const title = state === "checking" ? "جاري التحقق من الدفع" : "تم الرجوع من بوابة الدفع";
  const description =
    "سيتم اعتماد الفاتورة كمدفوعة بعد التحقق من نتيجة العملية من Paymob.";

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        {state === "checking" ? (
          <Clock3 className="w-14 h-14 mx-auto text-primary animate-pulse" />
        ) : (
          <CheckCircle2 className="w-14 h-14 mx-auto text-primary" />
        )}
        <h1 className="text-2xl font-heading font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
        {invoiceNumber && (
          <p className="text-xs text-muted-foreground">
            رقم الفاتورة: <span className="font-mono font-semibold">{invoiceNumber}</span>
          </p>
        )}
        <div className="flex gap-3 pt-2">
          <Link to="/my-appointments" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold">
            مواعيدي
          </Link>
          <Link to="/" className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold flex items-center justify-center gap-2">
            الرئيسية <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
