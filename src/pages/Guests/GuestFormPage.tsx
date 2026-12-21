import {
  Button,
  CircularProgress,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AmountField } from '@/components/AmountField';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState, LoadingState } from '@/components/States';
import { StatusChip } from '@/components/StatusChip';
import { COUNTRY_CODES, GENDERS, PAYMENT_METHODS, ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { guestService, validateGuest } from '@/services/guestService';
import { ValidationError, type FieldErrors, type Gender, type GuestInput, type PaymentMethod } from '@/types';
import { todayISO } from '@/utils/date';
import { formatCurrency, formatDate } from '@/utils/format';
import { calcPaymentStatus, calcPending } from '@/utils/money';
import { digitsOnly, parseAmount } from '@/utils/validation';

interface FormState {
  fullName: string;
  countryCode: string;
  mobile: string;
  gender: Gender | '';
  eventId: string;
  registrationDate: string;
  totalFee: string;
  initialPayment: string;
  initialPaymentMethod: PaymentMethod;
}

export default function GuestFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const { guests, events, settings, guestById, loading, refresh } = useData();
  const { toast } = useFeedback();
  const existing = id ? guestById.get(id) : undefined;

  const [form, setForm] = useState<FormState>(() => ({
    fullName: '',
    countryCode: settings.defaultCountryCode,
    mobile: '',
    gender: '',
    eventId: '',
    registrationDate: todayISO(),
    totalFee: '',
    initialPayment: '',
    initialPaymentMethod: 'UPI',
  }));
  const [errors, setErrors] = useState<FieldErrors<GuestInput>>({});
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [initialised, setInitialised] = useState(false);

  const selectableEvents = useMemo(
    () => events.filter((e) => e.registrationStatus === 'Open' || e.id === existing?.eventId),
    [events, existing],
  );

  // Populate once data is available
  useEffect(() => {
    if (loading || initialised) return;
    if (existing) {
      setForm({
        fullName: existing.fullName,
        countryCode: existing.countryCode,
        mobile: existing.mobile,
        gender: existing.gender,
        eventId: existing.eventId,
        registrationDate: existing.registrationDate,
        totalFee: String(existing.totalFee),
        initialPayment: '',
        initialPaymentMethod: 'UPI',
      });
    } else if (!editing) {
      const first = selectableEvents[0];
      setForm((f) => ({
        ...f,
        countryCode: settings.defaultCountryCode,
        eventId: first?.id ?? '',
        totalFee: first ? String(first.fee) : '',
      }));
    }
    setInitialised(true);
  }, [loading, initialised, existing, editing, selectableEvents, settings.defaultCountryCode]);

  const toInput = (f: FormState): GuestInput => ({
    fullName: f.fullName,
    countryCode: f.countryCode,
    mobile: digitsOnly(f.mobile),
    gender: f.gender,
    eventId: f.eventId,
    registrationDate: f.registrationDate,
    totalFee: parseAmount(f.totalFee),
    initialPayment: f.initialPayment ? parseAmount(f.initialPayment) : 0,
    initialPaymentMethod: f.initialPaymentMethod,
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => {
      const next = { ...f, [key]: value };
      // Selecting an event pre-fills its fee (on create, or when changing event on edit)
      if (key === 'eventId') {
        const ev = events.find((e) => e.id === value);
        if (ev && (!editing || value !== existing?.eventId)) next.totalFee = String(ev.fee);
      }
      if (touched) setErrors(validateGuest(toInput(next), { existing, guests }));
      return next;
    });
  };

  const fee = parseAmount(form.totalFee);
  const paid = editing ? existing?.amountPaid ?? 0 : parseAmount(form.initialPayment || '0');
  const feeOk = Number.isFinite(fee) && fee > 0;
  const paidOk = Number.isFinite(paid) && paid >= 0;
  const remaining = feeOk && paidOk ? calcPending(fee, paid) : null;
  // Each guest has their own price; the event's price is only the starting point
  const selectedEvent = events.find((e) => e.id === form.eventId);
  const isCustomPrice = !!selectedEvent && feeOk && fee !== selectedEvent.fee;
  const status = feeOk && paidOk ? calcPaymentStatus(fee, paid) : null;

  const submit = async () => {
    setTouched(true);
    const input = toInput(form);
    const found = validateGuest(input, { existing, guests });
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError('Please fix the highlighted fields');
      document.querySelector('.Mui-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      if (editing && existing) {
        await guestService.update(existing.id, input);
        await refresh();
        toast('Guest updated');
        navigate(ROUTES.guestDetails(existing.id), { replace: true });
      } else {
        const { guest, receipt } = await guestService.create(input);
        await refresh();
        toast(`${guest.fullName} registered · ${receipt.receiptNo}`);
        navigate(ROUTES.guestDetails(guest.id), { replace: true, state: { justCreated: true } });
      }
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields as FieldErrors<GuestInput>);
      setFormError(err instanceof Error ? err.message : 'Could not save the guest');
      setSubmitting(false);
    }
  };

  if (loading || !initialised) return <LoadingState variant="page" rows={2} />;
  if (editing && !existing) {
    return <EmptyState title="Guest not found" message="This guest may have been deleted." action={<Button onClick={() => navigate(ROUTES.guests)}>Back to guests</Button>} />;
  }
  if (!editing && selectableEvents.length === 0) {
    return (
      <EmptyState
        title="No open events"
        message="Create an event or open registrations before adding guests."
        action={<Button variant="contained" onClick={() => navigate(ROUTES.events)}>Go to events</Button>}
      />
    );
  }

  const country = COUNTRY_CODES.find((c) => c.code === form.countryCode);

  return (
    <div className="rc-form-page">
      <PageHeader
        title={editing ? 'Edit guest' : 'Add guest'}
        subtitle={editing ? existing?.guestCode : 'Register a guest and record their first payment'}
        backTo={editing ? ROUTES.guestDetails(id!) : ROUTES.guests}
      />
      <form
        className="rc-form rc-form--page"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <section className="rc-card rc-form-section">
          <h2>Guest details</h2>
          <TextField
            label="Full name"
            value={form.fullName}
            onChange={(e) => set('fullName', e.target.value)}
            error={!!errors.fullName}
            helperText={errors.fullName}
            required
            autoComplete="name"
            slotProps={{ htmlInput: { autoCapitalize: 'words', enterKeyHint: 'next', maxLength: 60 } }}
          />
          <div className="rc-phone-row">
            <TextField
              select
              label="Code"
              value={form.countryCode}
              onChange={(e) => set('countryCode', e.target.value)}
              className="rc-phone-row__code"
              slotProps={{ select: { renderValue: (v) => String(v) } }}
            >
              {COUNTRY_CODES.map((c) => (
                <MenuItem key={c.code} value={c.code}>{c.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Mobile number (optional)"
              value={form.mobile}
              onChange={(e) => set('mobile', digitsOnly(e.target.value).slice(0, country?.max ?? 14))}
              error={!!errors.mobile}
              helperText={errors.mobile ?? 'Needed only to send the receipt on WhatsApp'}
              autoComplete="tel-national"
              slotProps={{ htmlInput: { inputMode: 'tel', type: 'tel', enterKeyHint: 'next' } }}
            />
          </div>
          <div>
            <span className={`rc-field-label ${errors.gender ? 'is-error' : ''}`}>Gender *</span>
            <ToggleButtonGroup
              exclusive
              value={form.gender}
              onChange={(_, v: Gender | null) => v && set('gender', v)}
              className="rc-method-group rc-method-group--3"
              aria-label="Gender"
            >
              {GENDERS.map((g) => (
                <ToggleButton key={g} value={g}>{g}</ToggleButton>
              ))}
            </ToggleButtonGroup>
            {errors.gender && <p className="rc-field-error">{errors.gender}</p>}
          </div>
        </section>

        <section className="rc-card rc-form-section">
          <h2>Event</h2>
          <TextField
            select
            label="Event"
            value={form.eventId}
            onChange={(e) => set('eventId', e.target.value)}
            error={!!errors.eventId}
            helperText={errors.eventId}
            required
          >
            {selectableEvents.map((e) => (
              <MenuItem key={e.id} value={e.id}>
                {e.name} · {formatDate(e.date)}
                {e.registrationStatus === 'Closed' ? ' (closed)' : ''}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Registration date"
            type="date"
            value={form.registrationDate}
            onChange={(e) => set('registrationDate', e.target.value)}
            error={!!errors.registrationDate}
            helperText={errors.registrationDate}
            required
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayISO() } }}
          />
        </section>

        <section className="rc-card rc-form-section">
          <h2>Payment</h2>
          <div className="rc-form-row">
            <AmountField
              label="Price for this guest"
              value={form.totalFee}
              onChange={(v) => set('totalFee', v)}
              error={!!errors.totalFee}
              helperText={
                errors.totalFee ??
                (selectedEvent ? (
                  isCustomPrice ? (
                    <>
                      Custom price · event default {formatCurrency(selectedEvent.fee)}{' '}
                      <button type="button" className="rc-inline-link" onClick={() => set('totalFee', String(selectedEvent.fee))}>
                        Reset
                      </button>
                    </>
                  ) : (
                    'Event default price. Change it for this guest if needed.'
                  )
                ) : (
                  'Select an event first'
                ))
              }
              required
            />
            {editing ? (
              <TextField
                label="Amount paid"
                value={formatCurrency(existing?.amountPaid ?? 0)}
                helperText={<Link to={ROUTES.guestDetails(id!)}>Manage payments on the guest page</Link>}
                slotProps={{ input: { readOnly: true } }}
              />
            ) : (
              <AmountField
                label="Amount received now"
                value={form.initialPayment}
                onChange={(v) => set('initialPayment', v)}
                error={!!errors.initialPayment}
                helperText={errors.initialPayment ?? 'Leave empty if nothing was paid yet. The rest stays pending.'}
              />
            )}
          </div>
          {!editing && paid > 0 && (
            <div>
              <span className="rc-field-label">Payment method</span>
              <ToggleButtonGroup
                exclusive
                value={form.initialPaymentMethod}
                onChange={(_, v: PaymentMethod | null) => v && set('initialPaymentMethod', v)}
                className="rc-method-group"
              >
                {PAYMENT_METHODS.map((m) => (
                  <ToggleButton key={m} value={m}>{m}</ToggleButton>
                ))}
              </ToggleButtonGroup>
            </div>
          )}
          <div className="rc-calc rc-calc--4" aria-live="polite">
            <div>
              <span>Price</span>
              <strong>{feeOk ? formatCurrency(fee) : '—'}</strong>
            </div>
            <div>
              <span>Received</span>
              <strong className="rc-text-success">{paidOk ? formatCurrency(paid) : '—'}</strong>
            </div>
            <div>
              <span>Pending</span>
              <strong className={remaining ? 'rc-text-danger' : ''}>{remaining === null ? '—' : formatCurrency(remaining)}</strong>
            </div>
            <div>
              <span>Payment status</span>
              {status ? <StatusChip status={status} /> : <strong>—</strong>}
            </div>
          </div>
        </section>

        {formError && <p className="rc-form-error" role="alert">{formError}</p>}

        <div className="rc-form-actions">
          <Button color="inherit" onClick={() => navigate(-1)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {editing ? 'Save changes' : 'Register guest'}
          </Button>
        </div>
      </form>
    </div>
  );
}
