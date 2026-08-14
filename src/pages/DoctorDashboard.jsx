import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
    Stethoscope, AlertTriangle, CheckCircle2, XCircle, RotateCw, UserPlus,
    CalendarCheck, CalendarX, Clock, ListChecks,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import StatusBadge from '@/components/StatusBadge';
import DoctorStatCards from '@/components/doctor/StatCards';
import QueueManagement from '@/components/doctor/QueueManagement';
import { useUserRole } from '@/hooks/useUserRole';
import { useLang } from '@/lib/LangContext';
import { useToast } from '@/components/ui/use-toast';

const todayStr = () => new Date().toISOString().split('T')[0];

export default function DoctorDashboard() {
    const { lang } = useLang();
    const { toast } = useToast();
    const [doctors, setDoctors] = useState([]);
    const [selectedDoctorId, setSelectedDoctorId] = useState('');
    const [schedule, setSchedule] = useState(null);
    const [appointments, setAppointments] = useState([]);
    const [queue, setQueue] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [rescheduleTarget, setRescheduleTarget] = useState(null);
    const [newDate, setNewDate] = useState('');
    const [newTime, setNewTime] = useState('');

    const { superAdmin, myDoctor } = useUserRole();
    useEffect(() => {
        if (!superAdmin && myDoctor) setSelectedDoctorId(myDoctor.id);
    }, [superAdmin, myDoctor]);

    useEffect(() => {
        (async () => {
            try {
                const docs = await apiClient.entities.Doctor.list('-created_date', 50);
                setDoctors(docs);
                if (docs.length) setSelectedDoctorId(docs[0].id);
            } catch (e) {
                setDoctors([]);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const loadData = useCallback(async () => {
        if (!selectedDoctorId) return;
        try {
            const [appts, queues, invs, scheds] = await Promise.all([
                apiClient.entities.Appointment.list('-created_date', 100),
                apiClient.entities.QueueEntry.list('-created_date', 100),
                apiClient.entities.Invoice.list('-created_date', 100),
                apiClient.entities.DoctorSchedule.filter({ doctor_id: selectedDoctorId }, '-created_date', 10),
            ]);
            setAppointments(appts.filter((a) => a.doctor_id === selectedDoctorId));
            setQueue(queues.filter((q) => q.doctor_id === selectedDoctorId && (q.status === 'waiting' || q.status === 'in_progress')));
            setInvoices(invs);
            setSchedule(scheds[0] || null);
        } catch (e) {
            // entities may be empty
        }
    }, [selectedDoctorId]);

    useEffect(() => { loadData(); }, [loadData]);

    const today = todayStr();
    const stats = useMemo(() => {
        const todays = appointments.filter((a) => a.appointment_date === today);
        return {
            todayPatients: todays.length,
            upcoming: todays.filter((a) => a.status === 'confirmed' || a.status === 'pending').length,
            missed: appointments.filter((a) => a.status === 'pending' && a.appointment_date < today).length,
            cancelled: appointments.filter((a) => a.status === 'cancelled').length,
            revenue: invoices.filter((i) => i.invoice_date === today).reduce((s, i) => s + (i.total || 0), 0),
            totalPatients: new Set(appointments.map((a) => a.patient_id).filter(Boolean)).size,
        };
    }, [appointments, invoices, today]);

    const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);

    const updateAppt = async (id, status, extra = {}) => {
        await apiClient.entities.Appointment.update(id, { status, ...extra });
        setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status, ...extra } : a)));
        toast({ title: `Appointment ${status}` });
    };

    const addToQueue = async (appt) => {
        const nums = queue.map((q) => q.queue_number || 0);
        const num = (Math.max(0, ...nums) + 1);
        await apiClient.entities.QueueEntry.create({
            queue_number: num,
            patient_id: appt.patient_id,
            patient_name: appt.patient_name,
            doctor_id: appt.doctor_id,
            doctor_name: appt.doctor_name,
            appointment_id: appt.id,
            status: 'waiting',
            check_in_time: new Date().toISOString(),
            estimated_wait_minutes: (schedule?.appointment_duration || 30) * queue.length,
        });
        await updateAppt(appt.id, 'confirmed');
        loadData();
    };

    const queueAction = async (action, entry) => {
        const updates = {
            call: { status: 'in_progress', called_time: new Date().toISOString() },
            complete: { status: 'completed' },
            cancel: { status: 'cancelled' },
            noshow: { status: 'no_show' },
        };
        await apiClient.entities.QueueEntry.update(entry.id, updates[action]);
        loadData();
    };

    const openReschedule = (appt) => {
        setRescheduleTarget(appt);
        setNewDate(appt.appointment_date || today);
        setNewTime(appt.appointment_time || '');
    };
    const doReschedule = async () => {
        if (!rescheduleTarget) return;
        await apiClient.entities.Appointment.update(rescheduleTarget.id, {
            appointment_date: newDate, appointment_time: newTime, status: 'rescheduled',
        });
        setAppointments((prev) => prev.map((a) => (a.id === rescheduleTarget.id ? { ...a, appointment_date: newDate, appointment_time: newTime, status: 'rescheduled' } : a)));
        setRescheduleTarget(null);
        toast({ title: 'Appointment rescheduled' });
    };

    const todaysAppts = appointments.filter((a) => a.appointment_date === today);
    const waitingList = appointments.filter((a) => a.status === 'pending');

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight flex items-center gap-2">
                        <Stethoscope className="w-7 h-7 text-primary" /> Doctor Dashboard
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">Manage your schedule, queue & appointments</p>
                </div>
                {superAdmin && doctors.length > 0 && (
                    <Select value={selectedDoctorId} onValueChange={setSelectedDoctorId}>
                        <SelectTrigger className="w-full sm:w-64"><SelectValue placeholder="Select doctor" /></SelectTrigger>
                        <SelectContent>
                            {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.full_name} — {d.specialization}</SelectItem>)}
                        </SelectContent>
                    </Select>
                )}
            </div>

            {schedule?.emergency_closure && (
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-destructive/10 border border-destructive/30">
                    <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
                    <p className="text-sm font-medium text-destructive">Emergency Closure Active — online booking is paused for this doctor.</p>
                </div>
            )}

            <DoctorStatCards loading={loading} stats={stats} lang={lang} />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    {/* Today's Appointments */}
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass-card rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <CalendarCheck className="w-5 h-5 text-primary" />
                                <h3 className="font-heading font-semibold">Today's Appointments</h3>
                            </div>
                            <span className="text-xs text-muted-foreground">{todaysAppts.length} total</span>
                        </div>
                        {todaysAppts.length === 0 ? (
                            <div className="text-center py-10 text-muted-foreground text-sm">
                                <CalendarCheck className="w-10 h-10 mx-auto mb-2 opacity-30" /> No appointments today
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {todaysAppts.map((a) => (
                                    <div key={a.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-muted/40">
                                        <div className="w-14 h-12 rounded-xl gradient-soft flex flex-col items-center justify-center text-xs font-bold text-primary shrink-0">
                                            <span>{a.appointment_time || '--:--'}</span>
                                            <span className="text-[9px] font-normal">{schedule?.appointment_duration || 30}m</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold truncate">{a.patient_name}</p>
                                            <p className="text-xs text-muted-foreground truncate">{a.reason || a.department || 'General'}</p>
                                        </div>
                                        <StatusBadge status={a.status} />
                                        <div className="flex items-center gap-1 flex-wrap">
                                            {(a.status === 'pending') && (
                                                <>
                                                    <Button size="sm" variant="ghost" onClick={() => updateAppt(a.id, 'confirmed')} className="h-7 px-2 text-xs text-accent"><CheckCircle2 className="w-3.5 h-3.5" /> Confirm</Button>
                                                    <Button size="sm" variant="ghost" onClick={() => addToQueue(a)} className="h-7 px-2 text-xs text-primary"><UserPlus className="w-3.5 h-3.5" /> Queue</Button>
                                                    <Button size="sm" variant="ghost" onClick={() => updateAppt(a.id, 'cancelled')} className="h-7 px-2 text-xs text-destructive"><XCircle className="w-3.5 h-3.5" /> Reject</Button>
                                                </>
                                            )}
                                            {a.status === 'confirmed' && (
                                                <>
                                                    <Button size="sm" variant="ghost" onClick={() => updateAppt(a.id, 'completed')} className="h-7 px-2 text-xs text-accent"><CheckCircle2 className="w-3.5 h-3.5" /> Complete</Button>
                                                    <Button size="sm" variant="ghost" onClick={() => openReschedule(a)} className="h-7 px-2 text-xs text-primary"><RotateCw className="w-3.5 h-3.5" /> Reschedule</Button>
                                                    <Button size="sm" variant="ghost" onClick={() => updateAppt(a.id, 'cancelled')} className="h-7 px-2 text-xs text-destructive"><XCircle className="w-3.5 h-3.5" /> Cancel</Button>
                                                </>
                                            )}
                                            {a.status === 'completed' && (
                                                <Button size="sm" variant="ghost" onClick={() => openReschedule(a)} className="h-7 px-2 text-xs text-primary"><RotateCw className="w-3.5 h-3.5" /> Follow-up</Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>

                    {/* Waiting List */}
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-card rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <ListChecks className="w-5 h-5 text-amber-500" />
                                <h3 className="font-heading font-semibold">Waiting List</h3>
                            </div>
                            <span className="text-xs text-muted-foreground">{waitingList.length} pending</span>
                        </div>
                        {waitingList.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm">
                                <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" /> No pending requests
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {waitingList.map((a) => (
                                    <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold truncate">{a.patient_name}</p>
                                            <p className="text-[11px] text-muted-foreground">{a.appointment_date} · {a.appointment_time || 'TBD'}</p>
                                        </div>
                                        <Button size="sm" variant="outline" onClick={() => addToQueue(a)} className="h-7 px-2 text-xs"><UserPlus className="w-3.5 h-3.5" /> Accept</Button>
                                        <Button size="sm" variant="ghost" onClick={() => updateAppt(a.id, 'cancelled')} className="h-7 px-2 text-xs text-destructive">Reject</Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>

                    {/* Missed & Cancelled */}
                    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="glass-card rounded-2xl p-5">
                            <div className="flex items-center gap-2 mb-3"><CalendarX className="w-5 h-5 text-amber-500" /><h3 className="font-heading font-semibold">Missed</h3></div>
                            <div className="space-y-2">
                                {appointments.filter((a) => a.status === 'pending' && a.appointment_date < today).slice(0, 5).map((a) => (
                                    <div key={a.id} className="text-sm p-2 rounded-lg bg-muted/40"><p className="font-medium truncate">{a.patient_name}</p><p className="text-[11px] text-muted-foreground">{a.appointment_date}</p></div>
                                ))}
                                {appointments.filter((a) => a.status === 'pending' && a.appointment_date < today).length === 0 && <p className="text-sm text-muted-foreground">None</p>}
                            </div>
                        </div>
                        <div className="glass-card rounded-2xl p-5">
                            <div className="flex items-center gap-2 mb-3"><XCircle className="w-5 h-5 text-destructive" /><h3 className="font-heading font-semibold">Cancelled</h3></div>
                            <div className="space-y-2">
                                {appointments.filter((a) => a.status === 'cancelled').slice(0, 5).map((a) => (
                                    <div key={a.id} className="text-sm p-2 rounded-lg bg-muted/40"><p className="font-medium truncate">{a.patient_name}</p><p className="text-[11px] text-muted-foreground">{a.appointment_date}</p></div>
                                ))}
                                {appointments.filter((a) => a.status === 'cancelled').length === 0 && <p className="text-sm text-muted-foreground">None</p>}
                            </div>
                        </div>
                    </motion.div>
                </div>

                <div className="space-y-4">
                    <QueueManagement queue={queue} onAction={queueAction} />
                </div>
            </div>

            {/* Reschedule Dialog */}
            <Dialog open={!!rescheduleTarget} onOpenChange={(o) => !o && setRescheduleTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reschedule Appointment</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div>
                            <Label className="mb-1.5 block text-sm">New Date</Label>
                            <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                        </div>
                        <div>
                            <Label className="mb-1.5 block text-sm">New Time</Label>
                            <Input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
                        <Button onClick={doReschedule} disabled={!newDate}>Reschedule</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}