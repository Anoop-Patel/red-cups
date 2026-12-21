import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { REGISTRATION_STATUSES } from '@/config/constants';
import { useResponsive } from '@/hooks/useResponsive';
import { eventService, validateEvent } from '@/services/eventService';
import { ValidationError, type EventInput, type EventItem, type FieldErrors, type RegistrationStatus } from '@/types';
import { addDays, todayISO } from '@/utils/date';
import { parseAmount } from '@/utils/validation';
import { AmountField } from './AmountField';

interface EventDialogProps {
  open: boolean;
  event?: EventItem | null;
  onClose: () => void;
  onSaved: (event: EventItem, mode: 'create' | 'edit') => void;
}

interface FormState {
  name: string;
  date: string;
  venue: string;
  fee: string;
  description: string;
  chiefGuest: string;
  registrationStatus: RegistrationStatus;
}

const blank = (): FormState => ({
  name: '',
  date: addDays(todayISO(), 30),
  venue: '',
  fee: '',
  description: '',
  chiefGuest: '',
  registrationStatus: 'Open',
});

export function EventDialog({ open, event, onClose, onSaved }: EventDialogProps) {
  const { isMobile } = useResponsive();
  const [form, setForm] = useState<FormState>(blank());
  const [errors, setErrors] = useState<FieldErrors<EventInput>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFormError(null);
    setForm(
      event
        ? {
            name: event.name,
            date: event.date,
            venue: event.venue,
            fee: String(event.fee),
            description: event.description,
            chiefGuest: event.chiefGuest ?? '',
            registrationStatus: event.registrationStatus,
          }
        : blank(),
    );
  }, [open, event]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async () => {
    const input: EventInput = { ...form, fee: parseAmount(form.fee) };
    const found = validateEvent(input);
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const saved = event ? await eventService.update(event.id, input) : await eventService.create(input);
      onSaved(saved, event ? 'edit' : 'create');
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields as FieldErrors<EventInput>);
      setFormError(err instanceof Error ? err.message : 'Could not save the event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullScreen={isMobile} fullWidth maxWidth="sm">
      <DialogTitle className="rc-dialog-title">
        {event ? 'Edit event' : 'Create event'}
        <IconButton aria-label="Close" onClick={onClose} disabled={submitting}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <form
          id="event-form"
          className="rc-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <TextField
            label="Event name"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            error={!!errors.name}
            helperText={errors.name}
            required
            autoFocus={!isMobile}
            slotProps={{ htmlInput: { autoCapitalize: 'words', enterKeyHint: 'next' } }}
          />
          <div className="rc-form-row">
            <TextField
              label="Event date"
              type="date"
              value={form.date}
              onChange={(e) => set('date', e.target.value)}
              error={!!errors.date}
              helperText={errors.date}
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <AmountField
              label="Default price per guest"
              value={form.fee}
              onChange={(v) => set('fee', v)}
              error={!!errors.fee}
              helperText={errors.fee ?? 'Pre-filled for new guests; each guest can have a different price'}
              required
            />
          </div>
          <TextField
            label="Venue"
            value={form.venue}
            onChange={(e) => set('venue', e.target.value)}
            error={!!errors.venue}
            helperText={errors.venue}
            required
          />
          <TextField
            label="Chief guest (optional)"
            value={form.chiefGuest}
            onChange={(e) => set('chiefGuest', e.target.value)}
            error={!!errors.chiefGuest}
            helperText={errors.chiefGuest ?? 'e.g. Dr. A. Sharma, District Collector'}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Description"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            multiline
            minRows={3}
          />
          <div>
            <span className="rc-field-label">Registrations</span>
            <ToggleButtonGroup
              exclusive
              value={form.registrationStatus}
              onChange={(_, v: RegistrationStatus | null) => v && set('registrationStatus', v)}
              className="rc-method-group rc-method-group--2"
            >
              {REGISTRATION_STATUSES.map((s) => (
                <ToggleButton key={s} value={s}>
                  {s}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </div>
          {event && <p className="rc-muted rc-small">Changing the default price only applies to new registrations. Existing guests keep their own price.</p>}
          {formError && <p className="rc-form-error" role="alert">{formError}</p>}
        </form>
      </DialogContent>
      <DialogActions className="rc-dialog-actions">
        <Button onClick={onClose} color="inherit" disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="event-form"
          variant="contained"
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {event ? 'Save changes' : 'Create event'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
