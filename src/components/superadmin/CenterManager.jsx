import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Plus, Trash2, ExternalLink, Shield, Link2, Pause, Play, Settings } from 'lucide-react';
import { apiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useLang } from '@/lib/LangContext';
import { useEntitySync } from '@/hooks/useEntitySync';
import { slugify } from '@/lib/super-admin';
import StatusBadge from '@/components/StatusBadge';

const PLANS = ['Free', 'Basic', 'Pro', 'Enterprise'];

const EMPTY = {
    name: '', logo_url: '', address: '', city: '', phone: '', email: '',
    admin_name: '', admin_email: '', password: '', subscription_plan: 'Basic', expiry_date: '',
};

export default function CenterManager({ logAction }) {
    const { t } = useLang();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [centers, setCenters] = useState(null);
    const [adding, setAdding] = useState(false);
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);

    const load = async () => {
        try { setCenters(await apiClient.entities.MedicalCenter.list('-created_date', 300)); }
        catch { setCenters([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['MedicalCenter'], load);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
    const canCreate = form.name.trim() && form.admin_name.trim() && form.admin_email.trim() && form.password.trim();

    const create = async () => {
        if (!canCreate) { toast({ title: t('reqFieldsMsg'), variant: 'destructive' }); return; }
        setSaving(true);
        try {
            let slug = slugify(form.name) || `center-${Date.now()}`;
            if ((centers || []).some((c) => c.slug === slug)) slug = `${slug}-${Date.now().toString().slice(-4)}`;
            const center = await apiClient.entities.MedicalCenter.create({
                name: form.name.trim(), slug, logo_url: form.logo_url, address: form.address, city: form.city,
                phone: form.phone, email: form.email, admin_name: form.admin_name.trim(),
                admin_email: form.admin_email.trim(), subscription_plan: form.subscription_plan,
                status: 'active', is_active: true, expiry_date: form.expiry_date || undefined,
            });
            // Auto-create the Center Admin account and link it to this center
            try { await apiClient.users.inviteUser(form.admin_email.trim(), 'user'); } catch (e) { /* may already exist */ }
            try {
                const users = await apiClient.entities.User.list('-created_date', 300);
                const u = users.find((x) => x.email && x.email.toLowerCase() === form.admin_email.trim().toLowerCase());
                if (u) await apiClient.entities.User.update(u.id, { center_id: center.id, center_role: 'center_admin' });
            } catch (e) { /* non-fatal */ }
            await logAction('Create Medical Center', `${center.name} — ${form.admin_email} (${form.subscription_plan})`);
            toast({ title: t('centerCreated') });
            setAdding(false); setForm(EMPTY); load();
        } catch (e) {
            toast({ title: 'Error', description: e.message, variant: 'destructive' });
        } finally { setSaving(false); }
    };

    const suspend = async (c) => {
        const next = c.status === 'suspended' ? 'active' : 'suspended';
        await apiClient.entities.MedicalCenter.update(c.id, { status: next, is_active: next === 'active' });
        await logAction(next === 'suspended' ? 'Suspend Center' : 'Activate Center', c.name);
        toast({ title: next === 'suspended' ? 'Center suspended' : 'Center activated' });
        load();
    };

    const remove = async (c) => {
        if (!confirm(`Delete ${c.name}? This cannot be undone.`)) return;
        await apiClient.entities.MedicalCenter.delete(c.id);
        await logAction('Delete Medical Center', c.name);
        toast({ title: 'Center deleted' });
        load();
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-primary" />
                    <div>
                        <h3 className="font-heading font-semibold">{t('medicalCenters')}</h3>
                        <p className="text-xs text-muted-foreground">{t('centerAdmin')} · {centers?.length || 0} centers</p>
                    </div>
                </div>
                <Button onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> {t('addCenter')}</Button>
            </div>

            {!centers ? (
                <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : centers.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noCenters')}</p>
            ) : (
                <div className="space-y-3">
                    {centers.map((c) => (
                        <div key={c.id} className="glass-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                <div className="w-12 h-12 rounded-xl gradient-soft flex items-center justify-center shrink-0">
                                    <Building2 className="w-6 h-6 text-primary" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <p className="font-semibold truncate">{c.name}</p>
                                        <StatusBadge status={c.status || 'active'} />
                                        <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[11px] font-semibold">{c.subscription_plan || 'Basic'}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">{t('centerAdmin')}: {c.admin_name} · {c.admin_email}</p>
                                    <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground">
                                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                                        <span className="font-mono truncate">{window.location.origin}/center/{c.slug}</span>
                                    </div>
                                    {c.expiry_date && <p className="text-[11px] text-muted-foreground mt-0.5">{t('expiryDateCenter')}: {c.expiry_date}</p>}
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <Button size="sm" variant="outline" onClick={() => window.open(`/center/${c.slug}`, '_blank')} title={t('viewCenter')}>
                                    <ExternalLink className="w-3.5 h-3.5" /> Open
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => navigate(`/center-admin?center=${c.id}`)} title="Manage Center">
                                    <Settings className="w-3.5 h-3.5" /> Manage
                                </Button>
                                <Button size="icon" variant="ghost" className="text-amber-600" onClick={() => suspend(c)} title={c.status === 'suspended' ? 'Activate' : 'Suspend'}>
                                    {c.status === 'suspended' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                                </Button>
                                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(c)} title={t('delete')}>
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2"><Shield className="w-5 h-5 text-primary" /> {t('addCenter')}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 py-2 max-h-[70vh] overflow-y-auto scrollbar-thin">
                        <div><Label className="mb-1 block text-sm">{t('centerName')} *</Label><Input value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
                        <div><Label className="mb-1 block text-sm">{t('centerLogo')}</Label><Input value={form.logo_url} onChange={(e) => set('logo_url', e.target.value)} placeholder="https://…" /></div>
                        <div className="grid grid-cols-2 gap-3">
                            <div><Label className="mb-1 block text-sm">{t('city')}</Label><Input value={form.city} onChange={(e) => set('city', e.target.value)} /></div>
                            <div><Label className="mb-1 block text-sm">{t('centerPhone')}</Label><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
                        </div>
                        <div><Label className="mb-1 block text-sm">{t('centerAddress')}</Label><Input value={form.address} onChange={(e) => set('address', e.target.value)} /></div>
                        <div><Label className="mb-1 block text-sm">{t('centerEmail')}</Label><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
                        <div className="pt-2 border-t border-border/60">
                            <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1"><Shield className="w-3.5 h-3.5" /> {t('centerAdmin')}</p>
                            <div className="space-y-3">
                                <div><Label className="mb-1 block text-sm">{t('adminName')} *</Label><Input value={form.admin_name} onChange={(e) => set('admin_name', e.target.value)} /></div>
                                <div><Label className="mb-1 block text-sm">{t('adminEmail')} *</Label><Input type="email" value={form.admin_email} onChange={(e) => set('admin_email', e.target.value)} /></div>
                                <div><Label className="mb-1 block text-sm">{t('password')} *</Label><Input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} /></div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="mb-1 block text-sm">Subscription Plan</Label>
                                <select value={form.subscription_plan} onChange={(e) => set('subscription_plan', e.target.value)} className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                                    {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </div>
                            <div><Label className="mb-1 block text-sm">{t('expiryDateCenter')}</Label><Input type="date" value={form.expiry_date} onChange={(e) => set('expiry_date', e.target.value)} /></div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAdding(false)}>{t('cancel')}</Button>
                        <Button onClick={create} disabled={!canCreate || saving}>{saving ? t('loading') : t('createCenter')}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}