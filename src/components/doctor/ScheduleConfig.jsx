import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, Plane, AlertTriangle, Save, CalendarOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

const DAYS = [
    { idx: 0, label: 'Sun' }, { idx: 1, label: 'Mon' }, { idx: 2, label: 'Tue' },
    { idx: 3, label: 'Wed' }, { idx: 4, label: 'Thu' }, { idx: 5, label: 'Fri' }, { idx: 6, label: 'Sat' },
];
const DURATIONS = [10, 15, 20, 30, 45, 60];

export default function ScheduleConfig({ schedule, onSave }) {
    const { toast } = useToast();
    const [form, setForm] = useState({
        working_days: '1,2,3,4,5', working_hours_start: '09:00', working_hours_end: '17:00',
        appointment_duration: 30, blocked_dates: '', vacation_start: '', vacation_end: '', emergency_closure: false,
    });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (schedule) {
            setForm({
                working_days: schedule.working_days || '1,2,3,4,5',
                working_hours_start: schedule.working_hours_start || '09:00',
                working_hours_end: schedule.working_hours_end || '17:00',
                appointment_duration: schedule.appointment_duration || 30,
                blocked_dates: schedule.blocked_dates || '',
                vacation_start: schedule.vacation_start || '',
                vacation_end: schedule.vacation_end || '',
                emergency_closure: schedule.emergency_closure || false,
            });
        }
    }, [schedule]);

    const toggleDay = (idx) => {
        const days = form.working_days.split(',').filter(Boolean).map(Number);
        const next = days.includes(idx) ? days.filter((d) => d !== idx) : [...days, idx].sort((a, b) => a - b);
        setForm({ ...form, working_days: next.join(',') });
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await onSave(form);
            toast({ title: 'Schedule updated successfully' });
        } catch (e) {
            toast({ title: 'Failed to save schedule', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="glass-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-5">
                <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center">
                    <Clock className="w-4 h-4 text-white" />
                </div>
                <div>
                    <h3 className="font-heading font-semibold">Schedule Configuration</h3>
                    <p className="text-xs text-muted-foreground">Working days, hours, duration & closures</p>
                </div>
            </div>

            <div className="space-y-5">
                <div>
                    <Label className="mb-2 block text-xs">Working Days</Label>
                    <div className="flex flex-wrap gap-2">
                        {DAYS.map((d) => {
                            const active = form.working_days.split(',').filter(Boolean).map(Number).includes(d.idx);
                            return (
                                <button key={d.idx} type="button" onClick={() => toggleDay(d.idx)}
                                    className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                                        active ? 'gradient-primary text-white shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/70')}>
                                    {d.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <Label className="mb-1.5 block text-xs">Start Time</Label>
                        <Input type="time" value={form.working_hours_start} onChange={(e) => setForm({ ...form, working_hours_start: e.target.value })} />
                    </div>
                    <div>
                        <Label className="mb-1.5 block text-xs">End Time</Label>
                        <Input type="time" value={form.working_hours_end} onChange={(e) => setForm({ ...form, working_hours_end: e.target.value })} />
                    </div>
                </div>

                <div>
                    <Label className="mb-1.5 block text-xs">Appointment Duration (minutes)</Label>
                    <Select value={String(form.appointment_duration)} onValueChange={(v) => setForm({ ...form, appointment_duration: Number(v) })}>
                        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} minutes</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <Label className="mb-1.5 block text-xs flex items-center gap-1"><Plane className="w-3 h-3" /> Vacation Start</Label>
                        <Input type="date" value={form.vacation_start} onChange={(e) => setForm({ ...form, vacation_start: e.target.value })} />
                    </div>
                    <div>
                        <Label className="mb-1.5 block text-xs flex items-center gap-1"><Plane className="w-3 h-3" /> Vacation End</Label>
                        <Input type="date" value={form.vacation_end} onChange={(e) => setForm({ ...form, vacation_end: e.target.value })} />
                    </div>
                </div>

                <div>
                    <Label className="mb-1.5 block text-xs flex items-center gap-1"><CalendarOff className="w-3 h-3" /> Blocked Dates</Label>
                    <Input placeholder="2026-08-01, 2026-08-15" value={form.blocked_dates} onChange={(e) => setForm({ ...form, blocked_dates: e.target.value })} />
                    <p className="text-[11px] text-muted-foreground mt-1">Comma-separated dates</p>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-destructive" />
                        <div>
                            <p className="text-sm font-medium">Emergency Closure</p>
                            <p className="text-[11px] text-muted-foreground">Temporarily stop all bookings</p>
                        </div>
                    </div>
                    <Switch checked={form.emergency_closure} onCheckedChange={(v) => setForm({ ...form, emergency_closure: v })} />
                </div>

                <Button onClick={handleSave} disabled={saving} className="w-full">
                    <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save Schedule'}
                </Button>
            </div>
        </motion.div>
    );
}