import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, CalendarDays, Clock, X, ChevronLeft, ChevronRight, Check, Phone } from 'lucide-react';
import { apiClient } from '@/api/client';
import StatusBadge from '@/components/StatusBadge';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatDate, initials } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { pushNotification } from '@/lib/notify';
import { Navigate } from 'react-router-dom';
import { useUserRole } from '@/hooks/useUserRole';

const emptyForm = {
    patient_name: '', doctor_name: '', department: '',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '09:00', duration_minutes: 30, reason: '', status: 'pending', notes: '',
};

const timeSlots = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];

export default function Appointments() {
    const { t, lang } = useLang();
    const { toast } = useToast();
    const [appointments, setAppointments] = useState(null);
    const [doctors, setDoctors] = useState([]);
    const [view, setView] = useState('list');
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [resched, setResched] = useState(null);
    const [resDate, setResDate] = useState('');
    const [resTime, setResTime] = useState('');

    const load = async () => {
        try {
            const [appts, docs] = await Promise.all([
                apiClient.entities.Appointment.list('-created_date', 200),
                apiClient.entities.Doctor.list('-created_date', 50),
            ]);
            setAppointments(appts);
            setDoctors(docs);
        } catch { setAppointments([]); }
    };

    useEffect(() => { load(); }, []);
    useEntitySync(['Appointment', 'Doctor'], load);

    const { superAdmin, isCenterAdmin, isDoctor, myDoctor, isPatient, myCenterId, myCenter } = useUserRole();

    const visibleAppointments = useMemo(() => {
        if (appointments === null) return null;
        if (superAdmin) return appointments;
        if (isDoctor && myDoctor) return appointments.filter((a) => a.doctor_name === myDoctor.full_name);
        if (isCenterAdmin) return appointments.filter((a) => a.center_id === myCenterId);
        return appointments;
    }, [appointments, superAdmin, isDoctor, myDoctor]);

    const dateStr = (d) => d.toISOString().split('T')[0];
    const todayStr = dateStr(new Date());
    const selectedStr = dateStr(selectedDate);

    const dayAppointments = useMemo(() =>
        (visibleAppointments || []).filter((a) => a.appointment_date === selectedStr).sort((a, b) => (a.appointment_time || '').localeCompare(b.appointment_time || '')),
        [visibleAppointments, selectedStr]
    );

    const groupedByTime = useMemo(() => {
        const groups = {};
        dayAppointments.forEach((a) => {
            const slot = a.appointment_time || '—';
            if (!groups[slot]) groups[slot] = [];
            groups[slot].push(a);
        });
        return groups;
    }, [dayAppointments]);

    const stats = useMemo(() => {
        const today = (visibleAppointments || []).filter((a) => a.appointment_date === todayStr);
        return {
            total: today.length,
            pending: today.filter((a) => a.status === 'pending').length,
            confirmed: today.filter((a) => a.status === 'confirmed').length,
            completed: today.filter((a) => a.status === 'completed').length,
        };
    }, [visibleAppointments, todayStr]);

    const openCreate = () => { setEditing(null); setForm({ ...emptyForm, appointment_date: selectedStr }); setShowForm(true); };
    const openEdit = (a) => { setEditing(a); setForm({ ...emptyForm, ...a }); setShowForm(true); };

    const save = async (e) => {
        e.preventDefault();
        try {
            const doc = doctors.find((d) => d.full_name === form.doctor_name);
            const payload = { ...form, department: form.department || doc?.specialization || 'General', center_id: doc?.center_id || (isCenterAdmin ? myCenterId : ''), center_name: isCenterAdmin ? (myCenter?.name || '') : (doc?.center_name || '') };
            if (editing) {
                await apiClient.entities.Appointment.update(editing.id, payload);
                toast({ title: 'Appointment updated' });
            } else {
                await apiClient.entities.Appointment.create(payload);
                toast({ title: 'Appointment booked' });
            }
            setShowForm(false);
            load();
        } catch (err) {
            toast({ title: 'Error', description: err.message, variant: 'destructive' });
        }
    };

    const updateStatus = async (a, status) => {
        await apiClient.entities.Appointment.update(a.id, { status });
        if (status === 'confirmed') {
            await pushNotification({ type: 'appointment_confirmed', title: 'تم تأكيد موعدك من المركز', message: `تم تأكيد موعدك مع ${a.doctor_name} بتاريخ ${a.appointment_date} الساعة ${a.appointment_time}.`, targetUserId: a.patient_id, centerId: a.center_id || '', centerName: a.center_name || '', patientName: a.patient_name, doctorName: a.doctor_name, refDate: a.appointment_date, refTime: a.appointment_time, statusText: 'confirmed' });
        } else if (status === 'cancelled') {
            await pushNotification({ type: 'appointment_cancelled', title: 'تم رفض الحجز', message: `تم رفض حجزك مع ${a.doctor_name} بتاريخ ${a.appointment_date}.`, targetUserId: a.patient_id, centerId: a.center_id || '', centerName: a.center_name || '', patientName: a.patient_name, doctorName: a.doctor_name, refDate: a.appointment_date, refTime: a.appointment_time, statusText: 'cancelled' });
        }
        load();
    };

    const openReschedule = (a) => { setResched(a); setResDate(a.appointment_date || todayStr); setResTime(a.appointment_time || '09:00'); };
    const confirmReschedule = async () => {
        if (!resched || !resDate || !resTime) return;
        try {
            await apiClient.entities.Appointment.update(resched.id, { appointment_date: resDate, appointment_time: resTime, status: 'rescheduled' });
            await pushNotification({ type: 'appointment_rescheduled', title: 'تم تعديل موعد الحجز', message: `تم تعديل موعدك مع ${resched.doctor_name} إلى ${resDate} الساعة ${resTime}.`, targetUserId: resched.patient_id, centerId: resched.center_id || '', centerName: resched.center_name || '', patientName: resched.patient_name, doctorName: resched.doctor_name, refDate: resDate, refTime: resTime, statusText: 'rescheduled' });
            toast({ title: 'تمت إعادة الجدولة وإشعار المريض' });
            setResched(null); load();
        } catch (e) {
            toast({ title: 'تعذّر', description: e.message, variant: 'destructive' });
        }
    };

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const changeDate = (delta) => {
        const d = new Date(selectedDate);
        d.setDate(d.getDate() + delta);
        setSelectedDate(d);
    };

    const weekDays = useMemo(() => {
        const start = new Date(selectedDate);
        start.setDate(start.getDate() - start.getDay());
        return Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(start);
            d.setDate(d.getDate() + i);
            return d;
        });
    }, [selectedDate]);

    if (isPatient) return <Navigate to="/my-appointments" replace />;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('appointments')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">{stats.total} today · {stats.confirmed} confirmed · {stats.completed} completed</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="glass-card rounded-xl p-1 flex">
                        <button onClick={() => setView('list')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${view === 'list' ? 'gradient-primary text-white' : 'text-muted-foreground'}`}>List</button>
                        <button onClick={() => setView('week')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${view === 'week' ? 'gradient-primary text-white' : 'text-muted-foreground'}`}>Week</button>
                    </div>
                    <button onClick={openCreate} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                        <Plus className="w-4 h-4" /> {t('bookAppointment')}
                    </button>
                </div>
            </div>

            <div className="flex items-center justify-between glass-card rounded-2xl p-3">
                <button onClick={() => changeDate(-1)} className="p-2 rounded-lg hover:bg-muted"><ChevronLeft className="w-5 h-5 rtl:hidden" /><ChevronRight className="w-5 h-5 hidden rtl:block" /></button>
                <div className="text-center">
                    <p className="font-heading font-semibold">{formatDate(selectedStr, lang)}</p>
                    <p className="text-xs text-muted-foreground">{selectedDate.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long' })}</p>
                </div>
                <button onClick={() => changeDate(1)} className="p-2 rounded-lg hover:bg-muted"><ChevronRight className="w-5 h-5 rtl:hidden" /><ChevronLeft className="w-5 h-5 hidden rtl:block" /></button>
                <button onClick={() => setSelectedDate(new Date())} className="text-xs font-semibold text-primary px-3 py-1.5 rounded-lg hover:bg-primary/10 ml-2">Today</button>
            </div>

            {view === 'week' ? (
                <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
                    {weekDays.map((d) => {
                        const ds = dateStr(d);
                        const dayAppts = (visibleAppointments || []).filter((a) => a.appointment_date === ds);
                        return (
                            <div key={ds} className={`glass-card rounded-2xl p-3 min-h-[180px] ${ds === todayStr ? 'ring-2 ring-primary' : ''}`}>
                                <div className="text-center mb-2 pb-2 border-b border-border/60">
                                    <p className="text-xs text-muted-foreground">{d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' })}</p>
                                    <p className="text-lg font-bold">{d.getDate()}</p>
                                </div>
                                <div className="space-y-1.5">
                                    {dayAppts.slice(0, 4).map((a) => (
                                        <div key={a.id} onClick={() => openEdit(a)} className="text-xs p-1.5 rounded-lg gradient-soft text-primary font-medium cursor-pointer truncate">
                                            {a.appointment_time} {a.patient_name}
                                        </div>
                                    ))}
                                    {dayAppts.length > 4 && <p className="text-[10px] text-muted-foreground text-center">+{dayAppts.length - 4} more</p>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : visibleAppointments === null ? (
                <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : dayAppointments.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <CalendarDays className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">No appointments for this day.</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {Object.entries(groupedByTime).sort(([a], [b]) => a.localeCompare(b)).map(([time, appts]) => (
                        <div key={time} className="flex gap-3">
                            <div className="w-16 shrink-0 pt-3">
                                <div className="flex items-center gap-1 text-xs font-bold text-primary">
                                    <Clock className="w-3.5 h-3.5" /> {time}
                                </div>
                            </div>
                            <div className="flex-1 space-y-2">
                                {appts.map((a, i) => (
                                    <motion.div
                                        key={a.id}
                                        initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                                        className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
                                    >
                                        <div className="w-10 h-10 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary shrink-0">
                                            {initials(a.patient_name)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold">{a.patient_name}</p>
                                            <p className="text-xs text-muted-foreground">{a.doctor_name} · {a.department || 'General'} · {a.duration_minutes}min</p>
                                            {a.reason && <p className="text-xs text-muted-foreground mt-0.5 italic">"{a.reason}"</p>}
                                        </div>
                                        <StatusBadge status={a.status} />
                                        <div className="flex items-center gap-1">
                                            {a.status === 'pending' && <button onClick={() => updateStatus(a, 'confirmed')} className="p-1.5 rounded-lg hover:bg-accent/10 hover:text-accent" title="Confirm"><Check className="w-4 h-4" /></button>}
                                            {a.status === 'confirmed' && <button onClick={() => updateStatus(a, 'completed')} className="p-1.5 rounded-lg hover:bg-accent/10 hover:text-accent" title="Complete"><Check className="w-4 h-4" /></button>}
                                            <button onClick={() => openEdit(a)} className="text-xs font-semibold text-primary px-2 py-1 rounded-lg hover:bg-primary/10">Edit</button>
                                            {a.status !== 'cancelled' && a.status !== 'completed' && <button onClick={() => openReschedule(a)} className="text-xs font-semibold text-primary px-2 py-1 rounded-lg hover:bg-primary/10">Reschedule</button>}
                                            {a.status !== 'cancelled' && <button onClick={() => updateStatus(a, 'cancelled')} className="text-xs font-semibold text-destructive px-2 py-1 rounded-lg hover:bg-destructive/10">Cancel</button>}
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <AnimatePresence>
                {showForm && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
                        onClick={() => setShowForm(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin"
                        >
                            <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card z-10">
                                <h2 className="font-heading font-bold text-lg">{editing ? 'Edit Appointment' : 'Book Appointment'}</h2>
                                <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={save} className="p-6 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Patient Name *</label>
                                        <input value={form.patient_name} onChange={(e) => setField('patient_name', e.target.value)} required className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Doctor</label>
                                        <select value={form.doctor_name} onChange={(e) => setField('doctor_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                            <option value="">Select doctor…</option>
                                            {(isCenterAdmin ? doctors.filter((d) => d.center_id === myCenterId) : doctors).map((d) => <option key={d.id} value={d.full_name}>{d.full_name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Date *</label>
                                        <input type="date" value={form.appointment_date} onChange={(e) => setField('appointment_date', e.target.value)} required className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Time *</label>
                                        <select value={form.appointment_time} onChange={(e) => setField('appointment_time', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                            {timeSlots.map((s) => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Duration (min)</label>
                                        <input type="number" value={form.duration_minutes} onChange={(e) => setField('duration_minutes', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Status</label>
                                        <select value={form.status} onChange={(e) => setField('status', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                            {['pending', 'confirmed', 'completed', 'cancelled', 'rescheduled'].map((s) => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Reason</label>
                                    <input value={form.reason} onChange={(e) => setField('reason', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Notes</label>
                                    <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} rows={2} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">Cancel</button>
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">{editing ? 'Update' : 'Book'}</button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {resched && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setResched(null)} className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl w-full max-w-md p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="font-heading font-bold text-lg">إعادة جدولة الموعد</h2>
                                <button onClick={() => setResched(null)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                            </div>
                            <p className="text-sm text-muted-foreground mb-4">{resched.patient_name} — {resched.doctor_name}</p>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">التاريخ الجديد</label>
                                    <input type="date" value={resDate} min={todayStr} onChange={(e) => setResDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">الموعد الجديد</label>
                                    <select value={resTime} onChange={(e) => setResTime(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                        {timeSlots.map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button onClick={() => setResched(null)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">إلغاء</button>
                                <button onClick={confirmReschedule} disabled={!resDate || !resTime} className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold disabled:opacity-50">تأكيد وإشعار المريض</button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}