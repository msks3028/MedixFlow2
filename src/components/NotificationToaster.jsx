import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    CheckCircle2, XCircle, CreditCard, CalendarClock, Stethoscope, Megaphone, X,
} from 'lucide-react';
import { NOTIFICATION_EVENT } from '@/lib/notify';

const TYPE_CONFIG = {
    appointment_booked: { icon: CheckCircle2, color: 'text-accent', bg: 'bg-accent/10' },
    appointment_cancelled: { icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10' },
    payment_completed: { icon: CreditCard, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
    schedule_changed: { icon: CalendarClock, color: 'text-primary', bg: 'bg-primary/10' },
    doctor_added: { icon: Stethoscope, color: 'text-violet-600', bg: 'bg-violet-500/10' },
    system_announcement: { icon: Megaphone, color: 'text-amber-600', bg: 'bg-amber-500/10' },
};

export default function NotificationToaster() {
    const [toasts, setToasts] = useState([]);

    useEffect(() => {
        const handler = (e) => {
            const { type, title, message } = e.detail || {};
            const notificationText = `${title ?? ""} ${message ?? ""}`.trim().toLowerCase();
            if (notificationText.includes("patient archived")) return;
            const id = Date.now() + Math.random();
            const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.system_announcement;
            setToasts((prev) => [...prev, { id, type, title, message, cfg }]);
            // Auto-dismiss after 5 seconds
            setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== id));
            }, 5000);
        };
        window.addEventListener(NOTIFICATION_EVENT, handler);
        return () => window.removeEventListener(NOTIFICATION_EVENT, handler);
    }, []);

    const dismiss = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

    return (
        <div className="fixed top-20 right-4 rtl:right-auto rtl:left-4 z-[100] w-[340px] max-w-[calc(100vw-2rem)] space-y-2 pointer-events-none">
            <AnimatePresence>
                {toasts.map((t) => {
                    const Icon = t.cfg.icon;
                    return (
                        <motion.div
                            key={t.id}
                            initial={{ opacity: 0, x: 40, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 40, scale: 0.95 }}
                            transition={{ type: 'spring', damping: 24, stiffness: 280 }}
                            className="glass-card rounded-2xl p-4 shadow-xl pointer-events-auto flex items-start gap-3"
                        >
                            <div className={`w-9 h-9 rounded-xl ${t.cfg.bg} ${t.cfg.color} flex items-center justify-center shrink-0`}>
                                <Icon className="w-5 h-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold">{t.title}</p>
                                {t.message && <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{t.message}</p>}
                            </div>
                            <button onClick={() => dismiss(t.id)} className="p-1 rounded-lg hover:bg-muted shrink-0">
                                <X className="w-4 h-4 text-muted-foreground" />
                            </button>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
}