import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Users, CalendarDays, DollarSign, TrendingUp, Download } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { apiClient } from '@/api/client';
import StatCard from '@/components/StatCard';
import { useLang } from '@/lib/LangContext';
import { formatCurrency } from '@/lib/format';
import { useAuth } from '@/lib/AuthContext';
import { isSuperAdmin } from '@/lib/super-admin';
import { useUserRole } from '@/hooks/useUserRole';
import EmployeeManagementReport from '@/components/reports/EmployeeManagementReport';
import { downloadReportsExcel } from '@/lib/exportReports';

export default function Reports() {
    const { t, lang } = useLang();
    const { user } = useAuth();
    const { isCenterAdmin, myCenterId } = useUserRole();
    const sc = (arr) => (isCenterAdmin ? (arr || []).filter((x) => x.center_id === myCenterId) : (arr || []));
    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const [p, a, i, emp] = await Promise.all([
                    apiClient.entities.Patient.list('-created_date', 200),
                    apiClient.entities.Appointment.list('-created_date', 200),
                    apiClient.entities.Invoice.list('-created_date', 200),
                    apiClient.entities.Employee.list('-created_date', 300),
                ]);
                setPatients(p); setAppointments(a); setInvoices(i); setEmployees(emp || []);
            } catch { /* empty */ }
            setLoading(false);
        })();
    }, []);

    const genderData = useMemo(() => {
        const sp = sc(patients);
        const male = sp.filter((p) => p.gender === 'male').length;
        const female = sp.filter((p) => p.gender === 'female').length;
        return [
            { name: 'Male', value: male, color: 'hsl(199 89% 48%)' },
            { name: 'Female', value: female, color: 'hsl(340 75% 55%)' },
        ];
    }, [patients, isCenterAdmin, myCenterId]);

    const statusData = useMemo(() => {
        const statuses = ['pending', 'confirmed', 'completed', 'cancelled'];
        const colors = ['hsl(43 96% 56%)', 'hsl(199 89% 48%)', 'hsl(152 76% 40%)', 'hsl(0 84% 60%)'];
        return statuses.map((s, i) => ({ name: s, value: sc(appointments).filter((a) => a.status === s).length, color: colors[i] }));
    }, [appointments, isCenterAdmin, myCenterId]);

    const monthlySalary = useMemo(() => sc(employees).reduce((s, e) => s + (Number(e.salary) || 0), 0), [employees, isCenterAdmin, myCenterId]);
    const revenueTrend = useMemo(() => {
        const now = new Date();
        const out = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const income = sc(invoices).filter((inv) => inv.status === 'paid' && (inv.invoice_date || '').startsWith(ym)).reduce((s, inv) => s + (inv.total || 0), 0);
            out.push({ name: d.toLocaleDateString('en-US', { month: 'short' }), income, expenses: monthlySalary });
        }
        return out;
    }, [invoices, monthlySalary, isCenterAdmin, myCenterId]);

    const totalRevenue = sc(invoices).filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('reports')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">Analytics & insights overview</p>
                </div>
                <button
                    onClick={() => downloadReportsExcel({ patients: sc(patients), appointments: sc(appointments), invoices: sc(invoices), employees: sc(employees) })}
                    className="gradient-accent text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-accent/30"
                >
                    <Download className="w-4 h-4" /> تحميل Excel
                </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Total Patients" value={sc(patients).length} icon={Users} delay={0.05} />
                <StatCard title="Total Appointments" value={sc(appointments).length} icon={CalendarDays} gradient="gradient-accent" delay={0.1} />
                <StatCard title="Total Revenue" value={formatCurrency(totalRevenue, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.15} />
                <StatCard title="Avg Revenue/Visit" value={formatCurrency(sc(appointments).length ? totalRevenue / sc(appointments).length : 0, lang)} icon={TrendingUp} gradient="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.2} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-5 lg:col-span-2">
                    <h3 className="font-heading font-semibold text-lg mb-4">Income vs Expenses</h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={revenueTrend}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                            <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Line type="monotone" dataKey="income" stroke="hsl(152 76% 40%)" strokeWidth={2.5} dot={{ r: 4 }} />
                            <Line type="monotone" dataKey="expenses" stroke="hsl(0 84% 60%)" strokeWidth={2.5} dot={{ r: 4 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card rounded-2xl p-5">
                    <h3 className="font-heading font-semibold text-lg mb-4">Patients by Gender</h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                            <Pie data={genderData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}>
                                {genderData.map((e, i) => <Cell key={i} fill={e.color} />)}
                            </Pie>
                            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-4 mt-2">
                        {genderData.map((g) => (
                            <div key={g.name} className="flex items-center gap-1.5 text-xs">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: g.color }} />
                                <span className="text-muted-foreground">{g.name}: {g.value}</span>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card rounded-2xl p-5">
                <h3 className="font-heading font-semibold text-lg mb-4">Appointments by Status</h3>
                <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={statusData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                        <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                            {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </motion.div>

            {isSuperAdmin(user) && <EmployeeManagementReport />}
        </div>
    );
}