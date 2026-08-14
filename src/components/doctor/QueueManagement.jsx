import React from 'react';
import { motion } from 'framer-motion';
import { Users, Play, Check, X, UserX, ChevronRight, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function QueueManagement({ queue, onAction }) {
    return (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl gradient-accent flex items-center justify-center">
                        <Users className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <h3 className="font-heading font-semibold">Live Queue</h3>
                        <p className="text-xs text-muted-foreground">{queue.length} waiting / in-progress</p>
                    </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-accent/10 text-accent text-xs font-semibold">{queue.length}</span>
            </div>

            {queue.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    Queue is empty — confirm appointments to add patients
                </div>
            ) : (
                <div className="space-y-2">
                    {queue.map((q) => (
                        <div key={q.id} className={cn('flex items-center gap-3 p-3 rounded-xl border transition-all',
                            q.status === 'in_progress' ? 'bg-primary/5 border-primary/30' : 'bg-muted/40 border-transparent')}>
                            <div className="w-10 h-10 rounded-xl gradient-soft flex items-center justify-center text-sm font-bold text-primary shrink-0">
                                #{q.queue_number}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold truncate">{q.patient_name}</p>
                                <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {q.status === 'in_progress' ? 'In consultation now' : `Est. wait ${q.estimated_wait_minutes || 15} min`}
                                </p>
                            </div>
                            <div className="flex items-center gap-1">
                                {q.status === 'waiting' && (
                                    <Button size="icon" variant="ghost" onClick={() => onAction('call', q)} title="Call next" className="h-8 w-8 text-primary">
                                        <Play className="w-4 h-4" />
                                    </Button>
                                )}
                                <Button size="icon" variant="ghost" onClick={() => onAction('complete', q)} title="Complete" className="h-8 w-8 text-accent">
                                    <Check className="w-4 h-4" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => onAction('noshow', q)} title="No-show" className="h-8 w-8 text-amber-500">
                                    <UserX className="w-4 h-4" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => onAction('cancel', q)} title="Cancel" className="h-8 w-8 text-destructive">
                                    <X className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </motion.div>
    );
}