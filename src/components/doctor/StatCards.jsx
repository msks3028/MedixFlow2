import React from 'react';
import { CalendarCheck, Clock, CalendarX, XCircle, DollarSign, Users } from 'lucide-react';
import StatCard from '@/components/StatCard';
import { SkeletonCard } from '@/components/Skeletons';
import { formatCurrency } from '@/lib/format';

export default function DoctorStatCards({ loading, stats, lang }) {
    if (loading) {
        return (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
        );
    }
    return (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard title="Today's Patients" value={stats.todayPatients} icon={CalendarCheck} delay={0.05} />
            <StatCard title="Upcoming" value={stats.upcoming} icon={Clock} gradient="gradient-accent" delay={0.1} />
            <StatCard title="Missed" value={stats.missed} icon={CalendarX} gradient="bg-gradient-to-br from-amber-400 to-orange-500" delay={0.15} />
            <StatCard title="Cancelled" value={stats.cancelled} icon={XCircle} gradient="bg-gradient-to-br from-rose-500 to-red-600" delay={0.2} />
            <StatCard title="Revenue Today" value={formatCurrency(stats.revenue, lang)} icon={DollarSign} gradient="bg-gradient-to-br from-emerald-500 to-teal-600" delay={0.25} />
            <StatCard title="Total Patients" value={stats.totalPatients} icon={Users} gradient="bg-gradient-to-br from-violet-500 to-purple-600" delay={0.3} />
        </div>
    );
}