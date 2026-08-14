import React from 'react';
import { Check, X, CreditCard } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { useLang } from '@/lib/LangContext';

const STATUS = {
    paid: { label: 'مدفوع', cls: 'bg-accent/10 text-accent' },
    unpaid: { label: 'غير مدفوع', cls: 'bg-destructive/10 text-destructive' },
    pending: { label: 'معلّق', cls: 'bg-amber-500/10 text-amber-600' },
};

export default function PaymentPanel({ items, feeMap, onSetPayment }) {
    const { lang } = useLang();
    if (!items || items.length === 0) {
        return (
            <div className="glass-card rounded-2xl p-8 text-center">
                <CreditCard className="w-10 h-10 mx-auto mb-2 text-muted-foreground/30" />
                <p className="text-muted-foreground text-sm">لا توجد مواعيد اليوم.</p>
            </div>
        );
    }

    const pending = items.filter((a) => (a.payment_status || 'pending') !== 'paid');
    const paid = items.filter((a) => a.payment_status === 'paid');
    const pendingTotal = pending.reduce((s, a) => s + (feeMap[a.doctor_name] || 0), 0);
    const collectedTotal = paid.reduce((s, a) => s + (feeMap[a.doctor_name] || 0), 0);

    return (
        <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-5 h-5 text-primary" />
                <h3 className="font-heading font-semibold">إدارة المدفوعات — مواعيد اليوم</h3>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="rounded-xl bg-amber-500/10 p-3">
                    <p className="text-[11px] text-muted-foreground">المعلّق</p>
                    <p className="text-lg font-bold text-amber-600">{formatCurrency(pendingTotal, lang)}</p>
                    <p className="text-[11px] text-muted-foreground">{pending.length} موعد</p>
                </div>
                <div className="rounded-xl bg-accent/10 p-3">
                    <p className="text-[11px] text-muted-foreground">المحصّل</p>
                    <p className="text-lg font-bold text-accent">{formatCurrency(collectedTotal, lang)}</p>
                    <p className="text-[11px] text-muted-foreground">{paid.length} موعد</p>
                </div>
                <div className="rounded-xl bg-muted p-3">
                    <p className="text-[11px] text-muted-foreground">الإجمالي</p>
                    <p className="text-lg font-bold">{formatCurrency(pendingTotal + collectedTotal, lang)}</p>
                    <p className="text-[11px] text-muted-foreground">{items.length} موعد</p>
                </div>
            </div>

            <div className="space-y-2">
                {items.map((a) => {
                    const st = STATUS[a.payment_status || 'pending'] || STATUS.pending;
                    const fee = feeMap[a.doctor_name] || 0;
                    const isPaid = a.payment_status === 'paid';
                    return (
                        <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40">
                            <div className="w-9 h-9 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary shrink-0">
                                {a.appointment_time || '--:--'}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold truncate">{a.patient_name}</p>
                                <p className="text-xs text-muted-foreground truncate">{a.doctor_name} · {a.department || 'عام'}</p>
                            </div>
                            <span className="text-sm font-bold">{formatCurrency(fee, lang)}</span>
                            <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${st.cls}`}>{st.label}</span>
                            <button
                                onClick={() => onSetPayment(a, isPaid ? 'pending' : 'paid')}
                                className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1 ${isPaid ? 'bg-muted text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600' : 'bg-accent/10 text-accent hover:bg-accent hover:text-white'}`}
                            >
                                {isPaid ? <><X className="w-3.5 h-3.5" /> إلغاء الدفع</> : <><Check className="w-3.5 h-3.5" /> تحديد كمدفوع</>}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}