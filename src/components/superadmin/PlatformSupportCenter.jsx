import React, { useEffect, useMemo, useState } from 'react';
import { LifeBuoy, Building2, Search, X, Send } from 'lucide-react';
import { motion } from 'framer-motion';
import { apiClient } from '@/api/client';
import { useEntitySync } from '@/hooks/useEntitySync';
import { useLang } from '@/lib/LangContext';
import { useToast } from '@/components/ui/use-toast';
import { formatDate, formatDateTime } from '@/lib/format';
import { Image } from '@/components/ui/image';

const PRIORITY_STYLE = {
    low: 'bg-muted text-muted-foreground',
    medium: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400',
    high: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    urgent: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
};

const STATUS_LABEL = { open: 'مفتوحة', in_progress: 'قيد المعالجة', resolved: 'تم الحل', closed: 'مغلقة' };
const PRIORITY_LABEL = { low: 'منخفضة', medium: 'متوسطة', high: 'مرتفعة', urgent: 'عاجلة' };

export default function PlatformSupportCenter() {
    const { lang } = useLang();
    const { toast } = useToast();
    const [tickets, setTickets] = useState([]);
    const [centers, setCenters] = useState([]);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [replyId, setReplyId] = useState(null);
    const [replyText, setReplyText] = useState('');

    const load = async () => {
        try {
            const [t, c] = await Promise.all([
                apiClient.entities.SupportTicket.list('-created_date', 300),
                apiClient.entities.MedicalCenter.list('-created_date', 300),
            ]);
            setTickets(t || []);
            setCenters(c || []);
        } catch (e) { /* best-effort */ }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['SupportTicket', 'MedicalCenter'], load);

    const centerName = (id) => (centers.find((c) => c.id === id) || {}).name || '—';

    const filtered = useMemo(() => {
        let list = tickets;
        if (statusFilter !== 'all') list = list.filter((t) => t.status === statusFilter);
        if (search) {
            const q = search.toLowerCase();
            list = list.filter((t) =>
                (t.title || '').toLowerCase().includes(q) ||
                (t.description || '').toLowerCase().includes(q) ||
                (t.reporter_name || '').toLowerCase().includes(q) ||
                (t.center_name || '').toLowerCase().includes(q)
            );
        }
        return list;
    }, [tickets, statusFilter, search]);

    const update = async (id, patch) => {
        try {
            await apiClient.entities.SupportTicket.update(id, patch);
            toast({ title: 'تم التحديث' });
            load();
        } catch (e) {
            toast({ title: 'تعذّر التحديث', description: e.message, variant: 'destructive' });
        }
    };

    const sendReply = async (id) => {
        if (!replyText.trim()) return;
        await update(id, { reply: replyText.trim(), status: 'in_progress' });
        setReplyId(null); setReplyText('');
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <LifeBuoy className="w-5 h-5 text-primary" />
                <div>
                    <h3 className="font-heading font-semibold">Platform Support Center</h3>
                    <p className="text-xs text-muted-foreground">تذاكر الدعم والبلاغات من كل المراكز — محدّثة لحظيًا.</p>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="كل التذاكر" value={tickets.length} />
                <Stat label="مفتوحة" value={tickets.filter((t) => t.status === 'open').length} />
                <Stat label="قيد المعالجة" value={tickets.filter((t) => t.status === 'in_progress').length} />
                <Stat label="عاجلة" value={tickets.filter((t) => t.priority === 'urgent').length} />
            </div>

            <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث…" className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">كل الحالات</option>
                    <option value="open">مفتوحة</option>
                    <option value="in_progress">قيد المعالجة</option>
                    <option value="resolved">تم الحل</option>
                    <option value="closed">مغلقة</option>
                </select>
            </div>

            <div className="space-y-3">
                {filtered.length === 0 ? (
                    <div className="glass-card rounded-2xl p-12 text-center">
                        <LifeBuoy className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                        <p className="text-muted-foreground">لا توجد تذاكر دعم.</p>
                    </div>
                ) : filtered.map((t, i) => (
                    <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="glass-card rounded-2xl p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="flex items-center gap-1.5 text-sm font-semibold"><Building2 className="w-4 h-4 text-primary" /> {t.center_name || centerName(t.center_id)}</span>
                                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${PRIORITY_STYLE[t.priority || 'medium']}`}>{PRIORITY_LABEL[t.priority || 'medium']}</span>
                                    <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-muted text-muted-foreground">{STATUS_LABEL[t.status || 'open']}</span>
                                    <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-primary/10 text-primary">{t.reporter_type === 'center_admin' ? 'مشرف مركز' : 'مريض'}</span>
                                </div>
                                <h4 className="font-heading font-semibold mt-1.5">{t.title}</h4>
                                {t.description && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{t.description}</p>}
                                <p className="text-xs text-muted-foreground mt-2">
                                    المُبلِّغ: {t.reporter_name || '—'} {t.reporter_email ? `· ${t.reporter_email}` : ''} {t.reporter_phone ? `· ${t.reporter_phone}` : ''}
                                </p>
                                <p className="text-[11px] text-muted-foreground mt-1">
                                    أُنشئ: {t.created_date ? formatDateTime(t.created_date, lang) : '—'} · آخر تحديث: {t.updated_date ? formatDateTime(t.updated_date, lang) : '—'}
                                </p>
                                {t.screenshot_url && (
                                    <a href={t.screenshot_url} target="_blank" rel="noreferrer" className="inline-block mt-2">
                                        <Image src={t.screenshot_url} className="w-28 h-28 rounded-xl object-cover" />
                                    </a>
                                )}
                                {t.reply && (
                                    <div className="mt-2 p-3 rounded-xl bg-muted/50 text-sm">
                                        <p className="text-xs font-semibold text-muted-foreground mb-1">رد المنصة:</p>
                                        <p className="whitespace-pre-wrap">{t.reply}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
                            <select value={t.priority || 'medium'} onChange={(e) => update(t.id, { priority: e.target.value })} className="px-2 py-1.5 rounded-lg bg-muted/50 border border-border/60 text-xs font-semibold">
                                {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                            <button onClick={() => update(t.id, { status: 'in_progress' })} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 hover:bg-amber-500/20">قيد المعالجة</button>
                            <button onClick={() => update(t.id, { status: 'resolved' })} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-accent/10 text-accent hover:bg-accent/20">تم الحل</button>
                            <button onClick={() => update(t.id, { status: 'closed' })} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-muted-foreground hover:bg-muted/60">إغلاق</button>
                            <button onClick={() => { setReplyId(replyId === t.id ? null : t.id); setReplyText(t.reply || ''); }} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 flex items-center gap-1"><Send className="w-3.5 h-3.5" /> رد</button>
                        </div>

                        {replyId === t.id && (
                            <div className="flex items-center gap-2 pt-1">
                                <input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="اكتب ردك…" className="flex-1 px-3 py-2 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                                <button onClick={() => sendReply(t.id)} className="px-4 py-2 rounded-xl gradient-primary text-white text-sm font-semibold">إرسال</button>
                            </div>
                        )}
                    </motion.div>
                ))}
            </div>
        </div>
    );
}

function Stat({ label, value }) {
    return (
        <div className="glass-card rounded-2xl p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-heading font-bold mt-1">{value}</p>
        </div>
    );
}