import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Building2, Stethoscope, Users, CalendarDays, DollarSign, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useEntitySync } from '@/hooks/useEntitySync';
import StatCard from '@/components/StatCard';
import { formatCurrency } from '@/lib/format';
import { useLang } from '@/lib/LangContext';

const SEV_STYLE = {
    info: 'bg-blue-500/10 text-blue-600',
    warning: 'bg-amber-500/10 text-amber-600',
    error: 'bg-orange-500/10 text-orange-600',
    critical: 'bg-destructive/10 text-destructive',
};

export default function MonitoringPanel() {
    const { lang } = useLang();
    const [centers, setCenters] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [appts, setAppts] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        try {
            const [c, d, p, a, i, al] = await Promise.all([
                apiClient.entities.MedicalCenter.list('-created_date', 300),
                apiClient.entities.Doctor.list('-created_date', 300),
                apiClient.entities.Patient.list('-created_date', 300),
                apiClient.entities.Appointment.list('-created_date', 300),
                apiClient.entities.Invoice.list('-created_date', 300),
                apiClient.entities.SystemAlert.list('-created_date', 300),
            ]);
            setCenters(c || []); setDoctors(d || []); setPatients(p || []);
            setAppts(a || []); setInvoices(i || []);
            setAlerts((al || []).filter((x) => !x.is_resolved));
        } catch (e) { /* best-effort */ }
        finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['MedicalCenter', 'Doctor', 'Patient', 'Appointment', 'Invoice', 'SystemAlert'], load);

    const today = new Date().toISOString().split('T')[0];

    const stats = useMemo(() => ({
        centers: centers.length,
        active: centers.filter((c) => (c.status || 'active') === 'active' && !(c.expiry_date && c.expiry_date < today)).length,
        expired: centers.filter((c) => c.status === 'expired' || (c.expiry_date && c.expiry_date < today)).length,
        doctors: doctors.length,
        patients: patients.length,
        appts: appts.length,
        revenue: invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
    }), [centers, doctors, patients, appts, invoices, today]);

    const warnings = useMemo(
        () => centers.filter((c) => !doctors.some((d) => d.center_id === c.id)),
        [centers, doctors]
    );

    const resolve = async (a) => {
        await apiClient.entities.SystemAlert.update(a.id, { is_resolved: true });
        load();
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-primary" />
                <div>
                    <h3 className="font-heading font-semibold">{t_local('monitoring', lang)}</h3>
                    <p className="text-xs text-muted-foreground">{t_local('systemAlerts', lang)}</p>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title={t_local('totalCenters', lang)} value={stats.centers} icon={Building2} delay={0.05} />
                <StatCard title={t_local('activeCenters', lang)} value={stats.active} icon={CheckCircle2} gradient="gradient-accent" delay={0.1} />
                <StatCard title={t_local('expiredCenters', lang)} value={stats.expired} icon={AlertTriangle} gradient="bg-gradient-to-br from-orange-400 to-red-500" delay={0.15} />
                <StatCard title={t_local('platformRevenue', lang)} value={formatCurrency(stats.revenue, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.2} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard title={t_local('totalDoctors', lang)} value={stats.doctors} icon={Stethoscope} delay={0.25} />
                <StatCard title={t_local('totalPatients', lang)} value={stats.patients} icon={Users} delay={0.3} />
                <StatCard title={t_local('totalAppointments', lang)} value={stats.appts} icon={CalendarDays} delay={0.35} />
            </div>

            <div className="glass-card rounded-2xl p-5">
                <h4 className="font-heading font-semibold mb-3 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" /> {t_local('systemAlerts', lang)}
                </h4>
                {loading ? (
                    <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
                ) : alerts.length === 0 && warnings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-6">{t_local('noAlerts', lang)}</p>
                ) : (
                    <div className="space-y-2">
                        {alerts.map((a) => (
                            <motion.div key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                                className="flex items-start gap-3 p-3 rounded-xl bg-muted/40">
                                <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${SEV_STYLE[a.severity] || SEV_STYLE.warning}`}>{a.severity}</span>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold">{a.title}</p>
                                    {a.message && <p className="text-xs text-muted-foreground">{a.message}</p>}
                                    <p className="text-[11px] text-muted-foreground mt-0.5">{a.center_name || a.category} · {a.timestamp ? new Date(a.timestamp).toLocaleString() : ''}</p>
                                </div>
                                <button onClick={() => resolve(a)} className="text-xs font-semibold text-accent px-2 py-1 rounded-lg hover:bg-accent/10 shrink-0">{t_local('resolve', lang)}</button>
                            </motion.div>
                        ))}
                        {warnings.map((c) => (
                            <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
                                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold">{c.name}</p>
                                    <p className="text-xs text-muted-foreground">{t_local('noDoctors', lang)}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function t_local(key, lang) {
    const map = {
        monitoring: { en: 'Platform Monitoring', ar: 'مراقبة المنصة' },
        systemAlerts: { en: 'System Alerts', ar: 'تنبيهات النظام' },
        totalCenters: { en: 'Total Centers', ar: 'إجمالي المراكز' },
        activeCenters: { en: 'Active Centers', ar: 'المراكز النشطة' },
        expiredCenters: { en: 'Expired Centers', ar: 'المراكز المنتهية' },
        platformRevenue: { en: 'Platform Revenue', ar: 'إيرادات المنصة' },
        totalDoctors: { en: 'Total Doctors', ar: 'إجمالي الأطباء' },
        totalPatients: { en: 'Total Patients', ar: 'إجمالي المرضى' },
        totalAppointments: { en: 'Total Appointments', ar: 'إجمالي المواعيد' },
        noAlerts: { en: 'No system alerts. All centers operating normally.', ar: 'لا توجد تنبيهات. كل المراكز تعمل بشكل طبيعي.' },
        resolve: { en: 'Resolve', ar: 'حل' },
        noDoctors: { en: 'No doctors assigned to this center', ar: 'لا يوجد أطباء في هذا المركز' },
    };
    return (map[key] && (map[key][lang] || map[key].en)) || key;
}