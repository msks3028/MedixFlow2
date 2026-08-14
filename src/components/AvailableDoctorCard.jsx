import React from 'react';
import { Star, Clock, MapPin, Building2, CalendarDays, Stethoscope } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { useLang } from '@/lib/LangContext';

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function formatDays(d) {
    if (!d) return '—';
    const parts = d.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length && /^\d+$/.test(parts[0])) return parts.map((p) => DAY_NAMES[Number(p)] || p).join('، ');
    return parts.join('، ') || '—';
}

export default function AvailableDoctorCard({ doctor, onBook }) {
    const { lang } = useLang();
    const available = (doctor.availability_status || 'available_today') === 'available_today';
    const hours = (doctor.working_hours_start && doctor.working_hours_end)
        ? `${doctor.working_hours_start} - ${doctor.working_hours_end}`
        : '—';

    return (
        <div className="glass-card rounded-2xl p-5 flex flex-col">
            <div className="flex items-start gap-3 mb-3">
                <div className="relative shrink-0">
                    {doctor.photo_url ? (
                        <img src={doctor.photo_url} alt={doctor.full_name} className="w-14 h-14 rounded-2xl object-cover" />
                    ) : (
                        <div className="w-14 h-14 rounded-2xl gradient-soft flex items-center justify-center text-sm font-bold text-primary">
                            {doctor.full_name?.[0] || '؟'}
                        </div>
                    )}
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-card ${available ? 'bg-accent' : 'bg-muted-foreground/30'}`} />
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="font-heading font-semibold truncate">{doctor.full_name}</h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><Stethoscope className="w-3.5 h-3.5" /> {doctor.specialization}</p>
                    <div className="flex items-center gap-1 mt-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-xs font-semibold">{doctor.rating || 5}.0</span>
                    </div>
                </div>
            </div>

            <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
                {doctor.clinic_name && <p className="flex items-center gap-2"><Building2 className="w-3.5 h-3.5" /> {doctor.clinic_name}</p>}
                {doctor.city && <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" /> {doctor.city}</p>}
                <p className="flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> {hours}</p>
                <p className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5" /> {formatDays(doctor.available_days)}</p>
            </div>

            <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/60">
                <span className="text-base font-bold text-primary">{formatCurrency(doctor.consultation_fee || 0, lang)}</span>
                <button
                    disabled={!available}
                    onClick={() => onBook(doctor)}
                    className={`text-xs font-semibold px-4 py-2 rounded-xl ${available ? 'gradient-primary text-white shadow-lg shadow-primary/30' : 'bg-muted text-muted-foreground cursor-not-allowed'}`}
                >
                    {available ? 'احجز موعد' : 'غير متاح'}
                </button>
            </div>
        </div>
    );
}