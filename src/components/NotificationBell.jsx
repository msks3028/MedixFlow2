import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Bell, CheckCheck, CheckCircle2, XCircle, CreditCard, CalendarClock, Stethoscope, Megaphone,
} from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import { formatDateTime } from '@/lib/format';
import { useLang } from '@/lib/LangContext';

const TYPE_CONFIG = {
    appointment_booked: { icon: CheckCircle2, color: 'text-accent', bg: 'bg-accent/10' },
    appointment_cancelled: { icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10' },
    payment_completed: { icon: CreditCard, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
    schedule_changed: { icon: CalendarClock, color: 'text-primary', bg: 'bg-primary/10' },
    doctor_added: { icon: Stethoscope, color: 'text-violet-600', bg: 'bg-violet-500/10' },
    system_announcement: { icon: Megaphone, color: 'text-amber-600', bg: 'bg-amber-500/10' },
};

export default function NotificationBell() {
    const { lang } = useLang();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const { notifications, markAsRead, markAllRead } = useNotifications();

    useEffect(() => {
        const onClick = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);

    const list = notifications || [];
    const unread = list.filter((n) => !n.is_read);
    const previous = list.filter((n) => n.is_read);

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={() => setOpen((o) => !o)}
                className="p-2.5 rounded-xl hover:bg-muted transition-colors relative"
                title="Notifications"
            >
                <Bell className="w-[18px] h-[18px]" />
                {unread.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                        {unread.length > 9 ? '9+' : unread.length}
                    </span>
                )}
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.97 }}
                        transition={{ duration: 0.16 }}
                        className="absolute top-full mt-2 end-0 w-[340px] max-w-[calc(100vw-2rem)] glass-card rounded-2xl shadow-2xl border border-border/60 overflow-hidden z-50"
                    >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
                            <div>
                                <p className="font-heading font-semibold text-sm">الإشعارات</p>
                                <p className="text-[11px] text-muted-foreground">{unread.length} جديدة</p>
                            </div>
                            {unread.length > 0 && (
                                <button
                                    onClick={markAllRead}
                                    className="text-[11px] font-semibold text-primary flex items-center gap-1 hover:bg-primary/10 px-2 py-1 rounded-lg"
                                >
                                    <CheckCheck className="w-3.5 h-3.5" /> تعليم الكل كمقروء
                                </button>
                            )}
                        </div>

                        <div className="max-h-[420px] overflow-y-auto scrollbar-thin">
                            {list.length === 0 ? (
                                <div className="text-center py-10 text-muted-foreground text-sm">
                                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                                    لا توجد إشعارات
                                </div>
                            ) : (
                                <>
                                    {unread.length > 0 && (
                                        <Section title="إشعارات جديدة" items={unread} markAsRead={markAsRead} lang={lang} />
                                    )}
                                    {previous.length > 0 && (
                                        <Section title="إشعارات سابقة" items={previous} markAsRead={markAsRead} lang={lang} muted />
                                    )}
                                </>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function Section({ title, items, markAsRead, lang, muted }) {
    return (
        <div className={muted ? 'opacity-60' : ''}>
            <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{title}</p>
            <div className="space-y-1 px-2 pb-2">
                {items.map((n) => {
                    const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.system_announcement;
                    const Icon = cfg.icon;
                    return (
                        <button
                            key={n.id}
                            onClick={() => markAsRead(n.id)}
                            className="w-full text-start flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-muted/60 transition-colors"
                        >
                            <div className={`w-8 h-8 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center shrink-0`}>
                                <Icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold leading-snug">{n.title}</p>
                                {n.message && <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug line-clamp-2">{n.message}</p>}
                                <p className="text-[10px] text-muted-foreground/70 mt-1">{n.created_date ? formatDateTime(n.created_date, lang) : ''}</p>
                            </div>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}