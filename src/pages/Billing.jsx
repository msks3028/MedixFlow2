import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Plus, X, Receipt, Printer, DollarSign, TrendingUp, Wallet, CreditCard, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { apiClient } from '@/api/client';
import StatusBadge from '@/components/StatusBadge';
import StatCard from '@/components/StatCard';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatDate, formatCurrency } from '@/lib/format';
import { useUserRole } from '@/hooks/useUserRole';

const emptyForm = {
    invoice_number: '', patient_name: '', doctor_name: '', consultation_fee: 0,
    medicine_fee: 0, lab_fee: 0, radiology_fee: 0, discount: 0, tax: 0,
    payment_method: 'cash', status: 'pending', invoice_date: new Date().toISOString().split('T')[0],
};

export default function Billing() {
    const { t, lang } = useLang();
    const { toast } = useToast();
    const { isCenterAdmin, myCenterId } = useUserRole();
    const [invoices, setInvoices] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [payingInvoiceId, setPayingInvoiceId] = useState(null);

    const load = async () => {
        try { setInvoices(await apiClient.entities.Invoice.list('-created_date', 200)); }
        catch { setInvoices([]); }
    };
    useEffect(() => { load(); }, []);

    const scopedInvoices = useMemo(
        () => (isCenterAdmin ? (invoices || []).filter((i) => i.center_id === myCenterId) : (invoices || [])),
        [invoices, isCenterAdmin, myCenterId]
    );

    const total = useMemo(() => {
        const sub = (form.consultation_fee || 0) + (form.medicine_fee || 0) + (form.lab_fee || 0) + (form.radiology_fee || 0);
        return Math.max(0, sub - (form.discount || 0) + (form.tax || 0));
    }, [form]);

    const stats = useMemo(() => {
        const list = scopedInvoices;
        const today = new Date().toISOString().split('T')[0];
        const month = today.slice(0, 7);
        return {
            totalRevenue: list.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
            todayRevenue: list.filter((i) => i.invoice_date === today && i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
            monthRevenue: list.filter((i) => i.invoice_date?.startsWith(month) && i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0),
            pending: list.filter((i) => i.status === 'pending').reduce((s, i) => s + (i.total || 0), 0),
        };
    }, [scopedInvoices]);

    const chartData = useMemo(() => {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
        return months.map((m) => ({ name: m, revenue: Math.floor(Math.random() * 20000) + 8000 }));
    }, []);

    const save = async (e) => {
        e.preventDefault();
        await apiClient.entities.Invoice.create({ ...form, total, center_id: isCenterAdmin ? myCenterId : '', invoice_number: form.invoice_number || `INV-${Date.now().toString().slice(-6)}` });
        toast({ title: 'Invoice created' });
        setShowForm(false); setForm({ ...emptyForm, invoice_date: new Date().toISOString().split('T')[0] }); load();
    };
    const markPaid = async (inv) => {
        await apiClient.entities.Invoice.update(inv.id, { status: 'paid' });
        toast({ title: 'Invoice marked as paid' });
        load();
    };

    const payOnline = async (inv) => {
        if (!inv?.total || Number(inv.total) <= 0) {
            toast({ title: 'Invalid invoice amount', variant: 'destructive' });
            return;
        }

        setPayingInvoiceId(inv.id);
        try {
            const currentUser = await apiClient.auth.me().catch(() => null);
            const response = await fetch('/api/paymob/create-intention', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: Math.round(Number(inv.total) * 100),
                    invoiceNumber: inv.invoice_number || inv.id,
                    customerName: currentUser?.full_name || inv.patient_name || 'Customer',
                    email: currentUser?.email || '',
                    phone: currentUser?.phone || '',
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.checkoutUrl) {
                throw new Error(data.details?.detail || data.error || 'تعذر إنشاء عملية الدفع');
            }

            sessionStorage.setItem('medixflow_paymob_invoice', inv.invoice_number || inv.id);
            sessionStorage.setItem('medixflow_paymob_last', JSON.stringify({
                invoiceNumber: inv.invoice_number || inv.id,
                intentionId: data.intentionId,
            }));
            window.location.href = data.checkoutUrl;
        } catch (error) {
            toast({ title: 'تعذر بدء الدفع', description: error.message, variant: 'destructive' });
        } finally {
            setPayingInvoiceId(null);
        }
    };

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('billing')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">{scopedInvoices.length} invoices total</p>
                </div>
                <button onClick={() => setShowForm(true)} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                    <Plus className="w-4 h-4" /> New Invoice
                </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Total Revenue" value={formatCurrency(stats.totalRevenue, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.05} />
                <StatCard title="Today's Revenue" value={formatCurrency(stats.todayRevenue, lang)} icon={Wallet} gradient="bg-gradient-to-br from-sky-500 to-blue-600" delay={0.1} />
                <StatCard title="This Month" value={formatCurrency(stats.monthRevenue, lang)} icon={TrendingUp} gradient="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.15} />
                <StatCard title="Pending" value={formatCurrency(stats.pending, lang)} icon={Receipt} gradient="bg-gradient-to-br from-amber-500 to-orange-500" delay={0.2} />
            </div>

            <div className="glass-card rounded-2xl p-5">
                <h3 className="font-heading font-semibold text-lg mb-4">Monthly Revenue</h3>
                <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 13 }} />
                        <Bar dataKey="revenue" fill="hsl(199 89% 48%)" radius={[8, 8, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div className="glass-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border/60 text-left rtl:text-right">
                                <th className="px-4 py-3 font-semibold text-muted-foreground">Invoice #</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">Patient</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">Doctor</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">Date</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">Total</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoices === null ? (
                                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Loading…</td></tr>
                            ) : scopedInvoices.length === 0 ? (
                                <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No invoices yet.</td></tr>
                            ) : scopedInvoices.map((inv, i) => (
                                <motion.tr key={inv.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} className="border-b border-border/40 hover:bg-muted/40">
                                    <td className="px-4 py-3 font-mono text-xs">{inv.invoice_number || '—'}</td>
                                    <td className="px-4 py-3 font-semibold">{inv.patient_name}</td>
                                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{inv.doctor_name || '—'}</td>
                                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">{inv.invoice_date ? formatDate(inv.invoice_date, lang) : '—'}</td>
                                    <td className="px-4 py-3 font-bold">{formatCurrency(inv.total, lang)}</td>
                                    <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1">
                                            {inv.status === 'pending' && (
                                                <>
                                                    <button
                                                        onClick={() => payOnline(inv)}
                                                        disabled={payingInvoiceId === inv.id}
                                                        className="text-xs font-semibold text-primary px-2 py-1 rounded-lg hover:bg-primary/10 disabled:opacity-60 flex items-center gap-1"
                                                    >
                                                        {payingInvoiceId === inv.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                                                        دفع أونلاين
                                                    </button>
                                                    <button onClick={() => markPaid(inv)} className="text-xs font-semibold text-accent px-2 py-1 rounded-lg hover:bg-accent/10">Mark Paid</button>
                                                </>
                                            )}
                                            <button className="p-1.5 rounded-lg hover:bg-muted" title="Print"><Printer className="w-4 h-4" /></button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {showForm && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card">
                            <h2 className="font-heading font-bold text-lg">New Invoice</h2>
                            <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={save} className="p-6 space-y-4">
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Patient Name *</label><input required value={form.patient_name} onChange={(e) => setField('patient_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Doctor</label><input value={form.doctor_name} onChange={(e) => setField('doctor_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <NumField label="Consultation" value={form.consultation_fee} onChange={(v) => setField('consultation_fee', v)} />
                                <NumField label="Medicine" value={form.medicine_fee} onChange={(v) => setField('medicine_fee', v)} />
                                <NumField label="Lab" value={form.lab_fee} onChange={(v) => setField('lab_fee', v)} />
                                <NumField label="Radiology" value={form.radiology_fee} onChange={(v) => setField('radiology_fee', v)} />
                                <NumField label="Discount" value={form.discount} onChange={(v) => setField('discount', v)} />
                                <NumField label="Tax" value={form.tax} onChange={(v) => setField('tax', v)} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Payment Method</label><select value={form.payment_method} onChange={(e) => setField('payment_method', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">{['cash', 'visa', 'insurance', 'installments'].map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Status</label><select value={form.status} onChange={(e) => setField('status', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">{['pending', 'paid', 'refunded'].map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
                            </div>
                            <div className="glass rounded-xl p-4 flex items-center justify-between">
                                <span className="text-sm font-semibold text-muted-foreground">Total</span>
                                <span className="text-2xl font-heading font-bold text-primary">{formatCurrency(total, lang)}</span>
                            </div>
                            <button type="submit" className="w-full py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">Create Invoice</button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}

function NumField({ label, value, onChange }) {
    return (
        <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">{label} ($)</label>
            <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
        </div>
    );
}