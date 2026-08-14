import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Building2, GitBranch } from 'lucide-react';
import { apiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';

export default function ClinicManager({ logAction }) {
    const { toast } = useToast();
    const [clinics, setClinics] = useState(null);
    const [branches, setBranches] = useState([]);
    const [clinicForm, setClinicForm] = useState({ name: '', city: '', area: '', address: '', phone: '' });
    const [branchForm, setBranchForm] = useState({ clinic_id: '', name: '', city: '', area: '', address: '', phone: '' });
    const [addingClinic, setAddingClinic] = useState(false);
    const [addingBranch, setAddingBranch] = useState(false);

    const load = async () => {
        try {
            const [cs, bs] = await Promise.all([
                apiClient.entities.Clinic.list('-created_date', 100),
                apiClient.entities.Branch.list('-created_date', 100),
            ]);
            setClinics(cs); setBranches(bs);
            if (cs.length && !branchForm.clinic_id) setBranchForm((f) => ({ ...f, clinic_id: cs[0].id, clinic_name: cs[0].name }));
        } catch (e) { setClinics([]); }
    };
    useEffect(() => { load(); }, []);

    const addClinic = async () => {
        if (!clinicForm.name) { toast({ title: 'Name required', variant: 'destructive' }); return; }
        const created = await apiClient.entities.Clinic.create({ ...clinicForm, is_active: true });
        setClinics((p) => [created, ...(p || [])]);
        await logAction('Add Clinic', created.name);
        setAddingClinic(false); setClinicForm({ name: '', city: '', area: '', address: '', phone: '' });
        toast({ title: 'Clinic added' });
    };
    const addBranch = async () => {
        if (!branchForm.name || !branchForm.clinic_id) { toast({ title: 'Name & clinic required', variant: 'destructive' }); return; }
        const clinic = (clinics || []).find((c) => c.id === branchForm.clinic_id);
        const created = await apiClient.entities.Branch.create({ ...branchForm, clinic_name: clinic?.name || '', is_active: true });
        setBranches((p) => [created, ...(p || [])]);
        await logAction('Add Branch', `${created.name} (${clinic?.name})`);
        setAddingBranch(false); setBranchForm({ clinic_id: branchForm.clinic_id, clinic_name: clinic?.name, name: '', city: '', area: '', address: '', phone: '' });
        toast({ title: 'Branch added' });
    };
    const delClinic = async (c) => {
        await apiClient.entities.Clinic.delete(c.id);
        setClinics((p) => (p || []).filter((x) => x.id !== c.id));
        await logAction('Delete Clinic', c.name);
        toast({ title: 'Clinic deleted' });
    };
    const delBranch = async (b) => {
        await apiClient.entities.Branch.delete(b.id);
        setBranches((p) => (p || []).filter((x) => x.id !== b.id));
        await logAction('Delete Branch', b.name);
        toast({ title: 'Branch deleted' });
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2"><Building2 className="w-5 h-5 text-primary" /><h3 className="font-heading font-semibold">Clinics</h3></div>
                    <Button size="sm" onClick={() => setAddingClinic(true)}><Plus className="w-4 h-4" /> Add</Button>
                </div>
                <div className="space-y-2">
                    {!clinics ? <div className="h-16 rounded-xl bg-muted animate-pulse" /> : clinics.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No clinics.</p>
                    ) : clinics.map((c) => (
                        <div key={c.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40">
                            <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{c.name}</p>
                                <p className="text-[11px] text-muted-foreground truncate">{c.city}{c.area ? ` · ${c.area}` : ''}{c.phone ? ` · ${c.phone}` : ''}</p>
                            </div>
                            <Button size="icon" variant="ghost" className="text-destructive" onClick={() => delClinic(c)}><Trash2 className="w-4 h-4" /></Button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2"><GitBranch className="w-5 h-5 text-accent" /><h3 className="font-heading font-semibold">Branches</h3></div>
                    <Button size="sm" onClick={() => setAddingBranch(true)}><Plus className="w-4 h-4" /> Add</Button>
                </div>
                <div className="space-y-2">
                    {branches.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No branches.</p>
                    ) : branches.map((b) => (
                        <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40">
                            <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{b.name}</p>
                                <p className="text-[11px] text-muted-foreground truncate">{b.clinic_name}{b.city ? ` · ${b.city}` : ''}{b.phone ? ` · ${b.phone}` : ''}</p>
                            </div>
                            <Button size="icon" variant="ghost" className="text-destructive" onClick={() => delBranch(b)}><Trash2 className="w-4 h-4" /></Button>
                        </div>
                    ))}
                </div>
            </div>

            <Dialog open={addingClinic} onOpenChange={setAddingClinic}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Add Clinic</DialogTitle></DialogHeader>
                    <div className="space-y-3 py-2">
                        <div><Label className="mb-1 block text-sm">Name</Label><Input value={clinicForm.name} onChange={(e) => setClinicForm({ ...clinicForm, name: e.target.value })} /></div>
                        <div className="grid grid-cols-2 gap-3">
                            <div><Label className="mb-1 block text-sm">City</Label><Input value={clinicForm.city} onChange={(e) => setClinicForm({ ...clinicForm, city: e.target.value })} /></div>
                            <div><Label className="mb-1 block text-sm">Area</Label><Input value={clinicForm.area} onChange={(e) => setClinicForm({ ...clinicForm, area: e.target.value })} /></div>
                        </div>
                        <div><Label className="mb-1 block text-sm">Address</Label><Input value={clinicForm.address} onChange={(e) => setClinicForm({ ...clinicForm, address: e.target.value })} /></div>
                        <div><Label className="mb-1 block text-sm">Phone</Label><Input value={clinicForm.phone} onChange={(e) => setClinicForm({ ...clinicForm, phone: e.target.value })} /></div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setAddingClinic(false)}>Cancel</Button><Button onClick={addClinic}>Add</Button></DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={addingBranch} onOpenChange={setAddingBranch}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Add Branch</DialogTitle></DialogHeader>
                    <div className="space-y-3 py-2">
                        <div>
                            <Label className="mb-1 block text-sm">Clinic</Label>
                            <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={branchForm.clinic_id} onChange={(e) => setBranchForm({ ...branchForm, clinic_id: e.target.value })}>
                                {(clinics || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div><Label className="mb-1 block text-sm">Branch Name</Label><Input value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} /></div>
                        <div className="grid grid-cols-2 gap-3">
                            <div><Label className="mb-1 block text-sm">City</Label><Input value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} /></div>
                            <div><Label className="mb-1 block text-sm">Area</Label><Input value={branchForm.area} onChange={(e) => setBranchForm({ ...branchForm, area: e.target.value })} /></div>
                        </div>
                        <div><Label className="mb-1 block text-sm">Address</Label><Input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} /></div>
                        <div><Label className="mb-1 block text-sm">Phone</Label><Input value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} /></div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setAddingBranch(false)}>Cancel</Button><Button onClick={addBranch}>Add</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}