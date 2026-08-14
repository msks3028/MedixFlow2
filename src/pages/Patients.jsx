import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search, Plus, Filter, MoreVertical, Edit2, Trash2, Archive,
    Phone, MapPin, Droplet, Calendar, X, User,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import StatusBadge from '@/components/StatusBadge';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { formatDate, initials } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { useUserRole } from '@/hooks/useUserRole';

const emptyForm = {
    full_name: '', national_id: '', medical_record_number: '', gender: 'male',
    date_of_birth: '', phone: '', emergency_contact: '', address: '',
    blood_type: 'Unknown', insurance_company: '', medical_history: '',
    chronic_diseases: '', allergies: '', previous_operations: '',
    current_medications: '', notes: '', status: 'active',
};

export default function Patients() {
    const { t, lang } = useLang();
    const { toast } = useToast();
    const { isCenterAdmin, myCenterId } = useUserRole();
    const [patients, setPatients] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [genderFilter, setGenderFilter] = useState('all');
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const load = async () => {
        try {
            const data = await apiClient.entities.Patient.list('-created_date', 200);
            setPatients(data);
        } catch { setPatients([]); }
    };

    useEffect(() => { load(); }, []);
    useEntitySync('Patient', load);

    const filtered = useMemo(() => {
        if (!patients) return [];
        return patients.filter((p) => {
            const q = search.toLowerCase();
            const matchSearch = !q || p.full_name?.toLowerCase().includes(q) || p.phone?.includes(q) || p.medical_record_number?.toLowerCase().includes(q);
            const matchStatus = statusFilter === 'all' || p.status === statusFilter;
            const matchGender = genderFilter === 'all' || p.gender === genderFilter;
            const matchCenter = !isCenterAdmin || p.center_id === myCenterId;
            return matchSearch && matchStatus && matchGender && matchCenter;
        });
    }, [patients, search, statusFilter, genderFilter]);

    const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
    const openEdit = (p) => { setEditing(p); setForm({ ...emptyForm, ...p }); setShowForm(true); };

    const save = async (e) => {
        e.preventDefault();
        try {
            const age = form.date_of_birth ? Math.floor((Date.now() - new Date(form.date_of_birth)) / (365.25 * 24 * 3600 * 1000)) : undefined;
            const payload = { ...form, age, center_id: isCenterAdmin ? myCenterId : (editing?.center_id || '') };
            if (editing) {
                await apiClient.entities.Patient.update(editing.id, payload);
                toast({ title: 'Patient updated successfully' });
            } else {
                await apiClient.entities.Patient.create(payload);
                toast({ title: 'Patient registered successfully' });
            }
            setShowForm(false);
            load();
        } catch (err) {
            toast({ title: 'Error saving patient', description: err.message, variant: 'destructive' });
        }
    };

    const remove = async (p) => {
        if (!confirm(`Delete ${p.full_name}?`)) return;
        await apiClient.entities.Patient.delete(p.id);
        toast({ title: 'Patient deleted' });
        load();
    };

    const archive = async (p) => {
        await apiClient.entities.Patient.update(p.id, { status: p.status === 'archived' ? 'active' : 'archived' });

        load();
    };

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('patients')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">{filtered.length} patient{filtered.length !== 1 ? 's' : ''} found</p>
                </div>
                <button onClick={openCreate} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30 hover:shadow-xl transition-all">
                    <Plus className="w-4 h-4" /> {t('addPatient')}
                </button>
            </div>

            <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                        value={search} onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by name, phone, or MRN…"
                        className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                </select>
                <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">All Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                </select>
            </div>

            {patients === null ? (
                <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : filtered.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <User className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">No patients found. Try adjusting filters or add a new patient.</p>
                </div>
            ) : (
                <div className="glass-card rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto scrollbar-thin">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border/60 text-left rtl:text-right">
                                    <th className="px-4 py-3 font-semibold text-muted-foreground">Patient</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground">MRN</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">Phone</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">Blood</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">DOB</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                                    <th className="px-4 py-3 font-semibold text-muted-foreground text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((p, i) => (
                                    <motion.tr
                                        key={p.id}
                                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                                        className="border-b border-border/40 hover:bg-muted/40 transition-colors"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl gradient-soft flex items-center justify-center text-xs font-bold text-primary shrink-0">
                                                    {initials(p.full_name)}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="font-semibold truncate">{p.full_name}</p>
                                                    <p className="text-xs text-muted-foreground capitalize">{p.gender}{p.age ? ` · ${p.age}y` : ''}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{p.medical_record_number || '—'}</td>
                                        <td className="px-4 py-3 hidden md:table-cell">{p.phone || '—'}</td>
                                        <td className="px-4 py-3 hidden lg:table-cell">
                                            <span className="inline-flex items-center gap-1"><Droplet className="w-3.5 h-3.5 text-red-400" />{p.blood_type || '—'}</span>
                                        </td>
                                        <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">{p.date_of_birth ? formatDate(p.date_of_birth, lang) : '—'}</td>
                                        <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-end gap-1">
                                                <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-primary/10 hover:text-primary" title="Edit"><Edit2 className="w-4 h-4" /></button>
                                                <button onClick={() => archive(p)} className="p-1.5 rounded-lg hover:bg-amber-500/10 hover:text-amber-600" title="Archive"><Archive className="w-4 h-4" /></button>
                                                <button onClick={() => remove(p)} className="p-1.5 rounded-lg hover:bg-destructive/10 hover:text-destructive" title="Delete"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </motion.tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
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
                            className="glass-card rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto scrollbar-thin"
                        >
                            <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card z-10">
                                <h2 className="font-heading font-bold text-lg">{editing ? 'Edit Patient' : 'Register New Patient'}</h2>
                                <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={save} className="p-6 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <Field label="Full Name *" value={form.full_name} onChange={(v) => setField('full_name', v)} required />
                                    <Field label="Phone *" value={form.phone} onChange={(v) => setField('phone', v)} required />
                                    <Field label="National ID" value={form.national_id} onChange={(v) => setField('national_id', v)} />
                                    <Field label="Medical Record No." value={form.medical_record_number} onChange={(v) => setField('medical_record_number', v)} />
                                    <Select label="Gender" value={form.gender} onChange={(v) => setField('gender', v)} options={[{ v: 'male', l: 'Male' }, { v: 'female', l: 'Female' }]} />
                                    <Field label="Date of Birth" type="date" value={form.date_of_birth} onChange={(v) => setField('date_of_birth', v)} />
                                    <Select label="Blood Type" value={form.blood_type} onChange={(v) => setField('blood_type', v)} options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ v: b, l: b }))} />
                                    <Field label="Emergency Contact" value={form.emergency_contact} onChange={(v) => setField('emergency_contact', v)} />
                                    <Field label="Insurance Company" value={form.insurance_company} onChange={(v) => setField('insurance_company', v)} />
                                    <Field label="Address" value={form.address} onChange={(v) => setField('address', v)} />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <TextArea label="Medical History" value={form.medical_history} onChange={(v) => setField('medical_history', v)} />
                                    <TextArea label="Chronic Diseases" value={form.chronic_diseases} onChange={(v) => setField('chronic_diseases', v)} />
                                    <TextArea label="Allergies" value={form.allergies} onChange={(v) => setField('allergies', v)} />
                                    <TextArea label="Previous Operations" value={form.previous_operations} onChange={(v) => setField('previous_operations', v)} />
                                    <TextArea label="Current Medications" value={form.current_medications} onChange={(v) => setField('current_medications', v)} />
                                    <TextArea label="Notes" value={form.notes} onChange={(v) => setField('notes', v)} />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-xl border border-border hover:bg-muted text-sm font-semibold">Cancel</button>
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30">{editing ? 'Update Patient' : 'Register Patient'}</button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function Field({ label, value, onChange, type = 'text', required }) {
    return (
        <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">{label}</label>
            <input
                type={type} value={value || ''} onChange={(e) => onChange(e.target.value)} required={required}
                className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:bg-card transition-all"
            />
        </div>
    );
}

function TextArea({ label, value, onChange }) {
    return (
        <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">{label}</label>
            <textarea
                value={value || ''} onChange={(e) => onChange(e.target.value)} rows={2}
                className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:bg-card transition-all resize-none"
            />
        </div>
    );
}

function Select({ label, value, onChange, options }) {
    return (
        <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">{label}</label>
            <select
                value={value || ''} onChange={(e) => onChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
                {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
            </select>
        </div>
    );
}