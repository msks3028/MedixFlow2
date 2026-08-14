import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Save, Plane, CalendarOff, AlertTriangle, Stethoscope } from 'lucide-react';
import { apiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useEntitySync } from '@/hooks/useEntitySync';
import { cn } from '@/lib/utils';

const DAYS = [
    { idx: 0, label: 'Sun' }, { idx: 1, label: 'Mon' }, { idx: 2, label: 'Tue' },
    { idx: 3, label: 'Wed' }, { idx: 4, label: 'Thu' }, { idx: 5, label: 'Fri' }, { idx: 6, label: 'Sat' },
];
const DURATIONS = [10, 15, 20, 30, 45, 60];

function generateSlots(start, end, duration = 30) {
    const [sh, sm] = (start || '09:00').split(':').map(Number);
    const [eh, em] = (end || '17:00').split(':').map(Number);
    let cur = sh * 60 + sm;
    const e = eh * 60 + em;
    const slots = [];
    while (cur + duration <= e) {
        slots.push(`${String(Math.floor(cur / 60)).padStart(2, '0')}:${String(cur % 60).padStart(2, '0')}`);
        cur += duration;
    }
    return slots;
}

const EMPTY = {
    working_days: '1,2,3,4,5', working_hours_start: '09:00', working_hours_end: '17:00',
    appointment_duration: 30, blocked_dates: '', vacation_start: '', vacation_end: '',
    emergency_closure: false, booking_open: true,
};

export default function ScheduleManager({ logAction }) {
    const { toast } = useToast();
    const [doctors, setDoctors] = useState(null);
    const [selectedId, setSelectedId] = useState('');
    const [schedule, setSchedule] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);

    const load = async () => {
        try {
            const docs = await apiClient.entities.Doctor.list('-created_date', 200);
            setDoctors(docs);
            if (!selectedId && docs.length) setSelectedId(docs[0].id);
        } catch { setDoctors([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Doctor', 'DoctorSchedule'], load);

    const loadSchedule = async (id) => {
        if (!id) { setSchedule(null); return; }
        try {
            const scheds = await apiClient.entities.DoctorSchedule.filter({ doctor_id: id }, '-created_date', 10);
            const s = scheds[0] || null;
            setSchedule(s);
            setForm({
                working_days: s?.working_days || '1,2,3,4,5',
                working_hours_start: s?.working_hours_start || '09:00',
                working_hours_end: s?.working_hours_end || '17:00',
                appointment_duration: s?.appointment_duration || 30,
                blocked_dates: s?.blocked_dates || '',
                vacation_start: s?.vacation_start || '',
                vacation_end: s?.vacation_end || '',
                emergency_closure: s?.emergency_closure || false,
                booking_open: s?.is_active !== false,
            });
        } catch { setSchedule(null); }
    };
    useEffect(() => { if (selectedId) loadSchedule(selectedId); }, [selectedId]);

    const selectedDoctor = (doctors || []).find((d) => d.id === selectedId);

    const slots = useMemo(
        () => generateSlots(form.working_hours_start, form.working_hours_end, Number(form.appointment_duration) || 30),
        [form.working_hours_start, form.working_hours_end, form.appointment_duration]
    );

    const toggleDay = (idx) => {
        const days = form.working_days.split(',').filter(Boolean).map(Number);
        const next = days.includes(idx) ? days.filter((d) => d !== idx) : [...days, idx].sort((a, b) => a - b);
        setForm({ ...form, working_days: next.join(',') });
    };

    const save = async () => {
        if (!selectedId) return;
        setSaving(true);
        try {
            const availability = form.emergency_closure
                ? 'emergency_leave'
                : form.booking_open ? 'available_today' : 'unavailable_today';
            await apiClient.entities.Doctor.update(selectedId, {
                available_days: form.working_days,
                working_hours_start: form.working_hours_start,
                working_hours_end: form.working_hours_end,
                appointment_duration: Number(form.appointment_duration) || 30,
                availability_status: availability,
                is_online: form.booking_open,
            });
            const payload = {
                doctor_id: selectedId,
                doctor_name: selectedDoctor?.full_name,
                working_days: form.working_days,
                working_hours_start: form.working_hours_start,
                working_hours_end: form.working_hours_end,
                appointment_duration: Number(form.appointment_duration) || 30,
                blocked_dates: form.blocked_dates,
                vacation_start: form.vacation_start,
                vacation_end: form.vacation_end,
                emergency_closure: form.emergency_closure,
                is_active: form.booking_open,
            };
            if (schedule) await apiClient.entities.DoctorSchedule.update(schedule.id, payload);
            else { const created = await apiClient.entities.DoctorSchedule.create(payload); setSchedule(created); }
            await logAction('Update Doctor Schedule', `${selectedDoctor?.full_name} → ${form.working_hours_start}-${form.working_hours_end} (${form.appointment_duration}m)`);
            toast({ title: 'تم حفظ الجدول — التحديث فوري لكل البوابات' });
        } catch (e) {
            toast({ title: 'تعذّر الحفظ', description: e.message, variant: 'destructive' });
        } finally { setSaving(false); }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-primary" />
                <div>
                    <h3 className="font-heading font-semibold">إدارة جداول الأطباء — للسوبر أدمن فقط</h3>
                    <p className="text-xs text-muted-foreground">أي تعديل ينعكس فورًا على بوابة المرضى والحجز والأطباء.</p>
                </div>
            </div>

            {!doctors ? (
                <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : doctors.length === 0 ? (
                <p className="text-sm text-muted-foreground">لا يوجد أطباء. أضف طبيبًا أولًا من تبويب Doctors.</p>
            ) : (
                <>
                    <div className="glass-card rounded-2xl p-4">
                        <Label className="mb-1.5 block text-xs flex items-center gap-1"><Stethoscope className="w-3.5 h-3.5" /> اختر الطبيب</Label>
                        <Select value={selectedId} onValueChange={setSelectedId}>
                            <SelectTrigger className="w-full"><SelectValue placeholder="اختر طبيبًا" /></SelectTrigger>
                            <SelectContent>
                                {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.full_name} — {d.specialization}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="glass-card rounded-2xl p-5 space-y-5">
                        <div>
                            <Label className="mb-2 block text-xs">أيام العمل</Label>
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
                                <Label className="mb-1.5 block text-xs">بداية العمل</Label>
                                <Input type="time" value={form.working_hours_start} onChange={(e) => setForm({ ...form, working_hours_start: e.target.value })} />
                            </div>
                            <div>
                                <Label className="mb-1.5 block text-xs">نهاية العمل</Label>
                                <Input type="time" value={form.working_hours_end} onChange={(e) => setForm({ ...form, working_hours_end: e.target.value })} />
                            </div>
                        </div>

                        <div>
                            <Label className="mb-1.5 block text-xs">مدة الكشف (دقيقة)</Label>
                            <Select value={String(form.appointment_duration)} onValueChange={(v) => setForm({ ...form, appointment_duration: Number(v) })}>
                                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} دقيقة</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className="mb-1.5 block text-xs flex items-center gap-1"><Plane className="w-3 h-3" /> بداية الإجازة</Label>
                                <Input type="date" value={form.vacation_start} onChange={(e) => setForm({ ...form, vacation_start: e.target.value })} />
                            </div>
                            <div>
                                <Label className="mb-1.5 block text-xs flex items-center gap-1"><Plane className="w-3 h-3" /> نهاية الإجازة</Label>
                                <Input type="date" value={form.vacation_end} onChange={(e) => setForm({ ...form, vacation_end: e.target.value })} />
                            </div>
                        </div>

                        <div>
                            <Label className="mb-1.5 block text-xs flex items-center gap-1"><CalendarOff className="w-3 h-3" /> تواريخ محجوبة</Label>
                            <Input placeholder="2026-08-01, 2026-08-15" value={form.blocked_dates} onChange={(e) => setForm({ ...form, blocked_dates: e.target.value })} />
                            <p className="text-[11px] text-muted-foreground mt-1">افصل بين التواريخ بفاصلة</p>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-destructive" />
                                <div>
                                    <p className="text-sm font-medium">إغلاق طارئ</p>
                                    <p className="text-[11px] text-muted-foreground">إيقاف كل الحجوزات مؤقتًا</p>
                                </div>
                            </div>
                            <Switch checked={form.emergency_closure} onCheckedChange={(v) => setForm({ ...form, emergency_closure: v })} />
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-xl bg-primary/5 border border-primary/20">
                            <div>
                                <p className="text-sm font-medium">فتح الحجز</p>
                                <p className="text-[11px] text-muted-foreground">السماح للمرضى بالحجز مع هذا الطبيب</p>
                            </div>
                            <Switch checked={form.booking_open} onCheckedChange={(v) => setForm({ ...form, booking_open: v })} />
                        </div>

                        {slots.length > 0 && (
                            <div>
                                <Label className="mb-1.5 block text-xs">معاينة المواعيد المتولدة تلقائيًا ({slots.length})</Label>
                                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto scrollbar-thin">
                                    {slots.map((s) => (
                                        <span key={s} className="px-2 py-1 rounded-lg bg-muted text-[11px] font-semibold text-muted-foreground">{s}</span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <Button onClick={save} disabled={saving || !selectedId} className="w-full">
                            <Save className="w-4 h-4" /> {saving ? 'جارٍ الحفظ…' : 'حفظ الجدول'}
                        </Button>
                    </div>
                </>
            )}
        </div>
    );
}