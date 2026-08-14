import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Search, Sun, Moon, Languages, LogOut, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import NotificationBell from '@/components/NotificationBell';
import { useTheme } from '@/lib/ThemeContext';
import { useLang } from '@/lib/LangContext';
import { initials } from '@/lib/format';

export default function TopBar({ onMenuClick }) {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { lang, toggleLang, t } = useLang();
    const navigate = useNavigate();

    return (
        <header className="sticky top-0 z-30 h-[72px] glass border-b border-border/60">
            <div className="flex items-center justify-between gap-4 px-4 lg:px-6 h-full">
                <div className="flex items-center gap-3 flex-1">
                    <button onClick={onMenuClick} className="lg:hidden p-2 rounded-xl hover:bg-muted">
                        <Menu className="w-5 h-5" />
                    </button>
                    <div className="relative max-w-md w-full hidden sm:block">
                        <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="text"
                            placeholder={t('search')}
                            className="w-full pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:bg-card transition-all" />

                    </div>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        onClick={toggleLang}
                        className="p-2.5 rounded-xl hover:bg-muted transition-colors flex items-center gap-1.5"
                        title="Toggle language">

                        <Languages className="w-[18px] h-[18px]" />
                        <span className="text-xs font-semibold hidden sm:inline uppercase">{lang}</span>
                    </button>
                    <button
                        onClick={toggleTheme}
                        className="p-2.5 rounded-xl hover:bg-muted transition-colors"
                        title="Toggle theme">

                        <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
                            {theme === 'light' ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
                        </motion.span>
                    </button>
                    <NotificationBell />






                    <div className="w-px h-8 bg-border/60 mx-1 hidden sm:block" />

                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            {initials(user?.full_name || user?.email || 'Admin')}
                        </div>
                        <div className="hidden md:block leading-tight">
                            <p className="text-sm font-semibold">{user?.full_name || 'Administrator'}</p>
                            <p className="text-[11px] text-muted-foreground capitalize">{user?.role || 'admin'}</p>
                        </div>
                        <button
                            onClick={() => logout()}
                            className="p-2 rounded-xl hover:bg-destructive/10 hover:text-destructive transition-colors"
                            title="Logout">

                            <LogOut className="w-[18px] h-[18px]" />
                        </button>
                    </div>
                </div>
            </div>
        </header>);

}