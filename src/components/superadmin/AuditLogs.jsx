import React, { useEffect, useState } from 'react';
import { ScrollText, User, Clock, Globe } from 'lucide-react';
import { apiClient } from '@/api/client';

export default function AuditLogs() {
    const [logs, setLogs] = useState(null);

    useEffect(() => {
        (async () => {
            try { setLogs(await apiClient.entities.AuditLog.list('-timestamp', 100)); }
            catch (e) { setLogs([]); }
        })();
    }, []);

    return (
        <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
                <ScrollText className="w-5 h-5 text-primary" />
                <h3 className="font-heading font-semibold">Audit Logs</h3>
            </div>
            {!logs ? (
                <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 rounded-xl bg-muted animate-pulse" />)}</div>
            ) : logs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No actions recorded yet.</p>
            ) : (
                <div className="space-y-2">
                    {logs.map((log) => (
                        <div key={log.id} className="flex items-start gap-3 p-3 rounded-xl bg-muted/40">
                            <div className="w-8 h-8 rounded-lg gradient-soft flex items-center justify-center shrink-0"><User className="w-4 h-4 text-primary" /></div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold">{log.action}</p>
                                {log.details && <p className="text-xs text-muted-foreground truncate">{log.details}</p>}
                                <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                                    <span className="flex items-center gap-1"><User className="w-3 h-3" />{log.actor_email}</span>
                                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}</span>
                                    <span className="flex items-center gap-1"><Globe className="w-3 h-3" />{log.ip_address || 'unknown'}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}