import { apiClient } from '@/api/client';

export const NOTIFICATION_EVENT = 'medicore-notification';

/**
 * Creates a notification: persists it to the database (best-effort) and
 * fires a live popup toast immediately for the current user.
 *
 * Center isolation:
 *  - centerId/centerName scope the notification to a single medical center.
 *  - targetUserId empty  → center broadcast (visible to that center's admin only).
 *  - targetUserId set    → visible only to that specific user (e.g. the patient).
 *
 * @param {{type, title, message?, targetUserId?, centerId?, centerName?, patientName?, doctorName?, refDate?, refTime?, statusText?}} payload
 */
export async function pushNotification({
    type,
    title,
    message = '',
    targetUserId = '',
    centerId = '',
    centerName = '',
    patientName = '',
    doctorName = '',
    refDate = '',
    refTime = '',
    statusText = '',
}) {
    window.dispatchEvent(
        new CustomEvent(NOTIFICATION_EVENT, { detail: { type, title, message } })
    );
    try {
        await apiClient.entities.Notification.create({
            type,
            title,
            message,
            is_read: false,
            target_user_id: targetUserId,
            center_id: centerId,
            center_name: centerName,
            patient_name: patientName,
            doctor_name: doctorName,
            ref_date: refDate,
            ref_time: refTime,
            status_text: statusText,
        });
    } catch (e) {
        /* best-effort persistence */
    }
}