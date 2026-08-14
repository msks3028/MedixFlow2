import React, { useState, useEffect } from 'react';
import { FileText, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';

const EMPTY = {
    website_name: '', hero_title: '', hero_subtitle: '', hero_image_url: '', announcement_text: '',
    services: '', specialties: '', faq: '', terms_conditions: '', privacy_policy: '',
    contact_phone: '', contact_email: '', contact_address: '',
};

export default function CmsEditor({ settings, loading, onSave }) {
    const { toast } = useToast();
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (settings) {
            setForm({
                website_name: settings.website_name || '',
                hero_title: settings.hero_title || '', hero_subtitle: settings.hero_subtitle || '', hero_image_url: settings.hero_image_url || '',
                announcement_text: settings.announcement_text || '',
                services: settings.services || '', specialties: settings.specialties || '', faq: settings.faq || '',
                terms_conditions: settings.terms_conditions || '', privacy_policy: settings.privacy_policy || '',
                contact_phone: settings.contact_phone || '', contact_email: settings.contact_email || '', contact_address: settings.contact_address || '',
            });
        }
    }, [settings]);

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const save = async () => {
        setSaving(true);
        try { await onSave(form); toast({ title: 'Content saved — live now' }); }
        catch (e) { toast({ title: 'Save failed', variant: 'destructive' }); }
        finally { setSaving(false); }
    };

    if (loading) return <div className="h-40 rounded-2xl bg-muted animate-pulse" />;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /><h3 className="font-heading font-semibold">Content Management System</h3></div>
                <Button onClick={save} disabled={saving}><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save & Publish'}</Button>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
                <h4 className="font-semibold text-sm">Homepage Hero</h4>
                <div><Label className="mb-1 block text-sm">Website Name</Label><Input value={form.website_name} onChange={(e) => set('website_name', e.target.value)} /></div>
                <div><Label className="mb-1 block text-sm">Hero Title</Label><Input value={form.hero_title} onChange={(e) => set('hero_title', e.target.value)} /></div>
                <div><Label className="mb-1 block text-sm">Hero Subtitle</Label><Textarea value={form.hero_subtitle} onChange={(e) => set('hero_subtitle', e.target.value)} rows={2} /></div>
                <div><Label className="mb-1 block text-sm">Hero Image URL</Label><Input value={form.hero_image_url} onChange={(e) => set('hero_image_url', e.target.value)} /></div>
                <div><Label className="mb-1 block text-sm">Announcement Banner</Label><Input value={form.announcement_text} onChange={(e) => set('announcement_text', e.target.value)} /></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-card rounded-2xl p-5">
                    <h4 className="font-semibold text-sm mb-3">Services (one per line)</h4>
                    <Textarea value={form.services} onChange={(e) => set('services', e.target.value)} rows={6} />
                </div>
                <div className="glass-card rounded-2xl p-5">
                    <h4 className="font-semibold text-sm mb-3">Medical Specialties (one per line)</h4>
                    <Textarea value={form.specialties} onChange={(e) => set('specialties', e.target.value)} rows={6} />
                </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
                <h4 className="font-semibold text-sm mb-3">FAQ (Question | Answer per line)</h4>
                <Textarea value={form.faq} onChange={(e) => set('faq', e.target.value)} rows={6} placeholder="How do I book? | Click the book button and choose a doctor." />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-card rounded-2xl p-5">
                    <h4 className="font-semibold text-sm mb-3">Terms & Conditions</h4>
                    <Textarea value={form.terms_conditions} onChange={(e) => set('terms_conditions', e.target.value)} rows={8} />
                </div>
                <div className="glass-card rounded-2xl p-5">
                    <h4 className="font-semibold text-sm mb-3">Privacy Policy</h4>
                    <Textarea value={form.privacy_policy} onChange={(e) => set('privacy_policy', e.target.value)} rows={8} />
                </div>
            </div>

            <div className="glass-card rounded-2xl p-5 space-y-4">
                <h4 className="font-semibold text-sm">Contact Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div><Label className="mb-1 block text-sm">Phone</Label><Input value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} /></div>
                    <div><Label className="mb-1 block text-sm">Email</Label><Input value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} /></div>
                    <div><Label className="mb-1 block text-sm">Address</Label><Input value={form.contact_address} onChange={(e) => set('contact_address', e.target.value)} /></div>
                </div>
            </div>

            <Button onClick={save} disabled={saving} className="w-full"><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save & Publish All Changes'}</Button>
        </div>
    );
}