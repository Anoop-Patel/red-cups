import { Button, CircularProgress, MenuItem, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { FlaskConical, KeyRound, LogOut, Moon, RotateCcw, Sun } from 'lucide-react';
import { ChangePasswordDialog } from '@/components/ChangePasswordDialog';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { COUNTRY_CODES, ROUTES } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useThemeMode } from '@/context/ThemeContext';
import { settingsService } from '@/services/settingsService';
import { USE_API } from '@/services/http';
import { resetDemoData } from '@/services/storage';
import { whatsappService } from '@/services/whatsappService';
import type { AppSettings, ThemeMode } from '@/types';

export default function SettingsPage() {
  const { settings, setSettings, receipts, refresh } = useData();
  const { admin, logout, isTestWorkspace } = useAuth();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { mode, setMode } = useThemeMode();
  const { toast, confirm } = useFeedback();
  const navigate = useNavigate();
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => setForm(settings), [settings]);

  const dirty = JSON.stringify({ ...form, themeMode: '' }) !== JSON.stringify({ ...settings, themeMode: '' });
  const preview = useMemo(
    () => (receipts[0] ? whatsappService.buildReceiptMessage(receipts[0], form) : ''),
    [receipts, form],
  );

  const save = async () => {
    if (!form.organizationName.trim()) {
      toast('Organisation name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      const next = await settingsService.update({ ...form, themeMode: mode });
      setSettings(next);
      toast('Settings saved');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    const ok = await confirm({
      title: 'Reset demo data?',
      message: 'All guests, payments, events and receipts on this device will be replaced with the original demo data.',
      confirmLabel: 'Reset data',
      destructive: true,
    });
    if (!ok) return;
    resetDemoData();
    await refresh();
    toast('Demo data restored');
  };

  const set = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <>
      <PageHeader title="Settings" subtitle="Branding, receipt text and preferences" />
      <div className="rc-settings">
        <section className="rc-card rc-form-section">
          <h2>Appearance</h2>
          <ToggleButtonGroup
            exclusive
            value={mode}
            onChange={(_, v: ThemeMode | null) => v && setMode(v)}
            className="rc-method-group rc-method-group--2"
            aria-label="Theme"
          >
            <ToggleButton value="light"><Sun size={16} /> Light</ToggleButton>
            <ToggleButton value="dark"><Moon size={16} /> Dark</ToggleButton>
          </ToggleButtonGroup>
        </section>

        <section className="rc-card rc-form-section">
          <h2>Organisation &amp; receipts</h2>
          <TextField label="Organisation name" value={form.organizationName} onChange={(e) => set('organizationName', e.target.value)} required />
          <div className="rc-form-row">
            <TextField label="Contact phone" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} slotProps={{ htmlInput: { inputMode: 'tel' } }} />
            <TextField label="Contact email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} slotProps={{ htmlInput: { inputMode: 'email' } }} />
          </div>
          <TextField select label="Default country code" value={form.defaultCountryCode} onChange={(e) => set('defaultCountryCode', e.target.value)}>
            {COUNTRY_CODES.map((c) => (
              <MenuItem key={c.code} value={c.code}>{c.label}</MenuItem>
            ))}
          </TextField>
          <TextField label="Receipt footer note" value={form.receiptFooterNote} onChange={(e) => set('receiptFooterNote', e.target.value)} multiline minRows={2} />
          <div className="rc-form-actions rc-form-actions--inline">
            <Button color="inherit" onClick={() => setForm(settings)} disabled={!dirty || saving}>Discard</Button>
            <Button variant="contained" onClick={() => void save()} disabled={!dirty || saving} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}>
              Save settings
            </Button>
          </div>
        </section>

        {preview && (
          <section className="rc-card rc-form-section">
            <h2>WhatsApp message preview</h2>
            <p className="rc-muted rc-small">Based on the most recent receipt. Messages are sent by you from WhatsApp; the app does not track delivery.</p>
            <pre className="rc-wa-preview">{preview}</pre>
          </section>
        )}

        <section className="rc-card rc-form-section">
          <h2>Account</h2>
          <p>
            Signed in as <strong>{admin?.name}</strong> ({admin?.mobile ? `+91 ${admin.mobile}` : admin?.email})
          </p>
          {isTestWorkspace && (
            <p className="rc-test-note">
              <FlaskConical size={16} /> You're in the <strong>test workspace</strong>. Everything here is sample data, kept completely separate from the real events, guests and payments.
            </p>
          )}
          <div className="rc-settings__buttons">
            <Button variant="outlined" color="inherit" startIcon={<KeyRound size={18} />} onClick={() => setPasswordOpen(true)}>
              Change password
            </Button>
            {!USE_API && (
              <Button variant="outlined" color="inherit" startIcon={<RotateCcw size={18} />} onClick={() => void reset()}>
                Reset demo data
              </Button>
            )}
            <Button
              variant="outlined"
              color="error"
              startIcon={<LogOut size={18} />}
              onClick={async () => {
                await logout();
                navigate(ROUTES.login, { replace: true });
              }}
            >
              Logout
            </Button>
          </div>
        </section>
      </div>
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
}
