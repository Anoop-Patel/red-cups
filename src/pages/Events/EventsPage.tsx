import { Button, IconButton, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import { Award, CalendarDays, CalendarPlus, EllipsisVertical, Lock, LockOpen, MapPin, Pencil, Trash2, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EventDialog } from '@/components/EventDialog';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState, LoadingState } from '@/components/States';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { eventService } from '@/services/eventService';
import { eventRevenue } from '@/services/reportService';
import type { EventItem } from '@/types';
import { parseISODate, todayISO } from '@/utils/date';
import { formatCurrency, formatDate } from '@/utils/format';
import { percent } from '@/utils/money';

export default function EventsPage() {
  const { events, guests, loading, refresh } = useData();
  const { confirm, toast } = useFeedback();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<{ open: boolean; event: EventItem | null }>({ open: false, event: null });
  const [menu, setMenu] = useState<{ anchor: HTMLElement; event: EventItem } | null>(null);
  const revenue = useMemo(() => new Map(eventRevenue(events, guests).map((r) => [r.eventId, r])), [events, guests]);
  const today = todayISO();

  const toggleRegistration = async (e: EventItem) => {
    const next = e.registrationStatus === 'Open' ? 'Closed' : 'Open';
    try {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = e;
      await eventService.update(e.id, { ...rest, registrationStatus: next });
      await refresh();
      toast(`Registrations ${next.toLowerCase()} for ${e.name}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update event', 'error');
    }
  };

  const remove = async (e: EventItem) => {
    const ok = await confirm({
      title: `Delete ${e.name}?`,
      message: 'This permanently deletes the event. Events with registered guests cannot be deleted.',
      confirmLabel: 'Delete event',
      destructive: true,
    });
    if (!ok) return;
    try {
      await eventService.remove(e.id);
      await refresh();
      toast('Event deleted');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete event', 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Events"
        subtitle={`${events.length} events · ${events.filter((e) => e.registrationStatus === 'Open').length} open for registration`}
        actions={
          <Button variant="contained" startIcon={<CalendarPlus size={18} />} onClick={() => setDialog({ open: true, event: null })}>
            Create event
          </Button>
        }
      />

      {loading ? (
        <LoadingState rows={3} variant="page" />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events yet"
          message="Create your first event to start registering guests."
          action={<Button variant="contained" onClick={() => setDialog({ open: true, event: null })}>Create event</Button>}
        />
      ) : (
        <div className="rc-grid rc-grid--cards">
          {events.map((e) => {
            const r = revenue.get(e.id);
            const past = e.date < today;
            return (
              <article key={e.id} className={`rc-card rc-event-card ${past ? 'is-past' : ''}`}>
                <div className="rc-event-card__head">
                  <div className="rc-event-card__date">
                    <span>{parseISODate(e.date).toLocaleDateString('en-IN', { month: 'short' })}</span>
                    <strong>{e.date.slice(8, 10)}</strong>
                  </div>
                  <div className="rc-event-card__title">
                    <h2>{e.name}</h2>
                    <span className={`rc-pill ${e.registrationStatus === 'Open' ? 'rc-pill--success' : ''}`}>
                      {e.registrationStatus === 'Open' ? 'Open' : 'Closed'}
                      {past ? ' · Past' : ''}
                    </span>
                  </div>
                  <IconButton aria-label={`Actions for ${e.name}`} onClick={(ev) => setMenu({ anchor: ev.currentTarget, event: e })}>
                    <EllipsisVertical size={20} />
                  </IconButton>
                </div>
                <p className="rc-icon-line"><CalendarDays size={15} /> {formatDate(e.date)}</p>
                <p className="rc-icon-line"><MapPin size={15} /> {e.venue}</p>
                {e.chiefGuest && (
                  <p className="rc-icon-line"><Award size={15} /> Chief guest: <strong>{e.chiefGuest}</strong></p>
                )}
                {e.description && <p className="rc-muted rc-small rc-clamp-2">{e.description}</p>}
                <div className="rc-event-card__stats">
                  <div><span>Default price</span><strong>{formatCurrency(e.fee)}</strong></div>
                  <div><span>Guests</span><strong>{r?.guests ?? 0}</strong></div>
                  <div><span>Collected</span><strong className="rc-text-success">{formatCurrency(r?.collected ?? 0)}</strong></div>
                  <div><span>Pending</span><strong className={r?.pending ? 'rc-text-danger' : ''}>{formatCurrency(r?.pending ?? 0)}</strong></div>
                </div>
                <div className="rc-progress">
                  <LinearProgress variant="determinate" value={percent(r?.collected ?? 0, r?.expected ?? 0)} color="success" />
                  <span>{percent(r?.collected ?? 0, r?.expected ?? 0)}% collected</span>
                </div>
                <Button variant="outlined" startIcon={<Users size={16} />} onClick={() => navigate(`${ROUTES.guests}?event=${e.id}`)} fullWidth>
                  View guests
                </Button>
              </article>
            );
          })}
        </div>
      )}

      <Menu
        anchorEl={menu?.anchor}
        open={!!menu}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {menu && [
          <MenuItem key="edit" onClick={() => { setDialog({ open: true, event: menu.event }); setMenu(null); }}>
            <ListItemIcon><Pencil size={18} /></ListItemIcon>
            <ListItemText>Edit event</ListItemText>
          </MenuItem>,
          <MenuItem key="toggle" onClick={() => { void toggleRegistration(menu.event); setMenu(null); }}>
            <ListItemIcon>{menu.event.registrationStatus === 'Open' ? <Lock size={18} /> : <LockOpen size={18} />}</ListItemIcon>
            <ListItemText>{menu.event.registrationStatus === 'Open' ? 'Close registrations' : 'Open registrations'}</ListItemText>
          </MenuItem>,
          <MenuItem key="delete" onClick={() => { void remove(menu.event); setMenu(null); }} sx={{ color: 'error.main' }}>
            <ListItemIcon sx={{ color: 'inherit' }}><Trash2 size={18} /></ListItemIcon>
            <ListItemText>Delete event</ListItemText>
          </MenuItem>,
        ]}
      </Menu>

      <EventDialog
        open={dialog.open}
        event={dialog.event}
        onClose={() => setDialog({ open: false, event: null })}
        onSaved={(ev, mode) => {
          setDialog({ open: false, event: null });
          void refresh();
          toast(mode === 'create' ? `${ev.name} created` : 'Event updated');
        }}
      />
    </>
  );
}
