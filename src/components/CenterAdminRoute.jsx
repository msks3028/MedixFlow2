import React from 'react';
import { ShieldAlert, Building2 } from 'lucide-react';
import { useUserRole } from '@/hooks/useUserRole';

export default function CenterAdminRoute({ children }) {
    const { superAdmin, isCenterAdmin, myCenter, user } = useUserRole();

    // Super Admin has access to all center management pages without needing a center_id
    if (superAdmin) return children;

    // Center Admin with a linked center
    if (isCenterAdmin && myCenter) return children;

    // Center Admin (by role) without an assigned center — ask the Super Admin to assign one
    if (user?.center_role === 'center_admin' || isCenterAdmin) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mb-4">
                    <Building2 className="w-8 h-8 text-amber-500" />
                </div>
                <h1 className="text-xl font-heading font-bold">No Medical Center Assigned</h1>
                <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                    Your account is a Center Administrator, but no medical center is linked to it.
                    Please ask the Platform Super Admin to assign a medical center to your account.
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
                <ShieldAlert className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="text-xl font-heading font-bold">Access Denied</h1>
            <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                This area is restricted to Center Administrators and the Platform Super Admin.
            </p>
        </div>
    );
}