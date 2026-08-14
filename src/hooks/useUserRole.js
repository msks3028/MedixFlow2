import { useEffect, useState } from 'react';
import { apiClient } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { isSuperAdmin } from '@/lib/super-admin';

/**
 * Resolves the current user's app role:
 *  - superAdmin: the platform owner (mostafakareem978@gmail.com)
 *  - isCenterAdmin: a user whose email matches a MedicalCenter.admin_email
 *  - isDoctor: a user whose email/full_name matches a Doctor record
 *  - isPatient: everyone else
 */
export function useUserRole() {
    const { user } = useAuth();
    const [doctors, setDoctors] = useState([]);
    const [centers, setCenters] = useState([]);

    useEffect(() => {
        apiClient.entities.Doctor.list('-created_date', 300).then(setDoctors).catch(() => { });
        apiClient.entities.MedicalCenter.list('-created_date', 300).then(setCenters).catch(() => { });
    }, []);

    const superAdmin = isSuperAdmin(user);

    // A user is a center admin of their ASSIGNED center only. The assignment comes
    // from user.center_id / user.center_role (set during login from a center link).
    // Email-match is a fallback for normal logins where center_role isn't explicitly
    // set — but a user explicitly marked center_role='patient' (e.g. a center admin
    // opening ANOTHER center's link, or the Platform Owner entering a center link)
    // is NEVER treated as a center admin of that center.
    const assignedCenter = (centers || []).find((c) => c.id && c.id === user?.center_id);
    const emailMatchCenter = (centers || []).find(
        (c) => c.admin_email && user?.email && c.admin_email.toLowerCase() === user.email.toLowerCase()
    );
    const explicitlyPatient = user?.center_role === 'patient';
    const myCenter = explicitlyPatient ? assignedCenter : (assignedCenter || emailMatchCenter);
    const isCenterAdmin = !superAdmin && !explicitlyPatient && !!myCenter;

    const myDoctor = (doctors || []).find(
        (d) =>
            (d.email && user?.email && d.email.toLowerCase() === user.email.toLowerCase()) ||
            (d.full_name && user?.full_name && d.full_name.trim() === (user?.full_name || '').trim())
    );

    return {
        superAdmin,
        isCenterAdmin,
        myCenter,
        myCenterId: isCenterAdmin ? (myCenter?.id || '') : '',
        isDoctor: !superAdmin && !isCenterAdmin && !!myDoctor,
        isPatient: !superAdmin && !isCenterAdmin && !myDoctor,
        myDoctor,
        user,
    };
}