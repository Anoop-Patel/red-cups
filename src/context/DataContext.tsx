/* App-wide data store. Loads collections through the service layer and
 * exposes `refresh()` for pages to call after a mutation. Pages never
 * read LocalStorage directly. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { eventService } from '@/services/eventService';
import { guestService } from '@/services/guestService';
import { paymentService } from '@/services/paymentService';
import { receiptService } from '@/services/receiptService';
import { DATA_CHANGED_EVENT } from '@/services/http';
import { settingsService, DEFAULT_SETTINGS } from '@/services/settingsService';
import type { AppSettings, EventItem, Guest, Payment, Receipt } from '@/types';

interface DataContextValue {
  guests: Guest[];
  events: EventItem[];
  payments: Payment[];
  receipts: Receipt[];
  settings: AppSettings;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setSettings: (s: AppSettings) => void;
  eventById: Map<string, EventItem>;
  guestById: Map<string, Guest>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // One load at a time; a call during a load queues exactly one more, so the
  // newest change is always picked up without piling up requests.
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [g, e, p, r, s] = await Promise.all([
        guestService.list(),
        eventService.list(),
        paymentService.list(),
        receiptService.list(),
        settingsService.get(),
      ]);
      setGuests(g);
      setEvents(e);
      setPayments(p);
      setReceipts(r);
      setSettings(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load data');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback((): Promise<void> => {
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const run = (async () => {
      do {
        again.current = false;
        await load();
      } while (again.current);
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = run;
    return run;
  }, [load]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Reload after every successful save (any page, any dialog) and when the
  // admin comes back to the tab, so other devices' changes show up too.
  useEffect(() => {
    const onChange = () => void refresh();
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    window.addEventListener(DATA_CHANGED_EVENT, onChange);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, onChange);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const guestById = useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);

  const value = useMemo(
    () => ({ guests, events, payments, receipts, settings, loading, error, refresh, setSettings, eventById, guestById }),
    [guests, events, payments, receipts, settings, loading, error, refresh, eventById, guestById],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
};
