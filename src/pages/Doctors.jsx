import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Phone, Mail, Plus, X, Stethoscope, Clock, CalendarDays, Edit2, DollarSign } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import { initials } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { useUserRole } from '@/hooks/useUserRole';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const emptyForm = {
    full_name: '', specialization: '', department: '', phone: '', email: '',
    consultation_fee: 0, is_online: false,
    working_hours_start: '09:00', working_hours_end: '17:00', appointment_duration: 30,
    available_days: '0,1,2,3,4', availability_status: 'available_today',
};

export default function Doctors() {
    const { toast } = useToast();
    const { isCenterAdmin, myCenterId, myCenter } = useUserRole();
    const [doctors, setDoctors] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const load = async () => {
        try { setDoctors(await apiClient.entities.Doctor.list('-created_date', 200)); }
        catch { setDoctors([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync('Doctor', load);

    const scopedDoctors = useMemo(
        () => (isCenterAdmin ? (doctors || []).filter((d) => d.center_id === myCenterId) : (doctors || [])),
        [doctors, isCenterAdmin, myCenterId]
    );

    const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
    const openEdit = (d) => {
        setEditing(d);
        setForm({
            ...emptyForm,
            ...d,
            available_days: d.available_days || '',
            working_hours_start: d.working_hours_start || '09:00',
            working_hours_end: d.working_hours_end || '17:00',
            appointment_duration: d.appointment_duration || 30,
            consultation_fee: d.consultation_fee || 0,
        });
        setShowForm(true);
    };

    const save = async (e) => {
        e.preventDefault();
        const payload = {
            ...form,
            consultation_fee: Number(form.consultation_fee) || 0,
            appointment_duration: Number(form.appointment_duration) || 30,
            center_id: isCenterAdmin ? myCenterId : (editing?.center_id || ''),
            center_name: isCenterAdmin ? (myCenter?.name || '') : (editing?.center_name || ''),
        };
        try {
            if (editing) {
                await apiClient.entities.Doctor.update(editing.id, payload);
                toast({ title: 'Doctor updated' });
            } else {
                await apiClient.entities.Doctor.create(payload);
                toast({ title: 'Doctor added' });
            }
            setShowForm(false); setEditing(null); setForm(emptyForm); load();
        } catch (err) {
            toast({ title: 'Error saving doctor', description: err.message, variant: 'destructive' });
        }
    };

    const toggleOnline = async (d) => {
        await apiClient.entities.Doctor.update(d.id, { is_online: !d.is_online });
        load();
    };
    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const toggleDay = (idx) => {
        const days = String(form.available_days || '').split(',').filter(Boolean).map(Number);
        const next = days.includes(idx) ? days.filter((d) => d !== idx) : [...days, idx].sort();
        setField('available_days', next.join(','));
    };
    const fmtDays = (s) => (!s ? 'All days' : String(s).split(',').filter(Boolean).map(Number).map((i) => DAY_LABELS[i]).filter(Boolean).join(', '));

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">Doctors</h1>
                    <p className="text-muted-foreground text-sm mt-1">{scopedDoctors.length} doctors on staff</p>
                </div>
                <button onClick={openCreate} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                    <Plus className="w-4 h-4" /> Add Doctor
                </button>
            </div>

            {doctors === null ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-52 rounded-2xl bg-muted animate-pulse" />)}
                </div>
            ) : scopedDoctors.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <Stethoscope className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">No doctors added yet. Click “Add Doctor” to create the first one.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {scopedDoctors.map((d, i) => (
                        <motion.div key={d.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                            className="glass-card rounded-2xl p-5 hover:shadow-lg transition-all">
                            <div className="flex items-start gap-3 mb-3">
                                <div className="relative">
                                    <div className="w-14 h-14 rounded-2xl gradient-soft flex items-center justify-center text-sm font-bold text-primary">{initials(d.full_name)}</div>
                                    <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-card ${d.is_online ? 'bg-accent' : 'bg-muted-foreground/30'}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-heading font-semibold truncate">{d.full_name}</h3>
                                    <p className="text-xs text-muted-foreground">{d.specialization}</p>
                                    <div className="flex items-center gap-1 mt-1">
                                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                        <span className="text-xs font-semibold">{d.rating || 5}.0</span>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-1.5 text-sm">
                                {d.department && <p className="text-muted-foreground text-xs">{d.department}</p>}
                                {d.phone && <p className="flex items-center gap-2 text-muted-foreground text-xs"><Phone className="w-3.5 h-3.5" /> {d.phone}</p>}
                                {d.email && <p className="flex items-center gap-2 text-muted-foreground text-xs"><Mail className="w-3.5 h-3.5" /> {d.email}</p>}
                                <p className="flex items-center gap-2 text-muted-foreground text-xs"><CalendarDays className="w-3.5 h-3.5" /> {fmtDays(d.available_days)}</p>
                                <p className="flex items-center gap-2 text-muted-foreground text-xs"><Clock className="w-3.5 h-3.5" /> {d.working_hours_start || '09:00'} – {d.working_hours_end || '17:00'} · {d.appointment_duration || 30}min</p>
                            </div>
                            <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/60">
                                <span className="text-sm font-bold flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-accent" />{d.consultation_fee || 0}</span>
                                <div className="flex items-center gap-1.5">
                                    <button onClick={() => openEdit(d)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary flex items-center gap-1"><Edit2 className="w-3.5 h-3.5" /> Edit</button>
                                    <button onClick={() => toggleOnline(d)} className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${d.is_online ? 'bg-accent/10 text-accent' : 'bg-muted text-muted-foreground'}`}>
                                        {d.is_online ? 'Online' : 'Offline'}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {showForm && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card z-10">
                            <h2 className="font-heading font-bold text-lg">{editing ? 'Edit Doctor' : 'Add Doctor'}</h2>
                            <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={save} className="p-6 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Full Name *</label><input required value={form.full_name} onChange={(e) => setField('full_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Specialization *</label><input required value={form.specialization} onChange={(e) => setField('specialization', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Department</label><input value={form.department} onChange={(e) => setField('department', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Consultation Fee *</label><input type="number" min="0" value={form.consultation_fee} onChange={(e) => setField('consultation_fee', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Phone</label><input value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Email</label><input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>

                            <div className="pt-2 border-t border-border/60">
                                <p className="text-xs font-semibold text-muted-foreground mb-2">Working Schedule</p>
                                <div className="flex flex-wrap gap-1.5 mb-3">
                                    {DAY_LABELS.map((label, idx) => {
                                        const days = String(form.available_days || '').split(',').filter(Boolean).map(Number);
                                        const on = days.includes(idx);
                                        return (
                                            <button type="button" key={idx} onClick={() => toggleDay(idx)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${on ? 'gradient-primary text-white' : 'bg-muted text-muted-foreground hover:bg-primary/10'}`}>{label}</button>
                                        );
                                    })}
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Start</label><input type="time" value={form.working_hours_start} onChange={(e) => setField('working_hours_start', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">End</label><input type="time" value={form.working_hours_end} onChange={(e) => setField('working_hours_end', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Duration (min)</label><select value={form.appointment_duration} onChange={(e) => setField('appointment_duration', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">{[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">Cancel</button>
                                <button type="submit" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">{editing ? 'Update Doctor' : 'Add Doctor'}</button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}