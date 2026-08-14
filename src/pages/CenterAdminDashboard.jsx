import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Building2, Stethoscope, Users, CalendarDays, Wallet, Pill, Clock, ArrowLeft,
    CalendarClock, CalendarX, BadgeDollarSign, FileText, Receipt, BarChart3, MapPin, Phone, Mail,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import { useUserRole } from '@/hooks/useUserRole';
import { useEntitySync } from '@/hooks/useEntitySync';
import { useLang } from '@/lib/LangContext';
import { formatCurrency, formatDate, initials } from '@/lib/format';
import StatCard from '@/components/StatCard';
import StatusBadge from '@/components/StatusBadge';
import { useAuth } from '@/lib/AuthContext';
import { Image } from '@/components/ui/image';
import HelpModal from '@/components/HelpModal';

const MGMT = [
    { to: '/doctors', icon: Stethoscope, label: 'Doctors' },
    { to: '/appointments', icon: CalendarDays, label: 'Appointments' },
    { to: '/patients', icon: Users, label: 'Patients' },
    { to: '/pharmacy', icon: Pill, label: 'Pharmacy' },
    { to: '/billing', icon: Receipt, label: 'Billing' },
    { to: '/prescriptions', icon: FileText, label: 'Prescriptions' },
    { to: '/reports', icon: BarChart3, label: 'Reports' },
];

export default function CenterAdminDashboard() {
    const [params] = useSearchParams();
    const { superAdmin, myCenter, myCenterId } = useUserRole();
    const { user } = useAuth();
    const { lang } = useLang();
    const [showHelp, setShowHelp] = useState(false);

    const scopeCenterId = superAdmin ? (params.get('center') || '') : myCenterId;

    const [center, setCenter] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [appts, setAppts] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [meds, setMeds] = useState([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        if (!scopeCenterId) { setLoading(false); return; }
        try {
            const [d, p, a, i, m] = await Promise.all([
                apiClient.entities.Doctor.list('-created_date', 300),
                apiClient.entities.Patient.list('-created_date', 300),
                apiClient.entities.Appointment.list('-created_date', 300),
                apiClient.entities.Invoice.list('-created_date', 300),
                apiClient.entities.Medicine.list('-created_date', 300),
            ]);
            setDoctors((d || []).filter((x) => x.center_id === scopeCenterId));
            setPatients((p || []).filter((x) => x.center_id === scopeCenterId));
            setAppts((a || []).filter((x) => x.center_id === scopeCenterId));
            setInvoices((i || []).filter((x) => x.center_id === scopeCenterId));
            setMeds((m || []).filter((x) => x.center_id === scopeCenterId));
        } catch (e) { /* best-effort */ }
        finally { setLoading(false); }
    };

    useEffect(() => {
        if (superAdmin) {
            apiClient.entities.MedicalCenter.list('-created_date', 300)
                .then((list) => setCenter((list || []).find((c) => c.id === scopeCenterId) || null))
                .catch(() => setCenter(null));
        } else {
            setCenter(myCenter || null);
        }
        load();
    }, [scopeCenterId, superAdmin, myCenter]);
    useEntitySync(['Doctor', 'Patient', 'Appointment', 'Invoice', 'Medicine', 'MedicalCenter'], load);

    const today = new Date().toISOString().split('T')[0];

    const stats = useMemo(() => ({
        doctors: doctors.length,
        patients: patients.length,
        todayAppts: appts.filter((a) => a.appointment_date === today).length,
        upcoming: appts.filter((a) => (a.appointment_date || '') >= today && ['pending', 'confirmed'].includes(a.status)).length,
        cancelled: appts.filter((a) => a.status === 'cancelled').length,
        revenue: invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
        paidCount: invoices.filter((i) => i.status === 'paid').length,
        pendingPay: invoices.filter((i) => i.status === 'pending').length,
        lowStock: meds.filter((m) => (m.stock_quantity || 0) <= (m.low_stock_threshold || 10)).length,
    }), [doctors, patients, appts, invoices, meds, today]);

    const recent = useMemo(
        () => [...appts].sort((a, b) => (b.appointment_date || '').localeCompare(a.appointment_date || '')).slice(0, 6),
        [appts]
    );

    if (!scopeCenterId) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
                <Building2 className="w-12 h-12 text-muted-foreground/30 mb-3" />
                <h1 className="text-xl font-heading font-bold">Select a Medical Center</h1>
                <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                    Open a center from the Platform Dashboard to manage it. Use the “Manage” button on any center.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight flex items-center gap-2">
                        <Building2 className="w-7 h-7 text-primary" /> {center?.name || 'Center Dashboard'}
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">Center Administrator dashboard</p>
                </div>
                <div className="flex items-center gap-2">
                    <StatusBadge status={center?.status || 'active'} />
                    <button onClick={() => setShowHelp(true)} className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-primary/10 text-primary flex items-center gap-1.5 hover:bg-primary/20">طلب مساعدة</button>
                </div>
            </div>

            {/* Center information */}
            <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row gap-4 sm:items-center">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-muted flex items-center justify-center shrink-0">
                    {center?.logo_url ? <Image src={center.logo_url} fittingType="fill" className="w-full h-full" /> : <div className="w-full h-full gradient-soft flex items-center justify-center"><Building2 className="w-8 h-8 text-primary" /></div>}
                </div>
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                    {center?.address && <span className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-4 h-4" /> {center.address}</span>}
                    {center?.phone && <span className="flex items-center gap-2 text-muted-foreground"><Phone className="w-4 h-4" /> {center.phone}</span>}
                    {center?.email && <span className="flex items-center gap-2 text-muted-foreground"><Mail className="w-4 h-4" /> {center.email}</span>}
                    <span className="flex items-center gap-2 text-muted-foreground"><Wallet className="w-4 h-4" /> Plan: {center?.subscription_plan || 'Basic'}</span>
                    {center?.expiry_date && <span className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="w-4 h-4" /> Expires: {formatDate(center.expiry_date, lang)}</span>}
                    {center?.slug && <Link to={`/center/${center.slug}`} target="_blank" className="flex items-center gap-2 text-primary font-semibold hover:underline"><Building2 className="w-4 h-4" /> Public page</Link>}
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Doctors" value={stats.doctors} icon={Stethoscope} delay={0.05} />
                <StatCard title="Patients" value={stats.patients} icon={Users} delay={0.1} />
                <StatCard title="Today's Appointments" value={stats.todayAppts} icon={CalendarDays} gradient="gradient-accent" delay={0.15} />
                <StatCard title="Upcoming" value={stats.upcoming} icon={CalendarClock} gradient="bg-gradient-to-br from-sky-500 to-blue-600" delay={0.2} />
                <StatCard title="Cancelled" value={stats.cancelled} icon={CalendarX} gradient="bg-gradient-to-br from-rose-400 to-pink-600" delay={0.25} />
                <StatCard title="Revenue" value={formatCurrency(stats.revenue, lang)} icon={Wallet} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.3} />
                <StatCard title="Paid Invoices" value={stats.paidCount} icon={BadgeDollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.35} />
                <StatCard title="Pending Payment" value={stats.pendingPay} icon={Clock} gradient="bg-gradient-to-br from-amber-400 to-orange-500" delay={0.4} />
            </div>

            {/* Management sections */}
            <div>
                <h2 className="font-heading font-bold text-lg mb-3">Management</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {MGMT.map((m) => (
                        <Link key={m.to} to={m.to}
                            className="glass-card rounded-2xl p-4 flex flex-col items-center gap-2 hover:shadow-lg hover:bg-primary/5 transition-all">
                            <div className="w-11 h-11 rounded-xl gradient-soft flex items-center justify-center">
                                <m.icon className="w-5 h-5 text-primary" />
                            </div>
                            <span className="text-sm font-semibold">{m.label}</span>
                        </Link>
                    ))}
                </div>
            </div>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-5">
                <h3 className="font-heading font-semibold mb-4 flex items-center gap-2"><CalendarDays className="w-5 h-5 text-primary" /> Recent Appointments</h3>
                {loading ? (
                    <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
                ) : recent.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No appointments yet.</p>
                ) : (
                    <div className="space-y-2">
                        {recent.map((a) => (
                            <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40">
                                <div className="w-9 h-9 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary shrink-0">{initials(a.patient_name)}</div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold truncate">{a.patient_name}</p>
                                    <p className="text-xs text-muted-foreground truncate">{a.doctor_name} · {formatDate(a.appointment_date, lang)} · {a.appointment_time || '—'}</p>
                                </div>
                                <StatusBadge status={a.status} />
                            </div>
                        ))}
                    </div>
                )}
            </motion.div>

            <HelpModal open={showHelp} onClose={() => setShowHelp(false)} mode="admin"
                centerId={center?.id || myCenterId} centerName={center?.name || myCenter?.name || ''}
                adminName={user?.full_name || user?.email} userId={user?.id} userEmail={user?.email} userName={user?.full_name} />
        </div>
    );
}