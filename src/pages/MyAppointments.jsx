import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    CalendarDays, Clock, Stethoscope, Building2, Hash, Users, Wallet, CalendarCheck, X, CalendarClock, AlertTriangle, Loader2,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatCurrency, formatDate } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { pushNotification } from '@/lib/notify';
import StatusBadge from '@/components/StatusBadge';
import HelpModal from '@/components/HelpModal';

function generateSlots(start, end, duration = 30) {
    const [sh, sm] = (start || '09:00').split(':').map(Number);
    const [eh, em] = (end || '17:00').split(':').map(Number);
    let cur = sh * 60 + sm;
    const e = eh * 60 + em;
    const slots = [];
    while (cur + duration <= e) {
        slots.push(`${String(Math.floor(cur / 60)).padStart(2, '0')}:${String(cur % 60).padStart(2, '0')}`);
        cur += duration;
    }
    return slots;
}

const PAYMENT_STYLE = {
    paid: 'bg-emerald-500/10 text-emerald-600',
    unpaid: 'bg-muted text-muted-foreground',
    pending: 'bg-amber-500/10 text-amber-600',
};

export default function MyAppointments() {
    const { user } = useAuth();
    const { lang } = useLang();
    const { toast } = useToast();
    const [appointments, setAppointments] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [reschedule, setReschedule] = useState(null);
    const [resDate, setResDate] = useState('');
    const [resTime, setResTime] = useState('');
    const [showReport, setShowReport] = useState(false);
    const todayStr = new Date().toISOString().split('T')[0];

    const load = async () => {
        try {
            const [appts, docs] = await Promise.all([
                apiClient.entities.Appointment.list('-created_date', 200),
                apiClient.entities.Doctor.list('-created_date', 100),
            ]);
            setAppointments(appts || []);
            setDoctors(docs || []);
        } catch {
            setAppointments([]);
        }
    };

    useEffect(() => { load(); }, []);
    useEntitySync(['Appointment', 'Doctor'], load);

    const doctorMap = useMemo(() => {
        const m = {};
        doctors.forEach((d) => { m[d.full_name] = d; });
        return m;
    }, [doctors]);

    // Only the logged-in patient's own appointments — privacy by design
    // Nearest upcoming appointment first (date asc, then time asc); past appointments below.
    const mine = useMemo(() => {
        const list = (appointments || []).filter(
            (a) => (a.patient_id === user?.id || a.patient_name === user?.full_name) && (!user?.center_id || a.center_id === user.center_id)
        );
        const asc = (a, b) =>
            (a.appointment_date || '').localeCompare(b.appointment_date || '') ||
            (a.appointment_time || '').localeCompare(b.appointment_time || '');
        const upcoming = list.filter((a) => (a.appointment_date || '') >= todayStr).sort(asc);
        const past = list.filter((a) => (a.appointment_date || '') < todayStr).sort((a, b) => -asc(a, b));
        return [...upcoming, ...past];
    }, [appointments, user, todayStr]);

    const queueInfo = (a) => {
        const sameDay = (appointments || [])
            .filter(
                (x) =>
                    x.doctor_name === a.doctor_name &&
                    x.appointment_date === a.appointment_date &&
                    x.status !== 'cancelled'
            )
            .sort((x, y) => (x.appointment_time || '').localeCompare(y.appointment_time || ''));
        const idx = sameDay.findIndex((x) => x.id === a.id);
        const remaining = sameDay.filter(
            (x) => (x.appointment_time || '') < (a.appointment_time || '') && x.status !== 'completed'
        ).length;
        return { queueNumber: idx + 1, remaining };
    };

    const [payingAppointmentId, setPayingAppointmentId] = useState(null);

    const payAppointmentOnline = async (a, doc) => {
        const amount = Number(doc?.consultation_fee || 0);
        if (!a?.id || !amount || amount <= 0) {
            toast({ title: 'بيانات الدفع غير صالحة', variant: 'destructive' });
            return;
        }

        setPayingAppointmentId(a.id);
        try {
            const invoiceNumber = a.invoice_number || `APT-${String(a.id).slice(-10).toUpperCase()}`;

            let invoice = null;
            if (a.invoice_id) {
                invoice = (await apiClient.entities.Invoice.list('-created_date', 500))
                    .find((x) => x.id === a.invoice_id);
            }
            if (!invoice) {
                invoice = await apiClient.entities.Invoice.create({
                    invoice_number: invoiceNumber,
                    patient_id: user.id,
                    patient_name: user.full_name || user.email,
                    doctor_id: doc?.id || a.doctor_id || '',
                    doctor_name: a.doctor_name,
                    consultation_fee: amount,
                    medicine_fee: 0,
                    lab_fee: 0,
                    radiology_fee: 0,
                    discount: 0,
                    tax: 0,
                    total: amount,
                    payment_method: 'online',
                    status: 'pending',
                    invoice_date: new Date().toISOString().split('T')[0],
                    appointment_id: a.id,
                    center_id: a.center_id || '',
                });
                await apiClient.entities.Appointment.update(a.id, {
                    invoice_id: invoice.id,
                    invoice_number,
                    payment_method: 'online',
                    payment_status: 'pending',
                });
            }

            const response = await fetch('/api/paymob/create-intention', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: Math.round(amount * 100),
                    invoiceNumber,
                    customerName: user.full_name || user.email || 'Patient',
                    email: user.email || '',
                    phone: user.phone || '',
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.checkoutUrl) {
                throw new Error(data.details?.detail || data.error || 'تعذر إنشاء عملية الدفع');
            }

            sessionStorage.setItem('medixflow_paymob_invoice', invoiceNumber);
            sessionStorage.setItem('medixflow_paymob_last', JSON.stringify({
                invoiceNumber,
                intentionId: data.intentionId,
                appointmentId: a.id,
            }));
            window.location.href = data.checkoutUrl;
        } catch (e) {
            toast({ title: 'تعذر بدء الدفع', description: e.message, variant: 'destructive' });
        } finally {
            setPayingAppointmentId(null);
        }
    };

    const cancel = async (a) => {
        if (a.status === 'cancelled') return;
        try {
            await apiClient.entities.Appointment.update(a.id, {
                status: 'cancelled',
                payment_status: 'unpaid',
            });
            await pushNotification({
                type: 'appointment_cancelled',
                title: 'تم إلغاء موعد',
                message: `موعدك مع ${a.doctor_name} بتاريخ ${a.appointment_date} الساعة ${a.appointment_time} أُلغي.`,
                targetUserId: user.id,
            });
            toast({ title: 'تم إلغاء الموعد' });
            load();
        } catch (e) {
            toast({ title: 'تعذّر الإلغاء', description: e.message, variant: 'destructive' });
        }
    };

    const activeCount = mine.filter((a) => ['pending', 'confirmed'].includes(a.status)).length;

    const resSlots = useMemo(() => {
        if (!reschedule) return [];
        const doc = doctorMap[reschedule.doctor_name] || {};
        return generateSlots(doc.working_hours_start, doc.working_hours_end, doc.appointment_duration || 30);
    }, [reschedule, doctorMap]);

    const openReschedule = (a) => {
        setReschedule(a);
        setResDate(a.appointment_date || todayStr);
        setResTime(a.appointment_time || '');
    };

    const confirmReschedule = async () => {
        if (!reschedule || !resDate || !resTime) return;
        try {
            await apiClient.entities.Appointment.update(reschedule.id, {
                appointment_date: resDate,
                appointment_time: resTime,
                status: 'rescheduled',
            });
            toast({ title: 'تمت إعادة الجدولة' });
            setReschedule(null);
            load();
        } catch (e) {
            toast({ title: 'تعذّر', description: e.message, variant: 'destructive' });
        }
    };

    return (
        <div className="space-y-6 max-w-3xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">مواعيدي</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        مواعيدك أنت فقط — {mine.length} إجمالي · {activeCount} نشط
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={() => setShowReport(true)} className="px-4 py-2.5 rounded-xl bg-destructive/10 text-destructive text-sm font-semibold flex items-center gap-2 hover:bg-destructive/20">
                        <AlertTriangle className="w-4 h-4" /> الإبلاغ عن مشكلة
                    </button>
                    <Link to="/available-doctors" className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                        <CalendarCheck className="w-4 h-4" /> حجز موعد جديد
                    </Link>
                </div>
            </div>

            {appointments === null ? (
                <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />)}</div>
            ) : mine.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <CalendarDays className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">لا توجد مواعيد لك بعد.</p>
                    <Link to="/available-doctors" className="inline-block mt-4 text-sm font-semibold text-primary hover:underline">احجز موعدك الأول ←</Link>
                </div>
            ) : (
                <div className="space-y-3">
                    {mine.map((a, i) => {
                        const doc = doctorMap[a.doctor_name] || {};
                        const { queueNumber, remaining } = queueInfo(a);
                        const isActive = ['pending', 'confirmed'].includes(a.status);
                        return (
                            <motion.div
                                key={a.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.04 }}
                                className="glass-card rounded-2xl p-5 space-y-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-11 rounded-xl gradient-soft flex items-center justify-center shrink-0">
                                            <Stethoscope className="w-5 h-5 text-primary" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-heading font-semibold truncate">{a.doctor_name}</p>
                                            <p className="text-xs text-muted-foreground truncate">{a.department || doc.specialization || 'عام'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <StatusBadge status={a.status} />
                                        <span className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${PAYMENT_STYLE[a.payment_status] || PAYMENT_STYLE.pending}`}>
                                            {a.payment_status === 'paid' ? 'مدفوع' : a.payment_status === 'unpaid' ? 'غير مدفوع' : 'معلّق'}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                                    <Info icon={CalendarDays} label="التاريخ" value={formatDate(a.appointment_date, lang)} />
                                    <Info icon={Clock} label="الموعد" value={a.appointment_time || '—'} />
                                    <Info icon={Building2} label="العيادة" value={a.clinic_name || doc.clinic_name || '—'} />
                                    <Info icon={Hash} label="رقم الدور" value={`#${queueNumber}`} />
                                    <Info icon={Users} label="متبقٍ قبلك" value={`${remaining} مريض`} />
                                    <Info icon={Wallet} label="سعر الكشف" value={formatCurrency(doc.consultation_fee || 0, lang)} />
                                </div>

                                {isActive && (
                                    <div className="flex justify-end gap-2 pt-1 border-t border-border/40">
                                        {a.payment_status !== 'paid' && (
                                            <button
                                                onClick={() => payAppointmentOnline(a, doc)}
                                                disabled={payingAppointmentId === a.id}
                                                className="text-xs font-semibold text-primary px-3 py-1.5 rounded-lg hover:bg-primary/10 flex items-center gap-1.5 disabled:opacity-60"
                                            >
                                                {payingAppointmentId === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wallet className="w-3.5 h-3.5" />}
                                                دفع أونلاين
                                            </button>
                                        )}
                                        <button
                                            onClick={() => openReschedule(a)}
                                            className="text-xs font-semibold text-primary px-3 py-1.5 rounded-lg hover:bg-primary/10 flex items-center gap-1.5"
                                        >
                                            <CalendarClock className="w-3.5 h-3.5" /> إعادة الجدولة
                                        </button>
                                        <button
                                            onClick={() => cancel(a)}
                                            className="text-xs font-semibold text-destructive px-3 py-1.5 rounded-lg hover:bg-destructive/10 flex items-center gap-1.5"
                                        >
                                            <X className="w-3.5 h-3.5" /> إلغاء الموعد
                                        </button>
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            )}

            <AnimatePresence>
                {reschedule && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setReschedule(null)}
                        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="glass-card rounded-2xl w-full max-w-md p-6"
                        >
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="font-heading font-bold text-lg">إعادة جدولة الموعد</h2>
                                <button onClick={() => setReschedule(null)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                            </div>
                            <p className="text-sm text-muted-foreground mb-4">{reschedule.doctor_name}</p>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">التاريخ الجديد</label>
                                    <input type="date" value={resDate} min={todayStr} onChange={(e) => setResDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">الموعد الجديد</label>
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto scrollbar-thin">
                                        {resSlots.map((s) => (
                                            <button key={s} onClick={() => setResTime(s)}
                                                className={`py-2 rounded-lg text-sm font-semibold ${resTime === s ? 'gradient-primary text-white' : 'bg-muted text-muted-foreground hover:bg-primary/10'}`}>{s}</button>
                                        ))}
                                        {resSlots.length === 0 && <p className="col-span-full text-sm text-muted-foreground">لا توجد مواعيد متاحة.</p>}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button onClick={() => setReschedule(null)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">إلغاء</button>
                                <button onClick={confirmReschedule} disabled={!resDate || !resTime} className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold disabled:opacity-50">تأكيد</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <HelpModal open={showReport} onClose={() => setShowReport(false)} mode="patient"
                centerId={user?.center_id || ''} centerName="" userId={user?.id} userEmail={user?.email} userName={user?.full_name} />
        </div>
    );
}

function Info({ icon: Icon, label, value }) {
    return (
        <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className="text-sm font-semibold truncate">{value}</p>
            </div>
        </div>
    );
}