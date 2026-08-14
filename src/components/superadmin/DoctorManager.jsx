import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Stethoscope } from 'lucide-react';
import { apiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { useEntitySync } from '@/hooks/useEntitySync';

const AVAILABILITY = [
    'available_today', 'unavailable_today', 'on_vacation', 'fully_booked', 'emergency_leave',
];
const DURATIONS = [10, 15, 20, 30, 45, 60];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const EMPTY_FORM = {
    full_name: '', specialization: '', department: '', consultation_fee: '',
    working_hours_start: '09:00', working_hours_end: '17:00', appointment_duration: 30,
    available_days: '', clinic_id: '', clinic_name: '', city: '',
    availability_status: 'available_today', is_online: true,
};

const parseDays = (s) => (s ? s.split(',').filter(Boolean).map(Number) : []);
const toggleDay = (s, idx) => {
    const set = new Set(parseDays(s));
    set.has(idx) ? set.delete(idx) : set.add(idx);
    return Array.from(set).sort((a, b) => a - b).join(',');
};

function DayPicker({ value, onChange, t }) {
    const selected = new Set(parseDays(value));
    return (
        <div className="flex flex-wrap gap-1.5">
            {DAY_KEYS.map((key, i) => (
                <button
                    key={key}
                    type="button"
                    onClick={() => onChange(toggleDay(value, i))}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${selected.has(i) ? 'gradient-primary text-white' : 'bg-muted text-muted-foreground hover:bg-primary/10'}`}
                >
                    {t(key)}
                </button>
            ))}
        </div>
    );
}

export default function DoctorManager({ logAction }) {
    const { toast } = useToast();
    const { t } = useLang();
    const [doctors, setDoctors] = useState(null);
    const [clinics, setClinics] = useState([]);
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);

    const load = async () => {
        try {
            const [docs, cls] = await Promise.all([
                apiClient.entities.Doctor.list('-created_date', 100),
                apiClient.entities.Clinic.list('-created_date', 100),
            ]);
            setDoctors(docs);
            setClinics(cls);
        } catch (e) { setDoctors([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Doctor', 'Clinic'], load);

    const patch = async (doc, data) => {
        await apiClient.entities.Doctor.update(doc.id, data);
        setDoctors((prev) => (prev || []).map((d) => (d.id === doc.id ? { ...d, ...data } : d)));
    };

    const setAvailability = async (doc, value) => {
        await patch(doc, { availability_status: value });
        await logAction('Update Doctor Availability', `${doc.full_name} → ${value}`);
        toast({ title: t('doctorUpdated') });
    };
    const setFee = async (doc, val) => {
        const v = Number(val) || 0; await patch(doc, { consultation_fee: v });
        await logAction('Update Consultation Fee', `${doc.full_name} → ${v}`);
    };
    const setDuration = async (doc, val) => {
        const v = Number(val); await patch(doc, { appointment_duration: v });
        await logAction('Update Appointment Duration', `${doc.full_name} → ${v} min`);
    };
    const setHours = async (doc, field, val) => {
        await patch(doc, { [field]: val });
        await logAction('Update Working Hours', `${doc.full_name} ${field} → ${val}`);
    };
    const setDays = async (doc, val) => {
        await patch(doc, { available_days: val });
        await logAction('Update Working Days', `${doc.full_name} → ${val}`);
    };
    const toggleOnline = async (doc, v) => {
        await patch(doc, { is_online: v });
        await logAction(v ? 'Open Booking' : 'Close Booking', doc.full_name);
    };
    const remove = async (doc) => {
        await apiClient.entities.Doctor.delete(doc.id);
        setDoctors((prev) => (prev || []).filter((d) => d.id !== doc.id));
        await logAction('Delete Doctor', doc.full_name);
        toast({ title: t('doctorDeleted') });
    };

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const selectClinic = (clinicId) => {
        const clinic = clinics.find((c) => c.id === clinicId);
        setForm((f) => ({ ...f, clinic_id: clinicId, clinic_name: clinic?.name || '', city: f.city || clinic?.city || '' }));
    };

    const canAdd =
        form.full_name.trim() &&
        form.specialization.trim() &&
        form.clinic_name.trim() &&
        Number(form.consultation_fee) > 0 &&
        parseDays(form.available_days).length > 0 &&
        form.working_hours_start &&
        form.working_hours_end &&
        form.appointment_duration;

    const add = async () => {
        if (!canAdd) { toast({ title: t('reqFieldsMsg'), variant: 'destructive' }); return; }
        const created = await apiClient.entities.Doctor.create({
            ...form,
            consultation_fee: Number(form.consultation_fee) || 0,
            appointment_duration: Number(form.appointment_duration) || 30,
            availability_status: form.availability_status || 'available_today',
            is_online: form.is_online !== false,
        });
        setDoctors((prev) => [created, ...(prev || [])]);
        await logAction('Add Doctor', `${created.full_name} (${created.specialization})`);
        setAdding(false);
        setForm(EMPTY_FORM);
        toast({ title: t('doctorAdded') });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-primary" />
                    <h3 className="font-heading font-semibold">{t('manageDoctors')}</h3>
                </div>
                <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> {t('addDoctor')}</Button>
            </div>

            {!doctors ? (
                <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : doctors.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noDoctors')}</p>
            ) : (
                <div className="space-y-3">
                    {doctors.map((d) => (
                        <div key={d.id} className="glass-card rounded-2xl p-4">
                            <div className="flex items-start gap-3 flex-wrap">
                                <div className="flex-1 min-w-[180px]">
                                    <p className="font-semibold">{d.full_name}</p>
                                    <p className="text-xs text-muted-foreground">{d.specialization} · {d.department || t('allDays')} · {d.clinic_name || '—'}</p>
                                    <div className="mt-2"><DayPicker value={d.available_days || ''} onChange={(v) => setDays(d, v)} t={t} /></div>
                                </div>
                                <div className="w-28">
                                    <Label className="text-[11px] mb-1 block">{t('consultationFee')}</Label>
                                    <Input type="number" defaultValue={d.consultation_fee || 0} onBlur={(e) => setFee(d, e.target.value)} className="h-8 text-xs" />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <Label className="text-[11px]">{t('workingHours')}</Label>
                                    <div className="flex items-center gap-1">
                                        <Input type="time" defaultValue={d.working_hours_start || '09:00'} onBlur={(e) => setHours(d, 'working_hours_start', e.target.value)} className="h-8 text-xs w-28" />
                                        <span className="text-xs text-muted-foreground">—</span>
                                        <Input type="time" defaultValue={d.working_hours_end || '17:00'} onBlur={(e) => setHours(d, 'working_hours_end', e.target.value)} className="h-8 text-xs w-28" />
                                    </div>
                                </div>
                                <Button size="icon" variant="ghost" onClick={() => remove(d)} className="text-destructive mt-4"><Trash2 className="w-4 h-4" /></Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-lg">
                    <DialogHeader><DialogTitle>{t('addDoctor')}</DialogTitle></DialogHeader>
                    <div className="space-y-3 py-2 max-h-[70vh] overflow-y-auto scrollbar-thin">
                        <div><Label className="mb-1 block text-sm">{t('doctorName')} *</Label><Input value={form.full_name} onChange={(e) => setField('full_name', e.target.value)} /></div>
                        <div><Label className="mb-1 block text-sm">{t('specialty')} *</Label><Input value={form.specialization} onChange={(e) => setField('specialization', e.target.value)} /></div>
                        <div>
                            <Label className="mb-1 block text-sm">{t('clinic')} *</Label>
                            <select value={form.clinic_id} onChange={(e) => selectClinic(e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                                <option value="">{t('clinic')}</option>
                                {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div><Label className="mb-1 block text-sm">{t('department')}</Label><Input value={form.department} onChange={(e) => setField('department', e.target.value)} /></div>
                        <div><Label className="mb-1 block text-sm">{t('city')}</Label><Input value={form.city} onChange={(e) => setField('city', e.target.value)} /></div>
                        <div><Label className="mb-1 block text-sm">{t('consultationFee')} *</Label><Input type="number" value={form.consultation_fee} onChange={(e) => setField('consultation_fee', e.target.value)} /></div>
                        <div>
                            <Label className="mb-1 block text-sm">{t('workingDays')} *</Label>
                            <DayPicker value={form.available_days} onChange={(v) => setField('available_days', v)} t={t} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div><Label className="mb-1 block text-sm">{t('startWork')}</Label><Input type="time" value={form.working_hours_start} onChange={(e) => setField('working_hours_start', e.target.value)} /></div>
                            <div><Label className="mb-1 block text-sm">{t('endWork')}</Label><Input type="time" value={form.working_hours_end} onChange={(e) => setField('working_hours_end', e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="mb-1 block text-sm">{t('appointmentDuration')} ({t('min')})</Label>
                                <select value={String(form.appointment_duration)} onChange={(e) => setField('appointment_duration', Number(e.target.value))} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                                    {DURATIONS.map((x) => <option key={x} value={String(x)}>{x}</option>)}
                                </select>
                            </div>
                            <div>
                                <Label className="mb-1 block text-sm">{t('doctorStatus')}</Label>
                                <select value={form.availability_status} onChange={(e) => setField('availability_status', e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                                    {AVAILABILITY.map((a) => <option key={a} value={a}>{t(a)}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch checked={form.is_online} onCheckedChange={(v) => setField('is_online', v)} />
                            <span className="text-sm text-muted-foreground">{t('openBooking')}</span>
                        </div>
                        {!canAdd && <p className="text-xs text-amber-600 font-medium">{t('reqFieldsMsg')}</p>}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAdding(false)}>{t('cancel')}</Button>
                        <Button onClick={add} disabled={!canAdd}>{t('addDoctor')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}