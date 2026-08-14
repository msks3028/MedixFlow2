import { useEffect } from 'react';
import { apiClient } from '@/api/client';

/**
 * Subscribes to realtime entity changes and invokes `onChange` for every
 * create/update/delete event. Enables live multi-user sync without refresh.
 * @param {string|string[]} entities - entity name(s) to watch
 * @param {(entityName:string)=>void} onChange
 */
export function useEntitySync(entities, onChange) {
    useEffect(() => {
        const list = Array.isArray(entities) ? entities : [entities];
        const unsubs = list
            .map((name) => {
                try {
                    const entity = apiClient.entities[name];
                    if (entity && typeof entity.subscribe === 'function') {
                        return entity.subscribe(() => onChange(name));
                    }
                } catch (e) { /* best-effort */ }
                return null;
            })
            .filter(Boolean);
        return () => unsubs.forEach((u) => u && u());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}