import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Stethoscope } from 'lucide-react';
import { apiClient } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import AvailableDoctorCard from '@/components/AvailableDoctorCard';
import { useEntitySync } from '@/hooks/useEntitySync';

export default function AvailableDoctors() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [doctors, setDoctors] = useState(null);
    const [search, setSearch] = useState('');
    const [specialty, setSpecialty] = useState('all');
    const [city, setCity] = useState('all');
    const [sortPrice, setSortPrice] = useState('none');

    const load = async () => {
        try { setDoctors(await apiClient.entities.Doctor.list('-created_date', 100)); }
        catch (e) { setDoctors([]); }
    };
    useEffect(() => { load(); }, []);
    useEntitySync('Doctor', load);

    const specialties = useMemo(() => Array.from(new Set((doctors || []).map((d) => d.specialization).filter(Boolean))), [doctors]);
    const cities = useMemo(() => Array.from(new Set((doctors || []).map((d) => d.city).filter(Boolean))), [doctors]);

    const filtered = useMemo(() => {
        let list = (doctors || []).filter((d) => (d.availability_status || 'available_today') === 'available_today' && (!user?.center_id || d.center_id === user.center_id));
        if (search) {
            const q = search.toLowerCase();
            list = list.filter((d) => d.full_name?.toLowerCase().includes(q) || d.specialization?.toLowerCase().includes(q) || d.clinic_name?.toLowerCase().includes(q));
        }
        if (specialty !== 'all') list = list.filter((d) => d.specialization === specialty);
        if (city !== 'all') list = list.filter((d) => d.city === city);
        if (sortPrice === 'asc') list = [...list].sort((a, b) => (a.consultation_fee || 0) - (b.consultation_fee || 0));
        if (sortPrice === 'desc') list = [...list].sort((a, b) => (b.consultation_fee || 0) - (a.consultation_fee || 0));
        return list;
    }, [doctors, search, specialty, city, sortPrice]);

    const goBook = (doctor) => navigate(`/book?doctor=${doctor.id}`);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl lg:text-3xl font-heading font-bold tracking-tight flex items-center gap-2">
                    <Stethoscope className="w-7 h-7 text-primary" /> الأطباء المتاحون
                </h1>
                <p className="text-muted-foreground text-sm mt-1">اختر طبيبًا واحجز موعدك — كل البيانات من قاعدة البيانات ومحدّثة لحظيًا.</p>
            </div>

            <div className="flex gap-3 flex-wrap">
                <button onClick={() => navigate('/book')} className="gradient-primary text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-primary/30">
                    احجز موعد جديد
                </button>
            </div>

            <div className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم أو التخصص…"
                        className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" />
                </div>
                <select value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">كل التخصصات</option>
                    {specialties.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="all">كل المواقع</option>
                    {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={sortPrice} onChange={(e) => setSortPrice(e.target.value)} className="px-3 py-2.5 rounded-xl bg-muted/50 border border-border/60 text-sm focus:outline-none">
                    <option value="none">الترتيب: بدون</option>
                    <option value="asc">السعر: من الأقل</option>
                    <option value="desc">السعر: من الأعلى</option>
                </select>
            </div>

            {doctors === null ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-56 rounded-2xl bg-muted animate-pulse" />)}</div>
            ) : filtered.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center">
                    <Stethoscope className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground">لا يوجد أطباء متاحون مطابقون للبحث.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((d, i) => (
                        <motion.div key={d.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                            <AvailableDoctorCard doctor={d} onBook={goBook} />
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}