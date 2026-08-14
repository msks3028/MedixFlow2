import React from 'react';
import { cn } from '@/lib/utils';

const statusStyles = {
    pending: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
    confirmed: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400',
    completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
    rescheduled: 'bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400',
    paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    refunded: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
    active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
    archived: 'bg-gray-100 text-gray-600 dark:bg-gray-500/15 dark:text-gray-400',
};

export default function StatusBadge({ status }) {
    return (
        <span className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold capitalize',
            statusStyles[status] || 'bg-muted text-muted-foreground'
        )}>
            <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
            {status}
        </span>
    );
}