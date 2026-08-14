import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ImagePlus, LifeBuoy, AlertTriangle, Loader2 } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useToast } from '@/components/ui/use-toast';
import { pushNotification } from '@/lib/notify';
import { pushSystemAlert } from '@/lib/alerts';
import { Image } from '@/components/ui/image';

const PRIORITIES = [
    { v: 'low', l: 'منخفضة' },
    { v: 'medium', l: 'متوسطة' },
    { v: 'high', l: 'مرتفعة' },
    { v: 'urgent', l: 'عاجلة' },
];

const CATEGORIES = [
    { v: 'booking', l: 'مشكلة حجز' },
    { v: 'payment', l: 'مشكلة دفع' },
    { v: 'technical', l: 'مشكلة تقنية' },
    { v: 'doctor', l: 'مشكلة طبيب' },
    { v: 'other', l: 'أخرى' },
];

/**
 * Reusable help / report modal.
 * mode = 'admin'  → Center Admin requests help from the Platform Owner.
 * mode = 'patient' → Patient reports a problem to their Medical Center Admin.
 */
export default function HelpModal({ open, onClose, mode, centerId, centerName, adminName, userId, userEmail, userName }) {
    const { toast } = useToast();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [priority, setPriority] = useState('medium');
    const [category, setCategory] = useState('booking');
    const [phone, setPhone] = useState('');
    const [screenshot, setScreenshot] = useState('');
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const reset = () => { setTitle(''); setDescription(''); setPriority('medium'); setCategory('booking'); setPhone(''); setScreenshot(''); };

    const onFile = async (file) => {
        if (!file) return;
        setUploading(true);
        try {
            const { file_url } = await apiClient.integrations.Core.UploadFile({ file });
            setScreenshot(file_url);
        } catch (e) {
            toast({ title: 'تعذّر رفع الصورة', description: e.message, variant: 'destructive' });
        } finally { setUploading(false); }
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!title.trim()) { toast({ title: 'يرجى إدخال العنوان', variant: 'destructive' }); return; }
        setSubmitting(true);
        try {
            const ticket = {
                center_id: centerId || '',
                center_name: centerName || '',
                admin_name: adminName || '',
                reporter_type: mode === 'admin' ? 'center_admin' : 'patient',
                reporter_id: userId || '',
                reporter_name: userName || '',
                reporter_email: userEmail || '',
                reporter_phone: phone,
                category: mode === 'admin' ? 'help_request' : category,
                title: title.trim(),
                description: description.trim(),
                screenshot_url: screenshot,
                priority,
                status: 'open',
                reply: '',
            };
            await apiClient.entities.SupportTicket.create(ticket);
            if (mode === 'admin') {
                // Notify the Platform Owner (system alert appears in the monitoring panel).
                await pushSystemAlert({
                    centerId, centerName,
                    severity: priority === 'urgent' ? 'critical' : 'warning',
                    category: 'system',
                    title: `طلب مساعدة: ${title.trim()}`,
                    message: `${adminName || ''} — ${description.slice(0, 140)}`,
                });
            } else {
                // Notify ONLY this center's admin (center broadcast).
                await pushNotification({
                    type: 'support_ticket',
                    title: 'بلاغ مشكلة من مريض',
                    message: `${title.trim()} — ${description.slice(0, 140)}`,
                    centerId, centerName,
                    patientName: userName || '',
                });
            }
            toast({ title: mode === 'admin' ? 'تم إرسال طلب المساعدة للمنصة' : 'تم إرسال البلاغ لإدارة المركز' });
            reset();
            onClose();
        } catch (err) {
            toast({ title: 'تعذّر الإرسال', description: err.message, variant: 'destructive' });
        } finally { setSubmitting(false); }
    };

    const isAdmin = mode === 'admin';

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
                >
                    <motion.div
                        initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                        onClick={(e) => e.stopPropagation()}
                        className="glass-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin"
                    >
                        <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 sticky top-0 glass-card z-10">
                            <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                                {isAdmin ? <LifeBuoy className="w-5 h-5 text-primary" /> : <AlertTriangle className="w-5 h-5 text-destructive" />}
                                {isAdmin ? 'طلب مساعدة' : 'الإبلاغ عن مشكلة'}
                            </h2>
                            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={submit} className="p-6 space-y-4">
                            {!isAdmin && (
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">نوع المشكلة</label>
                                    <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                        {CATEGORIES.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className="block text-xs font-semibold text-muted-foreground mb-1.5">{isAdmin ? 'العنوان' : 'الموضوع'} *</label>
                                <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-muted-foreground mb-1.5">الوصف</label>
                                <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-muted-foreground mb-1.5">الأولوية</label>
                                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40">
                                    {PRIORITIES.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
                                </select>
                            </div>
                            {!isAdmin && (
                                <div>
                                    <label className="block text-xs font-semibold text-muted-foreground mb-1.5">رقم الهاتف</label>
                                    <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                </div>
                            )}
                            <div className="flex items-center gap-4">
                                <div className="w-20 h-20 rounded-xl overflow-hidden bg-muted flex items-center justify-center">
                                    {screenshot ? <Image src={screenshot} fittingType="fill" className="w-full h-full" /> : <ImagePlus className="w-8 h-8 text-muted-foreground" />}
                                </div>
                                <label className="cursor-pointer flex items-center gap-2 px-3 py-2 rounded-xl bg-muted hover:bg-primary/10 hover:text-primary text-xs font-semibold transition-colors">
                                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />} رفع لقطة شاشة (اختياري)
                                    <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} disabled={uploading} />
                                </label>
                            </div>
                            <button type="submit" disabled={submitting || uploading} className="w-full py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-lg shadow-primary/30 disabled:opacity-50 flex items-center justify-center gap-2">
                                {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> جارٍ الإرسال…</> : 'إرسال'}
                            </button>
                        </form>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}