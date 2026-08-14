import React from 'react';
import { NavLink } from 'react-router-dom';
import { X, Activity, HeartPulse, LayoutDashboard, Users, CalendarDays, Stethoscope, Pill, Receipt, BarChart3, Settings, CalendarClock } from 'lucide-react';
import { useLang } from '@/lib/LangContext';
import { useUserRole } from '@/hooks/useUserRole';
import { cn } from '@/lib/utils';

const navItems = [
    { key: 'dashboard', to: '/', icon: 'LayoutDashboard', roles: ['admin', 'doctor', 'patient'] },
    { key: 'centerDashboard', to: '/center-admin', icon: 'LayoutDashboard', roles: ['center_admin'] },
    { key: 'myAppointments', to: '/my-appointments', icon: 'CalendarDays', roles: ['patient'] },
    { key: 'appointments', to: '/appointments', icon: 'CalendarDays', roles: ['admin', 'doctor', 'center_admin'] },
    { key: 'doctorDashboard', to: '/doctor-dashboard', icon: 'CalendarClock', roles: ['admin', 'doctor'] },
    { key: 'patients', to: '/patients', icon: 'Users', roles: ['admin', 'center_admin'] },
    { key: 'doctors', to: '/doctors', icon: 'Stethoscope', roles: ['admin', 'center_admin'] },
    { key: 'pharmacy', to: '/pharmacy', icon: 'Pill', roles: ['admin', 'center_admin'] },
    { key: 'billing', to: '/billing', icon: 'Receipt', roles: ['admin', 'center_admin'] },
    { key: 'reports', to: '/reports', icon: 'BarChart3', roles: ['admin', 'center_admin'] },
    { key: 'settings', to: '/settings', icon: 'Settings', roles: ['admin', 'doctor', 'patient', 'center_admin'] },
];

const iconMap = { LayoutDashboard, Users, CalendarDays, Stethoscope, Pill, Receipt, BarChart3, Settings, CalendarClock };

export default function Sidebar({ onClose }) {
    const { t } = useLang();
    const { superAdmin, isCenterAdmin, isDoctor, isPatient } = useUserRole();
    const role = superAdmin ? 'admin' : isCenterAdmin ? 'center_admin' : isDoctor ? 'doctor' : 'patient';
    const items = navItems.filter((item) => item.roles.includes(role));

    return (
        <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-6 h-[72px] border-b border-border/60">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/30">
                        <HeartPulse className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="font-heading font-bold text-lg leading-none">MediCore</h1>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{t('clinicManagement')}</p>
                    </div>
                </div>
                <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg hover:bg-muted">
                    <X className="w-5 h-5" />
                </button>
            </div>

            <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4">
                <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('menu')}
                </div>
                <div className="space-y-1">
                    {items.map((item) => {
                        const Icon = iconMap[item.icon];
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.to === '/'}
                                onClick={() => window.innerWidth < 1024 && onClose?.()}
                                className={({ isActive }) =>
                                    cn(
                                        'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                                        isActive
                                            ? 'gradient-primary text-white shadow-md shadow-primary/30'
                                            : 'text-muted-foreground hover:bg-accent/10 hover:text-foreground'
                                    )
                                }
                            >
                                <Icon className="w-[18px] h-[18px] shrink-0" />
                                <span>{t(item.key)}</span>
                            </NavLink>
                        );
                    })}
                </div>
            </nav>

            <div className="p-4 border-t border-border/60">
                <div className="glass rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg gradient-accent flex items-center justify-center">
                            <Activity className="w-4 h-4 text-white" />
                        </div>
                        <div>
                            <p className="text-xs font-semibold">{t('systemStatus')}</p>
                            <p className="text-[11px] text-muted-foreground">{t('allSystemsOperational')}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                        <span className="text-[11px] text-muted-foreground">{t('online')}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}