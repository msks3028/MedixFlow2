import { apiClient } from '@/api/client';

/**
 * Pushes a system alert to the Super Admin monitoring panel.
 * Best-effort — never throws to avoid blocking the originating flow.
 */
export async function pushSystemAlert({ centerId = '', centerName = '', severity = 'warning', category = 'system', title, message }) {
    try {
        await apiClient.entities.SystemAlert.create({
            center_id: centerId,
            center_name: centerName,
            severity,
            category,
            title,
            message,
            is_resolved: false,
            timestamp: new Date().toISOString(),
        });
    } catch (e) {
        /* monitoring must never break the user flow */
    }
}