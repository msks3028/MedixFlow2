import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell,
} from 'recharts';
import {
    CalendarCheck, Clock, UserCheck, Stethoscope, DollarSign,
    TrendingUp, ArrowRight, Activity, Users,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import StatCard from '@/components/StatCard';
import StatusBadge from '@/components/StatusBadge';
import { SkeletonCard } from '@/components/Skeletons';
import { useLang } from '@/lib/LangContext';
import { useAuth } from '@/lib/AuthContext';
import { isSuperAdmin } from '@/lib/super-admin';
import { formatCurrency, initials, formatDateTime } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import PaymentPanel from '@/components/dashboard/PaymentPanel';
import { pushNotification } from '@/lib/notify';

const DEPT_PALETTE = ['hsl(199 89% 48%)', 'hsl(152 76% 40%)', 'hsl(43 96% 56%)', 'hsl(280 65% 60%)', 'hsl(340 75% 55%)', 'hsl(210 70% 55%)'];

export default function Dashboard() {
    const { t, lang } = useLang();
    const { user } = useAuth();
    const [appointments, setAppointments] = useState(null);
    const [patients, setPatients] = useState(null);
    const [doctors, setDoctors] = useState(null);
    const [invoices, setInvoices] = useState(null);
    const [auditLogs, setAuditLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadData = async () => {
        try {
            const [appts, pats, docs, invs, logs] = await Promise.all([
                apiClient.entities.Appointment.list('-created_date', 100),
                apiClient.entities.Patient.list('-created_date', 100),
                apiClient.entities.Doctor.list('-created_date', 100),
                apiClient.entities.Invoice.list('-created_date', 100),
                apiClient.entities.AuditLog.list('-timestamp', 5),
            ]);
            setAppointments(appts);
            setPatients(pats);
            setDoctors(docs);
            setInvoices(invs);
            setAuditLogs(logs || []);
        } catch (e) {
            // tables may be empty — that's fine
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadData(); }, []);
    useEntitySync(['Appointment', 'Patient', 'Doctor', 'Invoice', 'AuditLog'], loadData);

    const superAdmin = isSuperAdmin(user);
    const myDoctor = useMemo(
        () => (doctors || []).find((d) =>
            (d.email && user?.email && d.email.toLowerCase() === user.email.toLowerCase()) ||
            (d.full_name && user?.full_name && d.full_name.trim() === (user?.full_name || '').trim())
        ),
        [doctors, user]
    );
    const isPatient = !superAdmin && !myDoctor;

    const feeMap = useMemo(() => {
        const m = {};
        (doctors || []).forEach((d) => { m[d.full_name] = d.consultation_fee || 0; });
        return m;
    }, [doctors]);

    const scopedAppts = useMemo(() => {
        if (!appointments) return [];
        if (superAdmin) return appointments;
        if (myDoctor) return appointments.filter((a) => a.doctor_name === myDoctor.full_name);
        return appointments.filter((a) => a.patient_id === user?.id || a.patient_name === user?.full_name);
    }, [appointments, superAdmin, myDoctor, user]);

    const scopedInvoices = useMemo(() => {
        if (!invoices) return [];
        if (superAdmin) return invoices;
        if (myDoctor) return invoices.filter((i) => i.doctor_name === myDoctor.full_name);
        return invoices.filter((i) => i.patient_id === user?.id || i.patient_name === user?.full_name);
    }, [invoices, superAdmin, myDoctor, user]);

    const today = new Date().toISOString().split('T')[0];
    const myTodayAppts = useMemo(
        () => scopedAppts.filter((a) => a.appointment_date === today),
        [scopedAppts, today]
    );

    const patientsToday = myTodayAppts.length;
    const waiting = myTodayAppts.filter((a) => ['pending', 'confirmed'].includes(a.status)).length;
    const pendingAmount = myTodayAppts.filter((a) => (a.payment_status || 'pending') !== 'paid').reduce((s, a) => s + (feeMap[a.doctor_name] || 0), 0);
    const collectedAmount = myTodayAppts.filter((a) => a.payment_status === 'paid').reduce((s, a) => s + (feeMap[a.doctor_name] || 0), 0);
    const availableDoctors = (doctors || []).filter((d) => (d.availability_status || 'available_today') === 'available_today').length;

    const revenueData = useMemo(() => {
        return Array.from({ length: 7 }).map((_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const ds = d.toISOString().split('T')[0];
            const revenue = (scopedInvoices || []).filter((inv) => inv.invoice_date === ds).reduce((s, inv) => s + (inv.total || 0), 0);
            const dayPatients = (scopedAppts || []).filter((a) => a.appointment_date === ds).length;
            return { name: d.toLocaleDateString('ar-EG', { weekday: 'short' }), revenue, patients: dayPatients };
        });
    }, [scopedInvoices, scopedAppts]);

    const deptData = useMemo(() => {
        const map = {};
        (scopedAppts || []).forEach((a) => {
            const k = a.department || 'عام';
            map[k] = (map[k] || 0) + 1;
        });
        return Object.entries(map).map(([name, value], i) => ({ name, value, color: DEPT_PALETTE[i % DEPT_PALETTE.length] }));
    }, [scopedAppts]);

    const activities = (auditLogs || []).map((l) => ({
        time: l.timestamp ? formatDateTime(l.timestamp, lang) : '',
        text: `${l.action}${l.details ? ` — ${l.details}` : ''}`,
    }));

    const setPayment = async (a, status) => {
        await apiClient.entities.Appointment.update(a.id, { payment_status: status });
        if (status === 'paid') {
            await pushNotification({
                type: 'payment_completed',
                title: 'تم استلام دفعة',
                message: `دفعة موعد ${a.patient_name} مع ${a.doctor_name} بتاريخ ${a.appointment_date}.`,
                targetUserId: a.patient_id,
            });
        }
        setAppointments((prev) => (prev || []).map((x) => (x.id === a.id ? { ...x, payment_status: status } : x)));
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('dashboard')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        {superAdmin ? 'تحكم شامل بكل بيانات المنصة.' : myDoctor ? `أهلاً د. ${myDoctor.full_name} — لوحة مواعيدك اليوم.` : 'أهلاً بك.'}
                    </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Activity className="w-4 h-4" />
                    {new Date().toLocaleDateString('ar-EG', { weekday: 'long', month: 'long', day: 'numeric' })}
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {loading ? (
                    Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
                ) : (
                    <>
                        {!isPatient && (
                            <StatCard title={t('todayPatients')} value={patientsToday} icon={UserCheck} trend={12} delay={0.05} />
                        )}
                        {!isPatient && (
                            <StatCard title={t('waitingPatients')} value={waiting} icon={Clock} gradient="bg-gradient-to-br from-amber-400 to-orange-500" trend={-3} delay={0.15} />
                        )}

                        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
                            className="glass-card rounded-2xl p-5 flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center"><DollarSign className="w-5 h-5" /></div>
                                <span className="text-xs font-semibold text-accent flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> مدفوعات</span>
                            </div>
                            <div className="mt-3 space-y-1">
                                <p className="text-2xl font-heading font-bold">{formatCurrency(pendingAmount, lang)}</p>
                                <p className="text-[11px] text-muted-foreground">معلّق: {formatCurrency(pendingAmount, lang)} · محصّل: {formatCurrency(collectedAmount, lang)}</p>
                            </div>
                        </motion.div>

                        <Link to="/available-doctors" className="block">
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
                                className="glass-card rounded-2xl p-5 flex flex-col justify-between h-full hover:shadow-lg transition-all cursor-pointer">
                                <div className="flex items-center justify-between">
                                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center"><Users className="w-5 h-5" /></div>
                                    <span className="text-xs font-semibold text-primary flex items-center gap-1">تصفح <ArrowRight className="w-3.5 h-3.5" /></span>
                                </div>
                                <div className="mt-3">
                                    <p className="text-2xl font-heading font-bold">{availableDoctors}</p>
                                    <p className="text-[11px] text-muted-foreground">طبيب متاح اليوم — اضغط للعرض والحجز</p>
                                </div>
                            </motion.div>
                        </Link>
                    </>
                )}
            </div>

            {!isPatient && !loading && (
                <PaymentPanel items={myTodayAppts} feeMap={feeMap} onSetPayment={setPayment} />
            )}

            {superAdmin && !loading && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                        className="glass-card rounded-2xl p-5 lg:col-span-2">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="font-heading font-semibold text-lg">نظرة عامة على الإيرادات</h3>
                                <p className="text-xs text-muted-foreground">آخر ٧ أيام — من قاعدة البيانات</p>
                            </div>
                            <span className="text-sm font-semibold text-accent flex items-center gap-1"><TrendingUp className="w-4 h-4" /> مباشر</span>
                        </div>
                        <ResponsiveContainer width="100%" height={260}>
                            <AreaChart data={revenueData}>
                                <defs>
                                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="hsl(199 89% 48%)" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="hsl(199 89% 48%)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13, fontFamily: 'Tajawal' }} />
                                <Area type="monotone" dataKey="revenue" stroke="hsl(199 89% 48%)" strokeWidth={2.5} fill="url(#revGrad)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </motion.div>

                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                        className="glass-card rounded-2xl p-5">
                        <h3 className="font-heading font-semibold text-lg mb-1">المرضى حسب القسم</h3>
                        <p className="text-xs text-muted-foreground mb-4">توزيع المواعيد — مباشر</p>
                        {deptData.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-12">لا توجد بيانات بعد.</p>
                        ) : (
                            <>
                                <ResponsiveContainer width="100%" height={220}>
                                    <PieChart>
                                        <Pie data={deptData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>
                                            {deptData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                                        </Pie>
                                        <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13, fontFamily: 'Tajawal' }} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="grid grid-cols-2 gap-2 mt-2">
                                    {deptData.map((d) => (
                                        <div key={d.name} className="flex items-center gap-1.5 text-xs">
                                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                                            <span className="text-muted-foreground">{d.name} ({d.value})</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </motion.div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
                    className="glass-card rounded-2xl p-5 lg:col-span-2">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-heading font-semibold text-lg">مواعيد اليوم</h3>
                        <Link to="/appointments" className="text-xs font-semibold text-primary flex items-center gap-1 hover:gap-2 transition-all">
                            عرض الكل <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
                    ) : myTodayAppts.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground text-sm">
                            <CalendarCheck className="w-10 h-10 mx-auto mb-2 opacity-30" />
                            لا توجد مواعيد مجدولة اليوم
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {myTodayAppts.slice(0, 6).map((a) => (
                                <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors">
                                    <div className="w-10 h-10 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary">
                                        {a.appointment_time || '--:--'}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold truncate">{a.patient_name}</p>
                                        <p className="text-xs text-muted-foreground truncate">{a.doctor_name} · {a.department || 'عام'}</p>
                                    </div>
                                    <StatusBadge status={a.status} />
                                </div>
                            ))}
                        </div>
                    )}
                </motion.div>

                {superAdmin && !loading && (
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                        className="glass-card rounded-2xl p-5">
                        <h3 className="font-heading font-semibold text-lg mb-4">{t('recentActivity')}</h3>
                        {activities.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-8">لا يوجد نشاط مسجّل.</p>
                        ) : (
                            <div className="space-y-4">
                                {activities.map((act, i) => (
                                    <div key={i} className="flex gap-3">
                                        <div className="relative flex flex-col items-center">
                                            <div className="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/15" />
                                            {i < activities.length - 1 && <div className="w-px flex-1 bg-border mt-1" />}
                                        </div>
                                        <div className="flex-1 pb-1">
                                            <p className="text-sm leading-snug">{act.text}</p>
                                            <p className="text-[11px] text-muted-foreground mt-0.5">{act.time}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>
                )}
            </div>
        </div>
    );
}