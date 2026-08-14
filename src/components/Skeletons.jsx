import React from 'react';
import { cn } from '@/lib/utils';

export function SkeletonCard() {
    return <div className="glass-card rounded-2xl p-5 animate-pulse">
        <div className="flex justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-muted" />
            <div className="w-12 h-6 rounded-lg bg-muted" />
        </div>
        <div className="h-7 w-24 rounded bg-muted mb-2" />
        <div className="h-3 w-32 rounded bg-muted" />
    </div>;
}

export function SkeletonRow({ cols = 5 }) {
    return (
        <div className="flex items-center gap-4 py-3 animate-pulse">
            {Array.from({ length: cols }).map((_, i) => (
                <div key={i} className={cn('h-4 rounded bg-muted', i === 0 ? 'flex-1' : 'w-20')} />
            ))}
        </div>
    );
}