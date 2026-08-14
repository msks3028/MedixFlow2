import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, X, FileText, Printer, Stethoscope } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatDate } from '@/lib/format';
import { useUserRole } from '@/hooks/useUserRole';

const emptyForm = {
    patient_name: '', doctor_name: '', diagnosis: '', medicines: '',
    instructions: '', follow_up_date: '', prescription_date: new Date().toISOString().split('T')[0],
};

export default function Prescriptions() {
    const { t, lang } = useLang();
    const { toast } = useToast();
    const { isCenterAdmin, myCenterId } = useUserRole();
    const [rx, setRx] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(emptyForm);

    const scopedRx = isCenterAdmin ? (rx || []).filter((p) => p.center_id === myCenterId) : (rx || []);

    const load = async () => {
        try { setRx(await apiClient.entities.Prescription.list('-created_date', 200)); }
        catch { setRx([]); }
    };
    useEffect(() => { load(); }, []);

    const save = async (e) => {
        e.preventDefault();
        await apiClient.entities.Prescription.create({ ...form, center_id: isCenterAdmin ? myCenterId : '' });
        toast({ title: 'Prescription created' });
        setShowForm(false); setForm({ ...emptyForm, prescription_date: new Date().toISOString().split('T')[0] }); load();
    };
    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('prescriptions')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">{scopedRx.length} prescriptions issued</p>
                </div>
                <button onClick={() => setShowForm(true)} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                    <Plus className="w-4 h-4" /> New Prescription
                </button>
            </div>

            {rx === null ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 rounded-2xl bg-muted animate-pulse" />)}</div>
            ) : scopedRx.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <FileText className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">No prescriptions yet.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {scopedRx.map((p, i) => (
                        <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card rounded-2xl p-5 hover:shadow-lg transition-all">
                            <div className="flex items-start justify-between mb-3 pb-3 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl gradient-accent flex items-center justify-center"><Stethoscope className="w-5 h-5 text-white" /></div>
                                    <div>
                                        <h3 className="font-heading font-semibold">{p.patient_name}</h3>
                                        <p className="text-xs text-muted-foreground">{p.doctor_name} · {formatDate(p.prescription_date, lang)}</p>
                                    </div>
                                </div>
                                <button className="p-2 rounded-lg hover:bg-muted" title="Print"><Printer className="w-4 h-4" /></button>
                            </div>
                            <div className="space-y-2 text-sm">
                                {p.diagnosis && <div><span className="text-xs font-semibold text-muted-foreground">Diagnosis:</span><p>{p.diagnosis}</p></div>}
                                {p.medicines && <div><span className="text-xs font-semibold text-muted-foreground">Medicines:</span><p className="whitespace-pre-wrap">{p.medicines}</p></div>}
                                {p.instructions && <div><span className="text-xs font-semibold text-muted-foreground">Instructions:</span><p>{p.instructions}</p></div>}
                                {p.follow_up_date && <p className="text-xs text-primary font-semibold">Follow-up: {formatDate(p.follow_up_date, lang)}</p>}
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {showForm && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card">
                            <h2 className="font-heading font-bold text-lg">New Prescription</h2>
                            <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={save} className="p-6 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Patient Name *</label><input required value={form.patient_name} onChange={(e) => setField('patient_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Doctor Name *</label><input required value={form.doctor_name} onChange={(e) => setField('doctor_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Diagnosis</label><textarea value={form.diagnosis} onChange={(e) => setField('diagnosis', e.target.value)} rows={2} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Medicines (one per line)</label><textarea value={form.medicines} onChange={(e) => setField('medicines', e.target.value)} rows={4} placeholder="Amoxicillin 500mg — 3x daily, 7 days&#10;Paracetamol 500mg — as needed" className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Instructions</label><textarea value={form.instructions} onChange={(e) => setField('instructions', e.target.value)} rows={2} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Follow-up Date</label><input type="date" value={form.follow_up_date} onChange={(e) => setField('follow_up_date', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Prescription Date</label><input type="date" value={form.prescription_date} onChange={(e) => setField('prescription_date', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>
                            <button type="submit" className="w-full py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">Create Prescription</button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}