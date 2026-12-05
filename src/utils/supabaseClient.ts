import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppMaintenanceSettings } from '../types/healthMatch';

let cachedClient: SupabaseClient | null = null;

function sanitizeSupabaseUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return cleaned;
  } catch {
    return null;
  }
}

export function getPublicSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const url = sanitizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
  const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const anonKey =
    typeof rawAnonKey === 'string'
      ? rawAnonKey.trim().replace(/^["']|["']$/g, '').trim()
      : '';

  if (!url || !anonKey) {
    return null;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    return cachedClient;
  } catch {
    return null;
  }
}

export function subscribeToAppSettingsRealtime(
  onUpdate: (settings: Partial<AppMaintenanceSettings>) => void
): () => void {
  const client = getPublicSupabaseClient();
  if (!client) return () => {};

  try {
    const channel = client
      .channel('health-match-app-settings-1')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          const row = (payload.new || {}) as {
            id?: number;
            is_maintenance?: unknown;
            maintenance_message?: unknown;
          };
          if (
            typeof row.is_maintenance === 'boolean' ||
            typeof row.maintenance_message === 'string'
          ) {
            onUpdate({
              id: 1,
              is_maintenance:
                typeof row.is_maintenance === 'boolean' ? row.is_maintenance : undefined,
              maintenance_message:
                typeof row.maintenance_message === 'string'
                  ? row.maintenance_message
                  : undefined,
              storageSource: 'supabase',
              supabaseConfigured: true,
            });
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => {};
  }
}
