import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Stethoscope, User, CalendarDays, Clock, CheckCircle2, ChevronLeft, Star, CreditCard, Building2,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatCurrency } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { pushNotification } from '@/lib/notify';
import { pushSystemAlert } from '@/lib/alerts';

const STEPS = ['التخصص', 'الطبيب', 'التاريخ', 'الموعد', 'التأكيد'];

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
    return slots.length ? slots : ['09:00', '09:30', '10:00', '10:30', '11:00'];
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDays = (s) => (!s ? 'كل الأيام' : s.split(',').filter(Boolean).map(Number).map((i) => DAY_LABELS[i]).filter(Boolean).join('، '));

export default function BookAppointment() {
    const [params] = useSearchParams();
    const { user } = useAuth();
    const { toast } = useToast();
    const { lang } = useLang();

    const [doctors, setDoctors] = useState(null);
    const [appointments, setAppointments] = useState([]);
    const [step, setStep] = useState(0);
    const [specialty, setSpecialty] = useState('');
    const [doctor, setDoctor] = useState(null);
    const todayStr = new Date().toISOString().split('T')[0];
    const [date, setDate] = useState(todayStr);
    const [time, setTime] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('clinic');
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(null);

    const load = async () => {
        try {
            const [docs, appts] = await Promise.all([
                apiClient.entities.Doctor.list('-created_date', 100),
                apiClient.entities.Appointment.list('-created_date', 200),
            ]);
            setDoctors(docs);
            setAppointments(appts);
            const preId = params.get('doctor');
            if (preId) {
                const d = (docs || []).find((x) => x.id === preId);
                if (d) {
                    setDoctor(d);
                    setSpecialty(d.specialization || '');
                    setStep(2);
                }
            }
        } catch (e) {
            setDoctors([]);
        }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Doctor', 'Appointment'], load);

    const specialties = useMemo(() => {
        const s = new Set((doctors || []).filter((d) => !user?.center_id || d.center_id === user.center_id).map((d) => d.specialization).filter(Boolean));
        return Array.from(s);
    }, [doctors]);

    const doctorsBySpecialty = useMemo(() => {
        return (doctors || []).filter((d) =>
            (d.availability_status || 'available_today') === 'available_today' &&
            (!user?.center_id || d.center_id === user.center_id) &&
            (!specialty || d.specialization === specialty)
        );
    }, [doctors, specialty]);

    const bookedTimes = useMemo(() => {
        if (!doctor || !date) return new Set();
        return new Set(
            appointments
                .filter((a) => a.doctor_name === doctor.full_name && a.appointment_date === date && a.status !== 'cancelled')
                .map((a) => a.appointment_time)
        );
    }, [appointments, doctor, date]);

    const slots = useMemo(() => {
        if (!doctor) return [];
        const days = doctor.available_days ? String(doctor.available_days).split(',').filter(Boolean).map(Number) : [];
        const wd = new Date(date).getDay();
        if (days.length && !days.includes(wd)) return [];
        return generateSlots(doctor.working_hours_start, doctor.working_hours_end, doctor.appointment_duration || 30);
    }, [doctor, date]);

    const confirm = async () => {
        if (!doctor || !date || !time) return;
        if (!user?.id) { toast({ title: 'يجب تسجيل الدخول للحجز', variant: 'destructive' }); return; }

        const consultationFee = Number(doctor.consultation_fee || 0);
        if (!Number.isFinite(consultationFee) || consultationFee < 0) {
            toast({
                title: 'سعر الكشف غير صالح',
                description: 'تحقق من سعر الكشف للطبيب قبل تأكيد الحجز.',
                variant: 'destructive',
            });
            return;
        }

        if (paymentMethod === 'online' && consultationFee <= 0) {
            toast({
                title: 'الدفع أونلاين غير متاح',
                description: 'يجب تحديد سعر كشف أكبر من صفر للدفع الإلكتروني.',
                variant: 'destructive',
            });
            return;
        }

        setSubmitting(true);
        let appointment = null;

        try {
            const queueBefore = appointments.filter(
                (a) => a.doctor_name === doctor.full_name && a.appointment_date === date && (a.appointment_time || '') < time
            ).length;

            const isOnline = paymentMethod === 'online';
            const paymentMethodLabel = isOnline ? 'دفع أونلاين' : 'الدفع عند العيادة';

            // Create the appointment as pending. The clinic can confirm it later.
            // For online payments it stays pending until Paymob confirms payment.
            appointment = await apiClient.entities.Appointment.create({
                patient_id: user.id,
                patient_name: user.full_name || user.email,
                doctor_id: doctor.id,
                doctor_name: doctor.full_name,
                department: doctor.specialization,
                appointment_date: date,
                appointment_time: time,
                duration_minutes: doctor.appointment_duration || 30,
                status: 'pending',
                payment_status: isOnline ? 'pending' : 'unpaid',
                payment_method: isOnline ? 'online' : 'cash',
                reason: `حجز عبر بوابة المرضى - ${paymentMethodLabel}`,
                center_id: doctor.center_id || '',
                center_name: doctor.center_name || '',
            });

            const invoiceNumber = `APT-${String(appointment.id).slice(-10).toUpperCase()}`;

            // Keep an invoice for both payment choices. For clinic payment it remains
            // unpaid and can be settled by the clinic later.
            const invoice = await apiClient.entities.Invoice.create({
                invoice_number: invoiceNumber,
                patient_id: user.id,
                patient_name: user.full_name || user.email,
                doctor_id: doctor.id,
                doctor_name: doctor.full_name,
                consultation_fee: consultationFee,
                medicine_fee: 0,
                lab_fee: 0,
                radiology_fee: 0,
                discount: 0,
                tax: 0,
                total: consultationFee,
                payment_method: isOnline ? 'online' : 'cash',
                status: 'pending',
                invoice_date: new Date().toISOString().split('T')[0],
                appointment_id: appointment.id,
                center_id: doctor.center_id || '',
            });

            await apiClient.entities.Appointment.update(appointment.id, {
                invoice_id: invoice.id,
                invoice_number: invoiceNumber,
            });

            if (isOnline) {
                // Ask the server to create a Paymob hosted checkout session.
                // The secret key stays server-side; the browser receives only the checkout URL.
                const response = await fetch('/api/paymob/create-intention', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        amount: Math.round(consultationFee * 100),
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
                    appointmentId: appointment.id,
                }));

                await pushNotification({
                    type: 'appointment_booked',
                    title: 'يوجد حجز جديد بانتظار الدفع',
                    message: `مريض جديد حجز مع ${doctor.full_name} — ${date} الساعة ${time}. الدفع الإلكتروني بانتظار التأكيد.`,
                    centerId: doctor.center_id || '',
                    centerName: doctor.center_name || '',
                    patientName: user?.full_name || user?.email || '',
                    doctorName: doctor.full_name,
                    refDate: date, refTime: time, statusText: 'pending',
                });

                window.location.href = data.checkoutUrl;
                return;
            }

            // Clinic payment: no payment gateway is opened.
            await pushNotification({
                type: 'appointment_booked',
                title: 'يوجد حجز جديد - الدفع عند العيادة',
                message: `مريض جديد حجز مع ${doctor.full_name} — ${date} الساعة ${time}. طريقة الدفع: عند العيادة.`,
                centerId: doctor.center_id || '',
                centerName: doctor.center_name || '',
                patientName: user?.full_name || user?.email || '',
                doctorName: doctor.full_name,
                refDate: date, refTime: time, statusText: 'pending',
            });

            setSuccess({ doctor, date, time, queueBefore, paymentMethod: 'clinic' });
        } catch (e) {
            toast({
                title: 'تعذر تأكيد الحجز',
                description: e.message,
                variant: 'destructive',
            });

            if (appointment?.id) {
                await apiClient.entities.Appointment.update(appointment.id, {
                    payment_status: paymentMethod === 'online' ? 'pending' : 'unpaid',
                }).catch(() => {});
            }

            await pushSystemAlert({
                centerId: doctor?.center_id || '',
                severity: 'error',
                category: 'payment',
                title: 'تعذر إتمام الحجز',
                message: `المريض ${user?.email} — الطبيب ${doctor?.full_name} — ${e.message || 'خطأ غير معروف'}`,
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (success) {
        return (
            <div className="max-w-lg mx-auto glass-card rounded-2xl p-8 text-center mt-8">
                <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-9 h-9 text-accent" />
                </div>
                <h2 className="font-heading font-bold text-xl">تم إنشاء الحجز</h2>
                <p className="text-sm text-muted-foreground mt-1">
                    {success.paymentMethod === 'clinic'
                        ? `تم تسجيل الحجز. الدفع عند العيادة، وسيتم تأكيد الموعد من المركز.`
                        : `جاري تحويلك إلى بوابة الدفع الإلكتروني لإتمام الحجز مع ${success.doctor.full_name}`}
                </p>
                <div className="mt-4 p-4 rounded-xl bg-muted/50 text-right">
                    <p className="text-sm">التاريخ: <span className="font-semibold">{new Date(success.date).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}</span></p>
                    <p className="text-sm mt-1">الموعد: <span className="font-semibold">{success.time}</span></p>
                    <p className="text-sm mt-1">سعر الكشف: <span className="font-semibold">{formatCurrency(success.doctor.consultation_fee || 0, lang)}</span></p>
                    <p className="text-sm mt-2 flex items-center gap-1.5"><Clock className="w-4 h-4 text-primary" /> متبقي قبلك <span className="font-bold text-primary">{success.queueBefore}</span> مريض</p>
                </div>
                <div className="flex gap-3 mt-5">
                    <Link to="/" className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">الرئيسية</Link>
                    <Link to="/available-doctors" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold">حجز آخر</Link>
                </div>
            </div>
        );
    }

    if (doctors === null) {
        return <div className="h-40 rounded-2xl bg-muted animate-pulse" />;
    }

    return (
        <div className="space-y-6 max-w-3xl mx-auto">
            <div>
                <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">حجز موعد</h1>
                <p className="text-muted-foreground text-sm mt-1">اتبع الخطوات لحجز موعدك — البيانات محدّثة لحظيًا من قاعدة البيانات.</p>
            </div>

            {/* Stepper */}
            <div className="flex items-center gap-1 glass-card rounded-2xl p-3 overflow-x-auto scrollbar-thin">
                {STEPS.map((label, i) => (
                    <div key={label} className="flex items-center gap-1 flex-1 min-w-0">
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 ${i === step ? 'gradient-primary text-white' : i < step ? 'bg-accent/10 text-accent' : 'text-muted-foreground'}`}>
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${i === step ? 'bg-white/20' : i < step ? 'bg-accent text-white' : 'bg-muted'}`}>{i < step ? '✓' : i + 1}</span>
                            {label}
                        </div>
                        {i < STEPS.length - 1 && <div className={`h-px flex-1 ${i < step ? 'bg-accent' : 'bg-border'}`} />}
                    </div>
                ))}
            </div>

            {/* Step 1: Specialty */}
            {step === 0 && (
                <div className="space-y-3">
                    <h3 className="font-heading font-semibold flex items-center gap-2"><Stethoscope className="w-5 h-5 text-primary" /> اختر التخصص</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {specialties.map((s) => (
                            <button key={s} onClick={() => { setSpecialty(s); setStep(1); }}
                                className={`p-4 rounded-2xl text-sm font-semibold transition-all ${specialty === s ? 'gradient-primary text-white shadow-lg shadow-primary/30' : 'glass-card hover:bg-primary/10'}`}>
                                {s}
                            </button>
                        ))}
                    </div>
                    {specialties.length === 0 && <p className="text-sm text-muted-foreground">لا توجد تخصصات بعد.</p>}
                </div>
            )}

            {/* Step 2: Doctor */}
            {step === 1 && (
                <div className="space-y-3">
                    <h3 className="font-heading font-semibold flex items-center gap-2"><User className="w-5 h-5 text-primary" /> اختر الطبيب</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {doctorsBySpecialty.map((d) => (
                            <button key={d.id} onClick={() => { setDoctor(d); setStep(2); }}
                                className="glass-card rounded-2xl p-4 text-right hover:shadow-lg transition-all">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-xl gradient-soft flex items-center justify-center text-sm font-bold text-primary">{d.full_name?.[0] || '؟'}</div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold truncate">{d.full_name}</p>
                                        <p className="text-xs text-muted-foreground truncate">{d.specialization}</p>
                                        <p className="text-[11px] text-muted-foreground truncate">{d.clinic_name || 'بدون عيادة'} · أيام: {fmtDays(d.available_days)}</p>
                                        <div className="flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-amber-400 text-amber-400" /><span className="text-[11px]">{d.rating || 5}.0</span></div>
                                    </div>
                                    <span className="text-sm font-bold text-primary">{formatCurrency(d.consultation_fee || 0, lang)}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                    {doctorsBySpecialty.length === 0 && <p className="text-sm text-muted-foreground">لا يوجد أطباء متاحون في هذا التخصص.</p>}
                    <button onClick={() => setStep(0)} className="text-xs font-semibold text-primary hover:underline">← رجوع لاختيار التخصص</button>
                </div>
            )}

            {/* Step 3: Date */}
            {step === 2 && doctor && (
                <div className="space-y-3">
                    <h3 className="font-heading font-semibold flex items-center gap-2"><CalendarDays className="w-5 h-5 text-primary" /> اختر التاريخ</h3>
                    <div className="glass-card rounded-2xl p-4 space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl gradient-soft flex items-center justify-center text-sm font-bold text-primary shrink-0">{doctor.full_name?.[0] || '؟'}</div>
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold truncate">{doctor.full_name}</p>
                                <p className="text-xs text-muted-foreground truncate">{doctor.specialization} · {doctor.clinic_name || 'بدون عيادة'}</p>
                            </div>
                            <span className="text-sm font-bold text-primary shrink-0">{formatCurrency(doctor.consultation_fee || 0, lang)}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground pt-2 border-t border-border/40">
                            <span>أيام العمل: {fmtDays(doctor.available_days)}</span>
                            <span>ساعات: {doctor.working_hours_start || '09:00'} - {doctor.working_hours_end || '17:00'}</span>
                            <span>مدة الكشف: {doctor.appointment_duration || 30} د</span>
                        </div>
                        <input type="date" value={date} min={todayStr} onChange={(e) => { setDate(e.target.value); setTime(''); }}
                            className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                    </div>
                    <button onClick={() => setStep(doctor && params.get('doctor') ? 0 : 1)} className="text-xs font-semibold text-primary hover:underline">← رجوع</button>
                    <div className="flex justify-end">
                        <button onClick={() => setStep(3)} className="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">التالي <ChevronLeft className="w-4 h-4 inline" /></button>
                    </div>
                </div>
            )}

            {/* Step 4: Time */}
            {step === 3 && doctor && (
                <div className="space-y-3">
                    <h3 className="font-heading font-semibold flex items-center gap-2"><Clock className="w-5 h-5 text-primary" /> اختر الموعد المتاح</h3>
                    <p className="text-xs text-muted-foreground">ساعات العمل: {doctor.working_hours_start || '09:00'} - {doctor.working_hours_end || '17:00'} · مدة الكشف: {doctor.appointment_duration || 30} دقيقة</p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {slots.map((s) => {
                            const taken = bookedTimes.has(s);
                            return (
                                <button key={s} disabled={taken} onClick={() => setTime(s)}
                                    className={`py-2.5 rounded-lg text-sm font-semibold transition-all ${taken ? 'bg-muted text-muted-foreground/40 line-through cursor-not-allowed' : time === s ? 'gradient-primary text-white' : 'bg-muted text-muted-foreground hover:bg-primary/10'}`}>
                                    {s}
                                </button>
                            );
                        })}
                    </div>
                    {slots.length === 0 && <p className="text-sm text-muted-foreground">لا توجد مواعيد متاحة في ساعات العمل المحددة.</p>}
                    <button onClick={() => setStep(2)} className="text-xs font-semibold text-primary hover:underline">← رجوع لاختيار التاريخ</button>
                    <div className="flex justify-end">
                        <button onClick={() => setStep(4)} disabled={!time} className="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30 disabled:opacity-50">التالي <ChevronLeft className="w-4 h-4 inline" /></button>
                    </div>
                </div>
            )}

            {/* Step 5: Confirm */}
            {step === 4 && doctor && (
                <div className="space-y-3">
                    <h3 className="font-heading font-semibold flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-primary" /> مراجعة وتأكيد الحجز</h3>
                    <div className="glass-card rounded-2xl p-5 space-y-3">
                        <Row label="الطبيب" value={doctor.full_name} />
                        <Row label="التخصص" value={doctor.specialization} />
                        {doctor.clinic_name && <Row label="العيادة" value={doctor.clinic_name} />}
                        <Row label="التاريخ" value={new Date(date).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} />
                        <Row label="الموعد" value={time} />
                        <Row label="سعر الكشف" value={formatCurrency(doctor.consultation_fee || 0, lang)} highlight />
                    </div>

                    <div className="glass-card rounded-2xl p-4 space-y-3">
                        <div className="flex items-center gap-2">
                            <CreditCard className="w-5 h-5 text-primary" />
                            <h4 className="font-heading font-semibold">اختر طريقة الدفع</h4>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('online')}
                                disabled={Number(doctor.consultation_fee || 0) <= 0}
                                className={`p-4 rounded-xl border text-right transition-all ${
                                    paymentMethod === 'online'
                                        ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                                        : 'border-border hover:bg-muted/50'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                <div className="flex items-center gap-3">
                                    <CreditCard className={`w-5 h-5 ${paymentMethod === 'online' ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <div>
                                        <p className="font-semibold text-sm">دفع أونلاين</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">الدفع الآن عبر Paymob</p>
                                    </div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setPaymentMethod('clinic')}
                                className={`p-4 rounded-xl border text-right transition-all ${
                                    paymentMethod === 'clinic'
                                        ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
                                        : 'border-border hover:bg-muted/50'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <Building2 className={`w-5 h-5 ${paymentMethod === 'clinic' ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <div>
                                        <p className="font-semibold text-sm">الدفع عند العيادة</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">احجز الآن وادفع عند الحضور</p>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>

                    <button onClick={() => setStep(3)} className="text-xs font-semibold text-primary hover:underline">← رجوع لاختيار الموعد</button>
                    <button onClick={confirm} disabled={submitting}
                        className="w-full py-3 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30 disabled:opacity-50">
                        {submitting ? 'جارٍ التأكيد…' : paymentMethod === 'online' ? 'متابعة للدفع أونلاين' : 'تأكيد الحجز والدفع عند العيادة'}
                    </button>
                </div>
            )}
        </div>
    );
}

function Row({ label, value, highlight }) {
    return (
        <div className="flex items-center justify-between border-b border-border/40 pb-2 last:border-0">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className={`text-sm font-semibold ${highlight ? 'text-primary text-base' : ''}`}>{value}</span>
        </div>
    );
}