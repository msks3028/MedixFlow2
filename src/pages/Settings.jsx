import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Save, Languages, Palette } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useTheme } from '@/lib/ThemeContext';
import { useLang } from '@/lib/LangContext';

export default function Settings() {
    const { toast } = useToast();
    const { theme, toggleTheme } = useTheme();
    const { lang, toggleLang } = useLang();
    const [form, setForm] = useState({
        clinic_name: 'MediCore Medical Center',
        address: '123 Healthcare Ave, Medical District',
        phone: '+1 (555) 123-4567',
        email: 'info@medicore.com',
        currency: 'EGP',
    });

    const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const save = (e) => {
        e.preventDefault();
        toast({ title: 'Settings saved successfully' });
    };

    return (
        <div className="space-y-6 max-w-3xl">
            <div>
                <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight">Settings</h1>
                <p className="text-muted-foreground text-sm mt-1">Manage your clinic configuration</p>
            </div>

            <form onSubmit={save} className="glass-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                    <Building2 className="w-5 h-5 text-primary" />
                    <h2 className="font-heading font-semibold">Clinic Information</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Clinic Name</label><input value={form.clinic_name} onChange={(e) => setField('clinic_name', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Phone</label><input value={form.phone} onChange={(e) => setField('phone', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Email</label><input value={form.email} onChange={(e) => setField('email', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                    <div><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Currency</label><select value={form.currency} onChange={(e) => setField('currency', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"><option>EGP</option></select></div>
                    <div className="sm:col-span-2"><label className="block text-xs font-semibold text-muted-foreground mb-1.5">Address</label><input value={form.address} onChange={(e) => setField('address', e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>
                </div>
            </form>

            <div className="glass-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                    <Palette className="w-5 h-5 text-primary" />
                    <h2 className="font-heading font-semibold">Appearance</h2>
                </div>
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm font-semibold">Theme</p>
                        <p className="text-xs text-muted-foreground">Switch between light and dark mode</p>
                    </div>
                    <button onClick={toggleTheme} className={`relative w-14 h-7 rounded-full transition-colors ${theme === 'dark' ? 'bg-primary' : 'bg-muted'}`}>
                        <motion.span layout className="absolute top-0.5 w-6 h-6 rounded-full bg-white shadow" style={{ left: theme === 'dark' ? 28 : 2 }} />
                    </button>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-border/60">
                    <div className="flex items-center gap-2">
                        <Languages className="w-4 h-4 text-primary" />
                        <div>
                            <p className="text-sm font-semibold">Language</p>
                            <p className="text-xs text-muted-foreground">Current: {lang === 'en' ? 'English' : 'العربية'}</p>
                        </div>
                    </div>
                    <button onClick={toggleLang} className="px-4 py-2 rounded-xl border border-border hover:bg-muted text-sm font-semibold">{lang === 'en' ? 'العربية' : 'English'}</button>
                </div>
            </div>

            <button onClick={save} className="gradient-primary text-white px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg shadow-primary/30">
                <Save className="w-4 h-4" /> Save Changes
            </button>
        </div>
    );
}