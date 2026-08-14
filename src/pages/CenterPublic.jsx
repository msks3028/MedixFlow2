import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Building2, MapPin, Phone, Mail, Stethoscope, Star, CalendarCheck, ArrowLeft, Search, Pill } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useEntitySync } from '@/hooks/useEntitySync';
import { Image } from '@/components/ui/image';
import { formatCurrency, initials } from '@/lib/format';

export default function CenterPublic() {
    const { slug } = useParams();
    const [center, setCenter] = useState(undefined);
    const [doctors, setDoctors] = useState([]);
    const [meds, setMeds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [authed, setAuthed] = useState(null);

    useEffect(() => {
        let active = true;
        apiClient.auth.isAuthenticated().then((ok) => {
            if (!active) return;
            if (!ok) {
                // Guests must see Login / Register first — never the center page directly.
                try { localStorage.setItem('pendingCenterSlug', slug); } catch { }
                window.location.href = '/login';
                return;
            }
            setAuthed(true);
        }).catch(() => { if (active) setAuthed(true); });
        return () => { active = false; };
    }, [slug]);

    const load = async () => {
        setLoading(true);
        try {
            const centers = await apiClient.entities.MedicalCenter.list('-created_date', 300);
            const c = (centers || []).find((x) => x.slug === slug);
            setCenter(c || null);
            if (c) {
                // Load ONLY this center's data — server-filtered by center_id.
                const [d, m] = await Promise.all([
                    apiClient.entities.Doctor.filter({ center_id: c.id }, '-created_date', 300),
                    apiClient.entities.Medicine.filter({ center_id: c.id }, '-created_date', 200),
                ]);
                setDoctors(d || []);
                setMeds((m || []).filter((x) => (x.status || 'available') === 'available' && (!x.expiration_date || new Date(x.expiration_date) >= new Date())));
            } else {
                setDoctors([]); setMeds([]);
            }
        } catch (e) {
            setCenter(null); setDoctors([]); setMeds([]);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => { if (authed) load(); }, [slug, authed]);
    useEntitySync(['MedicalCenter', 'Doctor', 'Medicine'], () => { if (authed) load(); });

    const specialties = useMemo(
        () => Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean))),
        [doctors]
    );

    const filteredDoctors = useMemo(() => {
        let list = doctors;
        if (search) {
            const q = search.toLowerCase();
            list = list.filter((d) => d.full_name?.toLowerCase().includes(q) || d.specialization?.toLowerCase().includes(q));
        }
        return list;
    }, [doctors, search]);

    if (authed === null || loading || center === undefined) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
        );
    }

    if (!center) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
                <Building2 className="w-12 h-12 text-muted-foreground/30 mb-3" />
                <h1 className="text-xl font-heading font-bold">Medical center not found</h1>
                <p className="text-muted-foreground text-sm mt-1">The center link may be incorrect or the center may have been removed.</p>
                <Link to="/" className="mt-4 text-sm font-semibold text-primary hover:underline">Back to Home</Link>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
            <header className="gradient-primary text-white">
                <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12">
                    <div className="flex items-center justify-between gap-3 mb-6">
                        <Link to="/" className="inline-flex items-center gap-1.5 text-white/80 hover:text-white text-sm">
                            <ArrowLeft className="w-4 h-4 rtl:hidden" /> MediCore
                        </Link>
                        <div className="flex items-center gap-2">
                            <Link to="/my-appointments" className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold">حجوزاتي</Link>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        {center.logo_url ? (
                            <Image src={center.logo_url} className="w-16 h-16 rounded-2xl object-cover bg-white/20" />
                        ) : (
                            <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center">
                                <Building2 className="w-8 h-8" />
                            </div>
                        )}
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-heading font-bold">{center.name}</h1>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/90 mt-1">
                                {center.address && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {center.address}</span>}
                                {center.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {center.phone}</span>}
                                {center.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {center.email}</span>}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
                {specialties.length > 0 && (
                    <section>
                        <h2 className="font-heading font-bold text-lg mb-3 flex items-center gap-2"><Stethoscope className="w-5 h-5 text-primary" /> Our Specialties</h2>
                        <div className="flex flex-wrap gap-2">
                            {specialties.map((s) => (
                                <span key={s} className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-sm font-semibold">{s}</span>
                            ))}
                        </div>
                    </section>
                )}

                <section>
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h2 className="font-heading font-bold text-lg flex items-center gap-2"><Stethoscope className="w-5 h-5 text-primary" /> Doctors</h2>
                        <div className="relative">
                            <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search doctors…"
                                className="pl-10 rtl:pl-4 rtl:pr-10 pr-4 py-2 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 w-48" />
                        </div>
                    </div>
                    {filteredDoctors.length === 0 ? (
                        <div className="glass-card rounded-2xl p-10 text-center">
                            <Stethoscope className="w-10 h-10 mx-auto mb-2 text-muted-foreground/30" />
                            <p className="text-muted-foreground text-sm">No doctors added to this center yet.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredDoctors.map((d, i) => (
                                <motion.div key={d.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                                    className="glass-card rounded-2xl p-5 hover:shadow-lg transition-all">
                                    <div className="flex items-start gap-3 mb-3">
                                        <div className="w-14 h-14 rounded-2xl gradient-soft flex items-center justify-center text-sm font-bold text-primary shrink-0">{initials(d.full_name)}</div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-heading font-semibold truncate">{d.full_name}</h3>
                                            <p className="text-xs text-muted-foreground">{d.specialization}</p>
                                            <div className="flex items-center gap-1 mt-1">
                                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                                <span className="text-xs font-semibold">{d.rating || 5}.0</span>
                                            </div>
                                        </div>
                                    </div>
                                    {d.working_hours_start && d.working_hours_end && (
                                        <p className="text-[11px] text-muted-foreground mb-2">Hours: {d.working_hours_start} – {d.working_hours_end}</p>
                                    )}
                                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-border/60">
                                        <span className="text-sm font-bold">{formatCurrency(d.consultation_fee || 0)}</span>
                                        <Link to={`/book?doctor=${d.id}`}
                                            className="gradient-primary text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-primary/30">
                                            <CalendarCheck className="w-3.5 h-3.5" /> Book Now
                                        </Link>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </section>

                <section>
                    <h2 className="font-heading font-bold text-lg mb-4 flex items-center gap-2"><Pill className="w-5 h-5 text-primary" /> Pharmacy</h2>
                    {meds.length === 0 ? (
                        <div className="glass-card rounded-2xl p-8 text-center">
                            <Pill className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
                            <p className="text-muted-foreground text-sm">No medicines available at this center yet.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                            {meds.slice(0, 16).map((m) => (
                                <div key={m.id} className="glass-card rounded-2xl p-3">
                                    <p className="text-sm font-semibold truncate">{m.name}</p>
                                    {m.scientific_name && <p className="text-[11px] text-muted-foreground truncate">{m.scientific_name}</p>}
                                    <p className="text-sm font-bold text-primary mt-1">{formatCurrency(m.selling_price || 0)}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}