import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    Search, Plus, Pill, AlertTriangle, X, Barcode, Calendar, Pencil, Trash2,
    Minus, ImagePlus, ShieldAlert,
} from 'lucide-react';
import { apiClient } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { useAuth } from '@/lib/AuthContext';
import { isSuperAdmin } from '@/lib/super-admin';
import { useUserRole } from '@/hooks/useUserRole';
import { formatDate, formatCurrency } from '@/lib/format';
import { useEntitySync } from '@/hooks/useEntitySync';
import { Image } from '@/components/ui/image';

const emptyForm = {
    name: '', scientific_name: '', category: '', description: '', barcode: '',
    stock_quantity: 0, expiration_date: '', manufacturer: '', supplier: '',
    purchase_price: 0, selling_price: 0, low_stock_threshold: 10, image_url: '', status: 'available',
};

const STATUS_STYLE = {
    available: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    unavailable: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    discontinued: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
};

export default function Pharmacy() {
    const { t, lang } = useLang();
    const { toast } = useToast();
    const { user } = useAuth();
    const { isCenterAdmin, myCenterId } = useUserRole();
    const admin = isSuperAdmin(user) || isCenterAdmin;

    const [meds, setMeds] = useState(null);
    const [search, setSearch] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [editId, setEditId] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);

    const load = async () => {
        try { setMeds(await apiClient.entities.Medicine.list('-created_date', 300)); }
        catch { setMeds([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Medicine'], load);

    const scopedMeds = useMemo(
        () => (isCenterAdmin ? (meds || []).filter((m) => m.center_id === myCenterId)
            : (user?.center_id ? (meds || []).filter((m) => m.center_id === user.center_id) : (meds || []))),
        [meds, isCenterAdmin, myCenterId, user]
    );

    const filtered = useMemo(() => {
        if (!meds) return [];
        const q = search.trim().toLowerCase();
        if (!q) return scopedMeds;
        return scopedMeds.filter((m) =>
            m.name?.toLowerCase().includes(q) ||
            m.scientific_name?.toLowerCase().includes(q) ||
            m.category?.toLowerCase().includes(q)
        );
    }, [scopedMeds, search]);

    const lowStock = useMemo(
        () => scopedMeds.filter((m) => (m.stock_quantity || 0) <= (m.low_stock_threshold || 10)),
        [scopedMeds]
    );

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const onImage = async (file) => {
        if (!file) return;
        setUploading(true);
        try {
            const { file_url } = await apiClient.integrations.Core.UploadFile({ file });
            setField('image_url', file_url);
        } catch (e) {
            toast({ title: t('uploadImage'), description: e.message, variant: 'destructive' });
        } finally { setUploading(false); }
    };

    const openAdd = () => { setEditId(null); setForm(emptyForm); setShowForm(true); };
    const openEdit = (m) => { setEditId(m.id); setForm({ ...emptyForm, ...m }); setShowForm(true); };

    const save = async (e) => {
        e.preventDefault();
        if (!form.name || !form.category) { toast({ title: t('reqFieldsMsg'), variant: 'destructive' }); return; }
        setSaving(true);
        try {
            const payload = {
                ...form,
                stock_quantity: Number(form.stock_quantity) || 0,
                purchase_price: Number(form.purchase_price) || 0,
                selling_price: Number(form.selling_price) || 0,
                low_stock_threshold: Number(form.low_stock_threshold) || 10,
            };
            if (editId) {
                await apiClient.entities.Medicine.update(editId, payload);
                toast({ title: t('medicineUpdated') });
            } else {
                await apiClient.entities.Medicine.create({ ...payload, center_id: isCenterAdmin ? myCenterId : '' });
                toast({ title: t('medicineAdded') });
            }
            setShowForm(false); setForm(emptyForm); setEditId(null); load();
        } catch (e) {
            toast({ title: e.message, variant: 'destructive' });
        } finally { setSaving(false); }
    };

    const remove = async (m) => {
        if (!confirm(t('deleteConfirm'))) return;
        await apiClient.entities.Medicine.delete(m.id);
        toast({ title: t('medicineDeleted') });
        load();
    };

    const adjustQty = async (m, delta) => {
        const next = Math.max(0, (m.stock_quantity || 0) + delta);
        await apiClient.entities.Medicine.update(m.id, { stock_quantity: next });
        setMeds((prev) => (prev || []).map((x) => (x.id === m.id ? { ...x, stock_quantity: next } : x)));
    };

    const hasQuery = search.trim().length > 0;
    const showUnavailable = hasQuery && filtered.length === 0;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">{t('pharmacy')}</h1>
                    <p className="text-muted-foreground text-sm mt-1">{scopedMeds.length} {t('medicinesCount')}</p>
                </div>
                {admin && (
                    <button onClick={openAdd} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                        <Plus className="w-4 h-4" /> {t('addMedicine')}
                    </button>
                )}
            </div>

            {lowStock.length > 0 && admin && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card rounded-2xl p-4 border-amber-500/30 flex items-center gap-3 bg-amber-50/50 dark:bg-amber-500/5">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                    <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                        {lowStock.length} {t('runningLow')}: {lowStock.map((m) => m.name).join('، ')}
                    </p>
                </motion.div>
            )}

            <div className="glass-card rounded-2xl p-4">
                <div className="relative">
                    <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('searchMeds')} className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
            </div>

            {meds === null ? (
                <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : showUnavailable ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <Pill className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground font-medium">{t('medUnavailable')}</p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <Pill className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">{t('noMedsFound')}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((m, i) => {
                        const low = (m.stock_quantity || 0) <= (m.low_stock_threshold || 10);
                        const expired = m.expiration_date && new Date(m.expiration_date) < new Date();
                        const isAvail = (m.status || 'available') === 'available' && !expired;
                        return (
                            <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="glass-card rounded-2xl p-4 hover:shadow-lg transition-all group">
                                <div className="flex items-start justify-between mb-2 gap-2">
                                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-muted flex items-center justify-center shrink-0">
                                        {m.image_url
                                            ? <Image src={m.image_url} fittingType="fill" className="w-full h-full" />
                                            : <Pill className="w-6 h-6 text-primary" />}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {admin && (
                                            <>
                                                <button onClick={() => openEdit(m)} className="p-1.5 rounded-lg hover:bg-primary/10 hover:text-primary transition-all"><Pencil className="w-4 h-4" /></button>
                                                <button onClick={() => remove(m)} className="p-1.5 rounded-lg hover:bg-destructive/10 hover:text-destructive transition-all"><Trash2 className="w-4 h-4" /></button>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <h3 className="font-semibold text-sm truncate">{m.name}</h3>
                                {m.scientific_name && <p className="text-xs text-muted-foreground truncate">{m.scientific_name}</p>}
                                <p className="text-[11px] text-muted-foreground mb-2">{m.category}</p>
                                {m.description && <p className="text-[11px] text-muted-foreground mb-2 line-clamp-2">{m.description}</p>}
                                {m.manufacturer && <p className="text-[11px] text-muted-foreground mb-1">{t('manufacturer')}: {m.manufacturer}</p>}
                                <div className="flex items-center gap-2 text-xs mb-2">
                                    {m.barcode && <span className="flex items-center gap-1 text-muted-foreground"><Barcode className="w-3 h-3" />{m.barcode}</span>}
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                    <div>
                                        <p className="text-lg font-bold">{formatCurrency(m.selling_price, lang)}</p>
                                        <p className="text-[10px] text-muted-foreground">{t('cost')} {formatCurrency(m.purchase_price, lang)}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className={`text-sm font-bold ${low ? 'text-amber-500' : 'text-foreground'}`}>{m.stock_quantity}</span>
                                        <p className="text-[10px] text-muted-foreground">{t('inStock')}</p>
                                    </div>
                                </div>
                                {admin && (
                                    <div className="flex items-center gap-2 mt-2">
                                        <button onClick={() => adjustQty(m, -1)} className="flex-1 py-1 rounded-lg bg-muted hover:bg-destructive/10 hover:text-destructive text-xs font-semibold flex items-center justify-center gap-1"><Minus className="w-3 h-3" /> {t('decrease')}</button>
                                        <button onClick={() => adjustQty(m, 1)} className="flex-1 py-1 rounded-lg bg-muted hover:bg-accent/10 hover:text-accent text-xs font-semibold flex items-center justify-center gap-1"><Plus className="w-3 h-3" /> {t('increase')}</button>
                                    </div>
                                )}
                                {m.expiration_date && (
                                    <div className="mt-2 text-[10px] flex items-center gap-1 text-muted-foreground">
                                        <Calendar className="w-3 h-3" /> {t('expiryDate')}: {formatDate(m.expiration_date, lang)}
                                        {expired && <span className="text-destructive font-semibold mx-1">{t('expired')}</span>}
                                    </div>
                                )}
                                <div className="mt-2">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold ${isAvail ? STATUS_STYLE.available : STATUS_STYLE.unavailable}`}>
                                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                                        {isAvail ? t('medAvailable') : t('unavailable')}
                                    </span>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            {!admin && (
                <div className="glass-card rounded-2xl p-4 flex items-center gap-3 border-primary/20 bg-primary/5">
                    <ShieldAlert className="w-5 h-5 text-primary shrink-0" />
                    <p className="text-sm text-muted-foreground">{t('adminOnlyManage')}</p>
                </div>
            )}

            {showForm && admin && (
                <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()} className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card">
                            <h2 className="font-heading font-bold text-lg">{editId ? t('editMedicine') : t('addMedicine')}</h2>
                            <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={save} className="p-6 space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="w-20 h-20 rounded-xl overflow-hidden bg-muted flex items-center justify-center">
                                    {form.image_url
                                        ? <Image src={form.image_url} fittingType="fill" className="w-full h-full" />
                                        : <Pill className="w-8 h-8 text-muted-foreground" />}
                                </div>
                                <label className="cursor-pointer flex items-center gap-2 px-3 py-2 rounded-xl bg-muted hover:bg-primary/10 hover:text-primary text-xs font-semibold transition-colors">
                                    <ImagePlus className="w-4 h-4" /> {uploading ? t('loading') : t('uploadImage')}
                                    <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage(e.target.files?.[0])} disabled={uploading} />
                                </label>
                            </div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('medicineName')} *</label><input required value={form.name} onChange={(e) => setField('name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('scientificName')}</label><input value={form.scientific_name} onChange={(e) => setField('scientific_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('category')} *</label><input required value={form.category} onChange={(e) => setField('category', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('description')}</label><textarea rows={2} value={form.description} onChange={(e) => setField('description', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('manufacturer')}</label><input value={form.manufacturer} onChange={(e) => setField('manufacturer', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('stockQty')}</label><input type="number" value={form.stock_quantity} onChange={(e) => setField('stock_quantity', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('lowStockAlert')}</label><input type="number" value={form.low_stock_threshold} onChange={(e) => setField('low_stock_threshold', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('purchasePrice')}</label><input type="number" value={form.purchase_price} onChange={(e) => setField('purchase_price', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('sellingPrice')}</label><input type="number" value={form.selling_price} onChange={(e) => setField('selling_price', Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('barcode')}</label><input value={form.barcode} onChange={(e) => setField('barcode', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('supplier')}</label><input value={form.supplier} onChange={(e) => setField('supplier', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('expiryDate')}</label><input type="date" value={form.expiration_date} onChange={(e) => setField('expiration_date', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                                <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">{t('status')}</label><select value={form.status} onChange={(e) => setField('status', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">{['available', 'unavailable', 'discontinued'].map((s) => <option key={s} value={s}>{t(s)}</option>)}</select></div>
                            </div>
                            <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30 disabled:opacity-50">{saving ? t('loading') : t('saveMedicine')}</button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}