import React, { useState, useEffect } from 'react';
import { Settings, Save, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';

const EMPTY = {
    website_name: '', logo_url: '', primary_color: '#0ea5e9', accent_color: '#10b981',
    theme: 'light', maintenance_mode: false, booking_open: true, whatsapp_number: '',
    holidays: '',
};

export default function SystemSettingsPanel({ settings, loading, onSave }) {
    const { toast } = useToast();
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (settings) {
            setForm({
                website_name: settings.website_name || '', logo_url: settings.logo_url || '',
                primary_color: settings.primary_color || '#0ea5e9', accent_color: settings.accent_color || '#10b981',
                theme: settings.theme || 'light', maintenance_mode: !!settings.maintenance_mode,
                booking_open: settings.booking_open !== false, whatsapp_number: settings.whatsapp_number || '',
                holidays: settings.holidays || '',
            });
        }
    }, [settings]);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const save = async () => {
        setSaving(true);
        try { await onSave(form); toast({ title: 'System settings saved — live now' }); }
        catch (e) { toast({ title: 'Save failed', variant: 'destructive' }); }
        finally { setSaving(false); }
    };

    if (loading) return <div className="h-40 rounded-2xl bg-muted animate-pulse" />;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><Settings className="w-5 h-5 text-primary" /><h3 className="font-heading font-semibold">System Settings</h3></div>
                <Button onClick={save} disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save'}</Button>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
                <h4 className="font-semibold text-sm">Branding</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div><Label className="mb-1 block text-sm">Website Name</Label><Input value={form.website_name} onChange={(e) => set('website_name', e.target.value)} /></div>
                    <div><Label className="mb-1 block text-sm">Logo URL</Label><Input value={form.logo_url} onChange={(e) => set('logo_url', e.target.value)} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <Label className="mb-1 block text-sm">Primary Color</Label>
                        <div className="flex items-center gap-2"><input type="color" value={form.primary_color} onChange={(e) => set('primary_color', e.target.value)} className="w-10 h-9 rounded-md border border-input" /><Input value={form.primary_color} onChange={(e) => set('primary_color', e.target.value)} /></div>
                    </div>
                    <div>
                        <Label className="mb-1 block text-sm">Accent Color</Label>
                        <div className="flex items-center gap-2"><input type="color" value={form.accent_color} onChange={(e) => set('accent_color', e.target.value)} className="w-10 h-9 rounded-md border border-input" /><Input value={form.accent_color} onChange={(e) => set('accent_color', e.target.value)} /></div>
                    </div>
                </div>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
                <h4 className="font-semibold text-sm">Platform Controls</h4>
                <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40">
                    <div><p className="text-sm font-medium">Booking Open</p><p className="text-[11px] text-muted-foreground">Allow new appointment bookings platform-wide</p></div>
                    <Switch checked={form.booking_open} onCheckedChange={(v) => set('booking_open', v)} />
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                    <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-destructive" /><div><p className="text-sm font-medium">Maintenance Mode</p><p className="text-[11px] text-muted-foreground">Take the entire site offline for users</p></div></div>
                    <Switch checked={form.maintenance_mode} onCheckedChange={(v) => set('maintenance_mode', v)} />
                </div>
                <div>
                    <Label className="mb-1 block text-sm">Holidays (comma-separated dates)</Label>
                    <Input value={form.holidays} onChange={(e) => set('holidays', e.target.value)} placeholder="2026-08-01, 2026-12-25" />
                </div>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
                <h4 className="font-semibold text-sm">Communication</h4>
                <div><Label className="mb-1 block text-sm">WhatsApp Number</Label><Input value={form.whatsapp_number} onChange={(e) => set('whatsapp_number', e.target.value)} placeholder="+966 5x xxx xxxx" /></div>
                <p className="text-[11px] text-muted-foreground">SMS, Email & Payment settings require a Builder+ plan with the relevant connectors configured.</p>
            </div>

            <Button onClick={save} disabled={saving} className="w-full"><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save All Settings'}</Button>
        </div>
    );
}