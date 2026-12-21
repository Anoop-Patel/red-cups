import {
  Autocomplete,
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
import { useEffect, useMemo, useState } from 'react';
import { PAYMENT_METHODS } from '@/config/constants';
import { useData } from '@/context/DataContext';
import { useResponsive } from '@/hooks/useResponsive';
import { maxPayableFor, paymentService, validatePayment, type PaymentResult } from '@/services/paymentService';
import { ValidationError, type FieldErrors, type Guest, type Payment, type PaymentInput, type PaymentMethod } from '@/types';
import { todayISO } from '@/utils/date';
import { formatCurrency, formatPhone } from '@/utils/format';
import { calcPaymentStatus, round2 } from '@/utils/money';
import { parseAmount } from '@/utils/validation';
import { AmountField } from './AmountField';
import { StatusChip } from './StatusChip';

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  /** Preselected guest (from a guest card / details page) */
  guestId?: string | null;
  /** Edit an existing payment */
  payment?: Payment | null;
  onSaved: (result: PaymentResult, mode: 'create' | 'edit') => void;
}

interface FormState {
  guestId: string;
  amount: string;
  method: PaymentMethod;
  paymentDate: string;
  notes: string;
}

const emptyForm = (guestId = ''): FormState => ({ guestId, amount: '', method: 'UPI', paymentDate: todayISO(), notes: '' });

export function PaymentDialog({ open, onClose, guestId, payment, onSaved }: PaymentDialogProps) {
  const { guests, payments, eventById } = useData();
  const { isMobile } = useResponsive();
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<FieldErrors<PaymentInput>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const editing = !!payment;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFormError(null);
    setForm(
      payment
        ? {
            guestId: payment.guestId,
            amount: String(payment.amount),
            method: payment.method,
            paymentDate: payment.paymentDate,
            notes: payment.notes,
          }
        : emptyForm(guestId ?? ''),
    );
  }, [open, payment, guestId]);

  const guest = guests.find((g) => g.id === form.guestId);
  const maxPayable = guest ? maxPayableFor(guest, payments, payment?.id) : 0;
  const amountNum = parseAmount(form.amount);
  const validAmount = Number.isFinite(amountNum) && amountNum > 0;
  const paidBefore = guest ? round2(guest.totalFee - maxPayable) : 0;
  const paidAfter = round2(paidBefore + (validAmount ? amountNum : 0));
  const remainingAfter = guest ? Math.max(0, round2(guest.totalFee - paidAfter)) : 0;

  const guestOptions = useMemo(
    () => (editing ? guests : guests.filter((g) => g.pendingAmount > 0 || g.id === guestId)),
    [guests, editing, guestId],
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof PaymentInput]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async () => {
    const input: PaymentInput = {
      guestId: form.guestId,
      amount: amountNum,
      method: form.method,
      paymentDate: form.paymentDate,
      notes: form.notes,
    };
    const found = validatePayment(input, guest, payments, payment?.id);
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const result = editing ? await paymentService.update(payment!.id, input) : await paymentService.create(input);
      onSaved(result, editing ? 'edit' : 'create');
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fields as FieldErrors<PaymentInput>);
      setFormError(err instanceof Error ? err.message : 'Could not save the payment');
    } finally {
      setSubmitting(false);
    }
  };

  const quickAmounts = guest && maxPayable > 0
    ? [...new Set([maxPayable, round2(maxPayable / 2), 500, 1000].filter((v) => v > 0 && v <= maxPayable))].slice(0, 3)
    : [];

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullScreen={isMobile}
      fullWidth
      maxWidth="sm"
      aria-labelledby="payment-dialog-title"
    >
      <DialogTitle id="payment-dialog-title" className="rc-dialog-title">
        {editing ? 'Edit payment' : 'Record payment'}
        <IconButton aria-label="Close" onClick={onClose} disabled={submitting}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <form
          id="payment-form"
          className="rc-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {editing || guestId ? (
            guest && (
              <div className="rc-guest-pill">
                <div>
                  <strong>{guest.fullName}</strong>
                  <span>
                    {formatPhone(guest.countryCode, guest.mobile)} · {eventById.get(guest.eventId)?.name ?? '—'}
                  </span>
                </div>
                <StatusChip status={guest.paymentStatus} size="sm" />
              </div>
            )
          ) : (
            <Autocomplete<Guest>
              options={guestOptions}
              value={guest ?? null}
              onChange={(_, g) => set('guestId', g?.id ?? '')}
              getOptionLabel={(g) => (g.mobile ? `${g.fullName} · ${g.mobile}` : g.fullName)}
              filterOptions={(opts, { inputValue }) => {
                const q = inputValue.trim().toLowerCase();
                const digits = q.replace(/\D/g, '');
                return opts
                  .filter(
                    (g) =>
                      !q ||
                      g.fullName.toLowerCase().includes(q) ||
                      g.guestCode.toLowerCase().includes(q) ||
                      (digits.length >= 3 && !!g.mobile && g.mobile.includes(digits)),
                  )
                  .slice(0, 30);
              }}
              renderOption={(props, g) => {
                const { key, ...rest } = props as typeof props & { key: string };
                return (
                  <li key={key} {...rest} className={`${rest.className ?? ''} rc-guest-option`}>
                    <span>
                      <strong>{g.fullName}</strong>
                      <small>{formatPhone(g.countryCode, g.mobile)}</small>
                    </span>
                    <small className="rc-text-danger">{formatCurrency(g.pendingAmount)} due</small>
                  </li>
                );
              }}
              noOptionsText="No guest with a pending balance matches"
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Guest"
                  placeholder="Search name or mobile number"
                  error={!!errors.guestId}
                  helperText={errors.guestId}
                  autoFocus={!isMobile}
                />
              )}
            />
          )}

          {guest && (
            <div className="rc-balance-strip">
              <div>
                <span>Total fee</span>
                <strong>{formatCurrency(guest.totalFee)}</strong>
              </div>
              <div>
                <span>Paid so far</span>
                <strong>{formatCurrency(paidBefore)}</strong>
              </div>
              <div>
                <span>{editing ? 'Max for this record' : 'Pending'}</span>
                <strong className="rc-text-danger">{formatCurrency(maxPayable)}</strong>
              </div>
            </div>
          )}

          <AmountField
            label="Amount received"
            value={form.amount}
            onChange={(v) => set('amount', v)}
            error={!!errors.amount}
            helperText={errors.amount}
            required
            autoFocus={!!guestId && !isMobile}
          />
          {quickAmounts.length > 0 && (
            <div className="rc-chips" aria-label="Quick amounts">
              {quickAmounts.map((v, i) => (
                <button type="button" key={v} className="rc-chip-btn" onClick={() => set('amount', String(v))}>
                  {i === 0 && v === maxPayable ? `Full ${formatCurrency(v)}` : formatCurrency(v)}
                </button>
              ))}
            </div>
          )}

          <div>
            <span className="rc-field-label">Payment method</span>
            <ToggleButtonGroup
              exclusive
              value={form.method}
              onChange={(_, v: PaymentMethod | null) => v && set('method', v)}
              className="rc-method-group"
              aria-label="Payment method"
            >
              {PAYMENT_METHODS.map((m) => (
                <ToggleButton key={m} value={m}>
                  {m}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </div>

          <div className="rc-form-row">
            <TextField
              label="Payment date"
              type="date"
              value={form.paymentDate}
              onChange={(e) => set('paymentDate', e.target.value)}
              error={!!errors.paymentDate}
              helperText={errors.paymentDate}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayISO() } }}
            />
          </div>
          <TextField
            label="Notes (optional)"
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            error={!!errors.notes}
            helperText={errors.notes}
            multiline
            minRows={2}
            placeholder="e.g. UPI ref no., collected by…"
          />

          {guest && validAmount && (
            <div className="rc-after-preview" aria-live="polite">
              <span>After this payment</span>
              <strong>
                {remainingAfter > 0 ? `${formatCurrency(remainingAfter)} pending` : 'Fully paid'}
              </strong>
              <StatusChip status={calcPaymentStatus(guest.totalFee, paidAfter)} size="sm" />
            </div>
          )}
          {formError && <p className="rc-form-error" role="alert">{formError}</p>}
        </form>
      </DialogContent>
      <DialogActions className="rc-dialog-actions">
        <Button onClick={onClose} color="inherit" disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="payment-form"
          variant="contained"
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {editing ? 'Save changes' : validAmount ? `Confirm ${formatCurrency(amountNum)}` : 'Confirm payment'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
