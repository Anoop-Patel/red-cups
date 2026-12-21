/* Events service. API equivalents noted on each method. */
import { STORAGE_KEYS } from '@/config/constants';
import { ValidationError, type EventInput, type EventItem, type FieldErrors } from '@/types';
import { nowISO } from '@/utils/date';
import { uid } from '@/utils/id';
import { round2 } from '@/utils/money';
import { isBlank, isValidAmount } from '@/utils/validation';
import { readGuests } from './ledger';
import { http, nullOn404, USE_API } from './http';
import { delay, mockDb } from './storage';

const readEvents = () => mockDb.read<EventItem[]>(STORAGE_KEYS.events, []);
const writeEvents = (e: EventItem[]) => mockDb.write(STORAGE_KEYS.events, e);

export const validateEvent = (input: EventInput): FieldErrors<EventInput> => {
  const errors: FieldErrors<EventInput> = {};
  if (isBlank(input.name)) errors.name = 'Event name is required';
  else if (input.name.trim().length > 80) errors.name = 'Keep the name under 80 characters';
  if (isBlank(input.date)) errors.date = 'Event date is required';
  if (isBlank(input.venue)) errors.venue = 'Venue is required';
  if (!isValidAmount(input.fee)) errors.fee = 'Enter a valid price greater than 0';
  if ((input.chiefGuest ?? '').trim().length > 100) errors.chiefGuest = 'Keep it under 100 characters';
  return errors;
};

const normalise = (input: EventInput): EventInput => ({
  ...input,
  name: input.name.trim(),
  venue: input.venue.trim(),
  description: input.description.trim(),
  chiefGuest: (input.chiefGuest ?? '').trim().replace(/\s+/g, ' '),
  fee: round2(input.fee),
});

const localEventService = {
  /** GET /events */
  async list(): Promise<EventItem[]> {
    return delay([...readEvents()].sort((a, b) => a.date.localeCompare(b.date)));
  },

  /** GET /events/:id */
  async getById(id: string): Promise<EventItem | null> {
    return delay(readEvents().find((e) => e.id === id) ?? null);
  },

  /** POST /events */
  async create(input: EventInput): Promise<EventItem> {
    const errors = validateEvent(input);
    if (Object.keys(errors).length) throw new ValidationError('Please fix the highlighted fields', errors);
    const now = nowISO();
    const event: EventItem = { ...normalise(input), id: uid('evt_'), createdAt: now, updatedAt: now };
    writeEvents([...readEvents(), event]);
    return delay(event);
  },

  /** PUT /events/:id – existing guests keep the fee they registered with. */
  async update(id: string, input: EventInput): Promise<EventItem> {
    const errors = validateEvent(input);
    if (Object.keys(errors).length) throw new ValidationError('Please fix the highlighted fields', errors);
    const events = readEvents();
    const idx = events.findIndex((e) => e.id === id);
    if (idx < 0) throw new Error('Event not found');
    events[idx] = { ...events[idx], ...normalise(input), updatedAt: nowISO() };
    writeEvents(events);
    return delay(events[idx]);
  },

  /** DELETE /events/:id – blocked while guests are registered to it. */
  async remove(id: string): Promise<void> {
    const guestCount = readGuests().filter((g) => g.eventId === id).length;
    if (guestCount > 0) {
      throw new Error(
        `This event has ${guestCount} registered guest${guestCount > 1 ? 's' : ''}. Move or delete them before deleting the event, or close registrations instead.`,
      );
    }
    writeEvents(readEvents().filter((e) => e.id !== id));
    return delay(undefined);
  },
};

/** Synchronous lookup used by other mock services (not part of the public API). */
export const findEventSync = (id: string) => readEvents().find((e) => e.id === id) ?? null;

const remoteEventService: typeof localEventService = {
  list: () => http.get<EventItem[]>('/events'),
  getById: (id) => nullOn404(http.get<EventItem>(`/events/${id}`)),
  create: (input) => http.post<EventItem>('/events', input),
  update: (id, input) => http.put<EventItem>(`/events/${id}`, input),
  remove: (id) => http.delete<void>(`/events/${id}`),
};

export const eventService = USE_API ? remoteEventService : localEventService;
