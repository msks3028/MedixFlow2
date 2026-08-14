import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Shield, Stethoscope, Users, CalendarDays, DollarSign, CheckCircle2, AlertTriangle, Bell, Activity, LifeBuoy, Ticket } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useEntitySync } from '@/hooks/useEntitySync';
import StatCard from '@/components/StatCard';
import { formatCurrency, formatDate, formatDateTime, initials } from '@/lib/format';
import { useLang } from '@/lib/LangContext';
import StatusBadge from '@/components/StatusBadge';

export default function PlatformStats() {
    const { lang } = useLang();
    const [centers, setCenters] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [appts, setAppts] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [tickets, setTickets] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [admins, setAdmins] = useState(0);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        try {
            const [c, d, p, a, i, al, u, tk, nf] = await Promise.all([
                apiClient.entities.MedicalCenter.list('-created_date', 300),
                apiClient.entities.Doctor.list('-created_date', 300),
                apiClient.entities.Patient.list('-created_date', 300),
                apiClient.entities.Appointment.list('-created_date', 300),
                apiClient.entities.Invoice.list('-created_date', 300),
                apiClient.entities.SystemAlert.list('-created_date', 300),
                apiClient.entities.User.list('-created_date', 300),
                apiClient.entities.SupportTicket.list('-created_date', 300),
                apiClient.entities.Notification.list('-created_date', 50),
            ]);
            setCenters(c || []); setDoctors(d || []); setPatients(p || []);
            setAppts(a || []); setInvoices(i || []);
            setAlerts((al || []).filter((x) => !x.is_resolved));
            setTickets(tk || []); setNotifications(nf || []);
            setAdmins((u || []).filter((x) => x.center_role === 'center_admin').length);
        } catch (e) { /* best-effort */ }
        setLoading(false);
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['MedicalCenter', 'Doctor', 'Patient', 'Appointment', 'Invoice', 'SystemAlert', 'User', 'SupportTicket', 'Notification'], load);

    const today = new Date().toISOString().split('T')[0];

    const stats = useMemo(() => ({
        centers: centers.length,
        admins,
        active: centers.filter((c) => (c.status || 'active') === 'active' && !(c.expiry_date && c.expiry_date < today)).length,
        expired: centers.filter((c) => c.status === 'expired' || (c.expiry_date && c.expiry_date < today)).length,
        suspended: centers.filter((c) => c.status === 'suspended').length,
        doctors: doctors.length,
        patients: patients.length,
        appts: appts.length,
        revenue: invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
        notifications: notifications.length,
        problems: alerts.filter((a) => a.severity === 'error' || a.severity === 'critical').length,
        tickets: tickets.length,
        openIssues: tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
    }), [centers, doctors, patients, appts, invoices, alerts, admins, today, tickets, notifications]);

    const latest = useMemo(() => ({
        bookings: [...appts].sort((a, b) => (b.created_date || '').localeCompare(a.created_date || '')).slice(0, 5),
        payments: [...invoices].filter((i) => i.status === 'paid').sort((a, b) => (b.created_date || '').localeCompare(a.created_date || '')).slice(0, 5),
        notifications: [...notifications].sort((a, b) => (b.created_date || '').localeCompare(a.created_date || '')).slice(0, 5),
        errors: [...alerts].filter((a) => a.severity === 'error' || a.severity === 'critical').slice(0, 5),
    }), [appts, invoices, notifications, alerts]);

    const centerName = (id) => (centers.find((c) => c.id === id) || {}).name || '—';

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard title="Total Centers" value={stats.centers} icon={Building2} delay={0.05} />
                <StatCard title="Active Centers" value={stats.active} icon={CheckCircle2} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.1} />
                <StatCard title="Expired Centers" value={stats.expired} icon={AlertTriangle} gradient="bg-gradient-to-br from-amber-400 to-orange-500" delay={0.15} />
                <StatCard title="Center Admins" value={stats.admins} icon={Shield} gradient="gradient-accent" delay={0.2} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard title="Total Doctors" value={stats.doctors} icon={Stethoscope} delay={0.25} />
                <StatCard title="Total Patients" value={stats.patients} icon={Users} delay={0.3} />
                <StatCard title="Total Bookings" value={stats.appts} icon={CalendarDays} delay={0.35} />
                <StatCard title="Platform Revenue" value={formatCurrency(stats.revenue, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.4} />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard title="Support Tickets" value={stats.tickets} icon={Ticket} delay={0.45} />
                <StatCard title="Open Issues" value={stats.openIssues} icon={LifeBuoy} gradient="bg-gradient-to-br from-rose-400 to-pink-600" delay={0.5} />
                <StatCard title="Notifications" value={stats.notifications} icon={Bell} delay={0.55} />
                <StatCard title="Critical Errors" value={stats.problems} icon={Activity} gradient="bg-gradient-to-br from-red-500 to-rose-600" delay={0.6} />
            </div>

            {/* Latest activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Panel title="Latest Bookings" icon={CalendarDays}>
                    {latest.bookings.length === 0 ? <Empty /> : latest.bookings.map((a) => (
                        <Row key={a.id} left={initials(a.patient_name)} title={a.patient_name} sub={`${a.doctor_name} · ${a.center_name || centerName(a.center_id)}`} right={<StatusBadge status={a.status} />} />
                    ))}
                </Panel>
                <Panel title="Latest Payments" icon={DollarSign}>
                    {latest.payments.length === 0 ? <Empty /> : latest.payments.map((inv) => (
                        <Row key={inv.id} left={`${formatCurrency(inv.total || 0, lang)}`} title={inv.patient_name} sub={inv.center_id ? centerName(inv.center_id) : ''} right={<span className="text-xs font-semibold text-accent">مدفوع</span>} />
                    ))}
                </Panel>
                <Panel title="Recent Notifications" icon={Bell}>
                    {latest.notifications.length === 0 ? <Empty /> : latest.notifications.map((n) => (
                        <Row key={n.id} left={<Bell className="w-4 h-4 text-primary" />} title={n.title} sub={n.center_name || centerName(n.center_id)} right={<span className="text-[10px] text-muted-foreground">{n.created_date ? formatDateTime(n.created_date, lang) : ''}</span>} />
                    ))}
                </Panel>
                <Panel title="Latest Errors" icon={Activity}>
                    {latest.errors.length === 0 ? <Empty /> : latest.errors.map((al) => (
                        <Row key={al.id} left={<AlertTriangle className="w-4 h-4 text-destructive" />} title={al.title} sub={al.center_name || centerName(al.center_id)} right={<span className="text-[10px] text-muted-foreground">{al.timestamp ? formatDateTime(al.timestamp, lang) : ''}</span>} />
                    ))}
                </Panel>
            </div>
        </div>
    );
}

function Panel({ title, icon: Icon, children }) {
    return (
        <div className="glass-card rounded-2xl p-5">
            <h3 className="font-heading font-semibold mb-3 flex items-center gap-2"><Icon className="w-4 h-4 text-primary" /> {title}</h3>
            <div className="space-y-2">{children}</div>
        </div>
    );
}
function Row({ left, title, sub, right }) {
    return (
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-muted/40">
            <div className="w-9 h-9 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary shrink-0">{left}</div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{title}</p>
                {sub && <p className="text-xs text-muted-foreground truncate">{sub}</p>}
            </div>
            <div className="shrink-0">{right}</div>
        </div>
    );
}
function Empty() {
    return <p className="text-sm text-muted-foreground text-center py-6">لا توجد بيانات.</p>;
}