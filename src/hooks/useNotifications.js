import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useUserRole } from '@/hooks/useUserRole';

/**
 * Loads notifications and keeps them in sync via realtime subscription.
 *
 * Center-isolated visibility:
 *  - Platform owner: sees ALL notifications (every center).
 *  - Center admin:   sees only their center's broadcasts (center_id matches,
 *                    target_user_id empty) plus notifications targeted to them.
 *  - Patient/doctor: sees only notifications explicitly targeted to their user id.
 */
export function useNotifications() {
    const { user } = useAuth();
    const { superAdmin, isCenterAdmin, myCenterId } = useUserRole();
    const [notifications, setNotifications] = useState(null);
    const [tick, setTick] = useState(0);

    const load = useCallback(async () => {
        try {
            const list = await apiClient.entities.Notification.list('-created_date', 100);
            setNotifications(list || []);
        } catch {
            setNotifications([]);
        }
    }, []);

    useEffect(() => { load(); }, [load, tick]);

    const visible = (notifications || []).filter((n) => {
        if (superAdmin) {
            // The Platform Owner's bell shows only platform-wide announcements (no center).
            // Center-scoped notifications are monitored from the Platform Dashboard tab only,
            // so booking/payment alerts never reach the Platform Owner as a "received" notification.
            return !n.center_id;
        }
        if (isCenterAdmin) {
            // Center admin: only their center's broadcasts + their own targeted notifications.
            if (n.center_id && n.center_id !== myCenterId) return false;
            if (n.target_user_id && n.target_user_id !== user?.id) return false;
            return true;
        }
        // patient / doctor — only personally-targeted notifications
        return !!n.target_user_id && n.target_user_id === user?.id;
    });

    useEffect(() => {
        let unsub;
        try {
            const entity = apiClient.entities.Notification;
            if (entity && typeof entity.subscribe === 'function') {
                unsub = entity.subscribe(() => setTick((t) => t + 1));
            }
        } catch (e) { /* best-effort */ }
        return () => { if (unsub) unsub(); };
    }, []);

    const markAsRead = useCallback(async (id) => {
        setNotifications((prev) => (prev || []).map((n) => (n.id === id ? { ...n, is_read: true } : n)));
        try { await apiClient.entities.Notification.update(id, { is_read: true }); } catch (e) { /* best-effort */ }
    }, []);

    const markAllRead = useCallback(async () => {
        const unread = visible.filter((n) => !n.is_read);
        if (unread.length === 0) return;
        setNotifications((prev) => (prev || []).map((n) => (n.is_read ? n : { ...n, is_read: true })));
        try { await Promise.all(unread.map((n) => apiClient.entities.Notification.update(n.id, { is_read: true }))); } catch (e) { /* best-effort */ }
    }, [visible]);

    return { notifications: visible, markAsRead, markAllRead, reload: load };
}