/* Change the signed-in admin's password. Other devices are signed out;
 * this one stays signed in. Full screen on phones like other dialogs. */
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  TextField,
} from '@mui/material';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useResponsive } from '@/hooks/useResponsive';
import { validatePasswordChange } from '@/services/authService';
import { ValidationError, type ChangePasswordInput } from '@/types';

type Errors = Partial<Record<keyof ChangePasswordInput, string>>;
const EMPTY: ChangePasswordInput = { currentPassword: '', newPassword: '', confirmPassword: '' };

interface Props {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordDialog({ open, onClose }: Props) {
  const { isMobile } = useResponsive();
  const { changePassword } = useAuth();
  const { toast } = useFeedback();
  const [form, setForm] = useState<ChangePasswordInput>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setErrors({});
      setFormError(null);
      setShow(false);
    }
  }, [open]);

  const set = (k: keyof ChangePasswordInput, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async () => {
    const local = validatePasswordChange(form);
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await changePassword(form);
      toast('Password changed. Other devices have been signed out.');
      onClose();
    } catch (err) {
      if (err instanceof ValidationError && Object.keys(err.fields).length) setErrors(err.fields as Errors);
      else setFormError(err instanceof Error ? err.message : 'Could not change the password');
    } finally {
      setSubmitting(false);
    }
  };

  const visibility = (
    <InputAdornment position="end">
      <IconButton aria-label={show ? 'Hide passwords' : 'Show passwords'} onClick={() => setShow((s) => !s)} edge="end">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </IconButton>
    </InputAdornment>
  );

  const field = (key: keyof ChangePasswordInput, label: string, autoComplete: string, helper?: string) => (
    <TextField
      label={label}
      type={show ? 'text' : 'password'}
      value={form[key]}
      onChange={(e) => set(key, e.target.value)}
      autoComplete={autoComplete}
      error={!!errors[key]}
      helperText={errors[key] ?? helper}
      required
      fullWidth
      slotProps={{ input: { endAdornment: visibility }, htmlInput: { autoCapitalize: 'none', spellCheck: false } }}
    />
  );

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullScreen={isMobile} fullWidth maxWidth="xs">
      <DialogTitle className="rc-dialog-title">
        <span>
          <KeyRound size={20} /> Change password
        </span>
        <IconButton aria-label="Close" onClick={onClose} disabled={submitting}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <form
          className="rc-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {field('currentPassword', 'Current password', 'current-password')}
          {field('newPassword', 'New password', 'new-password', 'At least 8 characters')}
          {field('confirmPassword', 'Confirm new password', 'new-password')}
          <p className="rc-muted rc-small">You'll stay signed in here. Any other device using this account will be signed out.</p>
          {formError && (
            <p className="rc-form-error" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      </DialogContent>
      <DialogActions className="rc-dialog-actions">
        <Button color="inherit" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Update password
        </Button>
      </DialogActions>
    </Dialog>
  );
}
