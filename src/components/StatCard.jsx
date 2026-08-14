import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function StatCard({ title, value, icon: Icon, gradient = 'gradient-primary', trend, delay = 0, subtitle }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay }}
            className="glass-card rounded-2xl p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all group"
        >
            <div className="flex items-start justify-between mb-3">
                <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center shadow-md', gradient)}>
                    <Icon className="w-5 h-5 text-white" />
                </div>
                {trend && (
                    <span className={cn(
                        'text-xs font-semibold px-2 py-1 rounded-lg',
                        trend >= 0 ? 'bg-accent/10 text-accent' : 'bg-destructive/10 text-destructive'
                    )}>
                        {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
                    </span>
                )}
            </div>
            <p className="text-2xl font-heading font-bold tracking-tight">{value}</p>
            <p className="text-sm text-muted-foreground mt-0.5">{title}</p>
            {subtitle && <p className="text-[11px] text-muted-foreground mt-1">{subtitle}</p>}
        </motion.div>
    );
}
