import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Users, Stethoscope, HeartPulse, Phone, Wrench, Calculator, DollarSign, Plus, X, Pencil, Trash2, Briefcase,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { apiClient } from '@/api/client';
import StatCard from '@/components/StatCard';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatCurrency, formatDate } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';

const JOB_TITLES = ['Doctor', 'Nurse', 'Receptionist', 'Worker', 'Accountant', 'Manager', 'Other'];
const PALETTE = ['hsl(199 89% 48%)', 'hsl(152 76% 40%)', 'hsl(43 96% 56%)', 'hsl(280 65% 60%)', 'hsl(340 75% 55%)', 'hsl(210 70% 55%)', 'hsl(120 50% 45%)'];

const emptyForm = {
    full_name: '', job_title: 'Doctor', specialty: '', department: '', phone: '', email: '',
    joining_date: new Date().toISOString().split('T')[0], status: 'active', salary: 0,
};

export default function EmployeeManagementReport() {
    const { lang } = useLang();
    const { toast } = useToast();
    const [employees, setEmployees] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const load = async () => {
        try {
            const list = await apiClient.entities.Employee.list('-created_date', 300);
            setEmployees(list || []);
        } catch {
            setEmployees([]);
        }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Employee'], load);

    const stats = useMemo(() => {
        const list = employees || [];
        const by = (t) => list.filter((e) => e.job_title === t).length;
        return {
            total: list.length,
            doctors: by('Doctor'),
            nurses: by('Nurse'),
            receptionists: by('Receptionist'),
            workers: by('Worker'),
            monthlyCost: list.reduce((s, e) => s + (Number(e.salary) || 0), 0),
        };
    }, [employees]);

    const distributionData = useMemo(() => {
        const list = employees || [];
        return JOB_TITLES.map((t, i) => ({
            name: t, value: list.filter((e) => e.job_title === t).length, color: PALETTE[i % PALETTE.length],
        })).filter((d) => d.value > 0);
    }, [employees]);

    const salaryByJobData = useMemo(() => {
        const list = employees || [];
        return JOB_TITLES.map((t) => ({
            name: t,
            salary: list.filter((e) => e.job_title === t).reduce((s, e) => s + (Number(e.salary) || 0), 0),
        })).filter((d) => d.salary > 0);
    }, [employees]);

    const departmentData = useMemo(() => {
        const map = {};
        (employees || []).forEach((e) => {
            const k = e.department || 'Unassigned';
            map[k] = (map[k] || 0) + 1;
        });
        return Object.entries(map).map(([name, value], i) => ({ name, value, color: PALETTE[i % PALETTE.length] }));
    }, [employees]);

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
    const openEdit = (e) => { setEditing(e); setForm({ ...emptyForm, ...e }); setShowForm(true); };

    const save = async (e) => {
        e.preventDefault();
        try {
            if (editing) {
                await apiClient.entities.Employee.update(editing.id, { ...form, salary: Number(form.salary) || 0 });
                toast({ title: 'Employee updated' });
            } else {
                await apiClient.entities.Employee.create({ ...form, salary: Number(form.salary) || 0 });
                toast({ title: 'Employee added' });
            }
            setShowForm(false);
            load();
        } catch (err) {
            toast({ title: 'Error', description: err.message, variant: 'destructive' });
        }
    };

    const remove = async (e) => {
        try {
            await apiClient.entities.Employee.delete(e.id);
            toast({ title: 'Employee deleted' });
            load();
        } catch (err) {
            toast({ title: 'Error', description: err.message, variant: 'destructive' });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h2 className="text-xl font-heading font-bold tracking-tight flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-primary" /> Employee Management Report
                    </h2>
                    <p className="text-muted-foreground text-sm mt-1">Manage all clinic staff — super admin only</p>
                </div>
                <button onClick={openCreate} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                    <Plus className="w-4 h-4" /> Add Employee
                </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard title="Total Employees" value={stats.total} icon={Users} delay={0.05} />
                <StatCard title="Doctors" value={stats.doctors} icon={Stethoscope} gradient="gradient-accent" delay={0.1} />
                <StatCard title="Nurses" value={stats.nurses} icon={HeartPulse} gradient="bg-gradient-to-br from-rose-400 to-pink-600" delay={0.15} />
                <StatCard title="Receptionists" value={stats.receptionists} icon={Phone} gradient="bg-gradient-to-br from-amber-400 to-orange-500" delay={0.2} />
                <StatCard title="Workers" value={stats.workers} icon={Wrench} gradient="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.25} />
                <StatCard title="Monthly Salary Cost" value={formatCurrency(stats.monthlyCost, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.3} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl p-5">
                    <h3 className="font-heading font-semibold mb-4">Employees Distribution</h3>
                    {distributionData.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-12">No data yet.</p>
                    ) : (
                        <>
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={distributionData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} paddingAngle={3}>
                                        {distributionData.map((d, i) => <Cell key={i} fill={d.color} />)}
                                    </Pie>
                                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                                    <Legend wrapperStyle={{ fontSize: 11 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </>
                    )}
                </motion.div>

                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card rounded-2xl p-5 lg:col-span-2">
                    <h3 className="font-heading font-semibold mb-4">Salary Expenses by Role</h3>
                    {salaryByJobData.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-12">No salary data yet.</p>
                    ) : (
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={salaryByJobData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} formatter={(v) => formatCurrency(v, lang)} />
                                <Bar dataKey="salary" radius={[8, 8, 0, 0]} fill="hsl(199 89% 48%)" />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </motion.div>
            </div>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card rounded-2xl p-5">
                <h3 className="font-heading font-semibold mb-4">Department Statistics</h3>
                {departmentData.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No department data yet.</p>
                ) : (
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={departmentData} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                            <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                            <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={100} />
                            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                            <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                                {departmentData.map((d, i) => <Cell key={i} fill={d.color} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </motion.div>

            <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading font-semibold mb-4">Employees</h3>
                {employees === null ? (
                    <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 rounded-xl bg-muted animate-pulse" />)}</div>
                ) : employees.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No employees yet. Click "Add Employee".</p>
                ) : (
                    <div className="overflow-x-auto scrollbar-thin">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-start text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/60">
                                    <th className="py-2 px-2 text-start font-semibold">Name</th>
                                    <th className="py-2 px-2 text-start font-semibold">Job Title</th>
                                    <th className="py-2 px-2 text-start font-semibold">Specialty</th>
                                    <th className="py-2 px-2 text-start font-semibold">Department</th>
                                    <th className="py-2 px-2 text-start font-semibold">Phone</th>
                                    <th className="py-2 px-2 text-start font-semibold">Email</th>
                                    <th className="py-2 px-2 text-start font-semibold">Joined</th>
                                    <th className="py-2 px-2 text-start font-semibold">Status</th>
                                    <th className="py-2 px-2 text-start font-semibold">Salary</th>
                                    <th className="py-2 px-2 text-start font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {employees.map((e) => (
                                    <tr key={e.id} className="border-b border-border/40 hover:bg-muted/40">
                                        <td className="py-2.5 px-2 font-semibold">{e.full_name}</td>
                                        <td className="py-2.5 px-2">{e.job_title}</td>
                                        <td className="py-2.5 px-2 text-muted-foreground">{e.specialty || '—'}</td>
                                        <td className="py-2.5 px-2 text-muted-foreground">{e.department || '—'}</td>
                                        <td className="py-2.5 px-2 text-muted-foreground">{e.phone || '—'}</td>
                                        <td className="py-2.5 px-2 text-muted-foreground">{e.email || '—'}</td>
                                        <td className="py-2.5 px-2 text-muted-foreground">{e.joining_date ? formatDate(e.joining_date, lang) : '—'}</td>
                                        <td className="py-2.5 px-2">
                                            <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${e.status === 'active' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-muted text-muted-foreground'}`}>
                                                {e.status || 'active'}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-2 font-semibold">{formatCurrency(Number(e.salary) || 0, lang)}</td>
                                        <td className="py-2.5 px-2">
                                            <div className="flex items-center gap-1">
                                                <button onClick={() => openEdit(e)} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary" title="Edit"><Pencil className="w-4 h-4" /></button>
                                                <button onClick={() => remove(e)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <AnimatePresence>
                {showForm && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setShowForm(false)}
                        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin"
                        >
                            <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card z-10">
                                <h2 className="font-heading font-bold text-lg">{editing ? 'Edit Employee' : 'Add Employee'}</h2>
                                <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={save} className="p-6 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Full Name *</label>
                                        <input value={form.full_name} onChange={(e) => setField('full_name', e.target.value)} required className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Job Title *</label>
                                        <select value={form.job_title} onChange={(e) => setField('job_title', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                            {JOB_TITLES.map((j) => <option key={j} value={j}>{j}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Specialty</label>
                                        <input value={form.specialty} onChange={(e) => setField('specialty', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Department</label>
                                        <input value={form.department} onChange={(e) => setField('department', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Phone</label>
                                        <input value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Email</label>
                                        <input value={form.email} onChange={(e) => setField('email', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Joining Date</label>
                                        <input type="date" value={form.joining_date} onChange={(e) => setField('joining_date', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Status</label>
                                        <select value={form.status} onChange={(e) => setField('status', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                            <option value="active">active</option>
                                            <option value="inactive">inactive</option>
                                        </select>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Salary (monthly)</label>
                                        <input type="number" value={form.salary} onChange={(e) => setField('salary', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">Cancel</button>
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">{editing ? 'Update' : 'Add'}</button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}