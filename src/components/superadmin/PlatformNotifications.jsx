import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Building2, Search } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useEntitySync } from '@/hooks/useEntitySync';
import { useLang } from '@/lib/LangContext';
import { formatDateTime, formatDate } from '@/lib/format';
import StatusBadge from '@/components/StatusBadge';

const TYPE_LABEL = {
    appointment_booked: 'حجز جديد',
    appointment_cancelled: 'إلغاء',
    appointment_confirmed: 'تأكيد',
    appointment_rescheduled: 'إعادة جدولة',
    payment_completed: 'دفع',
    schedule_changed: 'تغيير جدول',
    doctor_added: 'طبيب جديد',
    system_announcement: 'إعلان',
    support_ticket: 'بلاغ',
};

export default function PlatformNotifications() {
    const { lang } = useLang();
    const [notifications, setNotifications] = useState([]);
    const [centers, setCenters] = useState([]);
    const [centerFilter, setCenterFilter] = useState('all');
    const [search, setSearch] = useState('');

    const load = async () => {
        try {
            const [n, c] = await Promise.all([
                apiClient.entities.Notification.list('-created_date', 200),
                apiClient.entities.MedicalCenter.list('-created_date', 300),
            ]);
            setNotifications(n || []);
            setCenters(c || []);
        } catch (e) { /* best-effort */ }
    };
    useEffect(() => { load(); }, []);
    useEntitySync(['Notification', 'MedicalCenter'], load);

    const centerName = (id) => (centers.find((c) => c.id === id) || {}).name || '—';

    const filtered = useMemo(() => {
        let list = notifications;
        if (centerFilter !== 'all') list = list.filter((n) => n.center_id === centerFilter);
        if (search) {
            const q = search.toLowerCase();
            list = list.filter((n) =>
                (n.title || '').toLowerCase().includes(q) ||
                (n.message || '').toLowerCase().includes(q) ||
                (n.patient_name || '').toLowerCase().includes(q) ||
                (n.doctor_name || '').toLowerCase().includes(q) ||
                (n.center_name || '').toLowerCase().includes(q)
            );
        }
        return list;
    }, [notifications, centerFilter, search]);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary" />
                <div>
                    <h3 className="font-heading font-semibold">Platform Notifications</h3>
                    <p className="text-xs text-muted-foreground">كل الإشعارات من جميع المراكز — محدّثة لحظيًا.</p>
                </div>
            </div>

            <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث في الإشعارات…" className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <select value={centerFilter} onChange={(e) => setCenterFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">كل المراكز</option>
                    {centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </div>

            <div className="glass-card rounded-2xl overflow-hidden">
                <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border/60 text-left rtl:text-right">
                                <th className="px-4 py-3 font-semibold text-muted-foreground">المركز</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">النوع</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">المريض</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">الطبيب</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">التاريخ</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground hidden md:table-cell">الوقت</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground">الحالة</th>
                                <th className="px-4 py-3 font-semibold text-muted-foreground hidden lg:table-cell">الطابع الزمني</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr><td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">لا توجد إشعارات.</td></tr>
                            ) : filtered.map((n) => (
                                <tr key={n.id} className="border-b border-border/40 hover:bg-muted/40">
                                    <td className="px-4 py-3"><span className="flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5 text-muted-foreground" />{n.center_name || centerName(n.center_id)}</span></td>
                                    <td className="px-4 py-3 font-semibold">{TYPE_LABEL[n.type] || n.type}</td>
                                    <td className="px-4 py-3">{n.patient_name || '—'}</td>
                                    <td className="px-4 py-3">{n.doctor_name || '—'}</td>
                                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{n.ref_date ? formatDate(n.ref_date, lang) : '—'}</td>
                                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{n.ref_time || '—'}</td>
                                    <td className="px-4 py-3">{n.status_text ? <StatusBadge status={n.status_text} /> : '—'}</td>
                                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground text-xs">{n.created_date ? formatDateTime(n.created_date, lang) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}