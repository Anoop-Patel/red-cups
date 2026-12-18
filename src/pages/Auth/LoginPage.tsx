import { Button, CircularProgress, IconButton, InputAdornment, TextField } from '@mui/material';
import { Eye, EyeOff, Lock, Moon, Sun, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { APP_CONFIG, DEMO_CREDENTIALS, ROUTES } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useThemeMode } from '@/context/ThemeContext';
import { USE_API } from '@/services/http';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? ROUTES.dashboard;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email or mobile number and password');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setSubmitting(false);
    }
  };

  return (
    <div className="rc-auth">
      <IconButton className="rc-auth__theme" aria-label="Toggle dark mode" onClick={toggleMode}>
        {mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </IconButton>
      <div className="rc-auth__panel">
        <div className="rc-auth__brand">
          <Logo size={44} />
          <p>{APP_CONFIG.tagline}</p>
        </div>
        <h1>Admin sign in</h1>
        <p className="rc-muted">Register guests, collect payments and send receipts.</p>

        <form className="rc-form" onSubmit={(e) => void submit(e)} noValidate>
          <TextField
            label="Email or mobile number"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            slotProps={{
              htmlInput: { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false },
              input: { startAdornment: <InputAdornment position="start"><UserRound size={18} /></InputAdornment> },
            }}
          />
          <TextField
            label="Password"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start"><Lock size={18} /></InputAdornment>,
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} edge="end">
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          {error && <p className="rc-form-error" role="alert">{error}</p>}
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Sign in
          </Button>
        </form>

        {/* Offline demo only – never show credentials when signed in against the real API */}
        {!USE_API && <div className="rc-auth__demo">
          <strong>Demo login</strong>
          <span>
            {DEMO_CREDENTIALS.email} · {DEMO_CREDENTIALS.password}
          </span>
          <Button
            size="small"
            onClick={() => {
              setEmail(DEMO_CREDENTIALS.email);
              setPassword(DEMO_CREDENTIALS.password);
            }}
          >
            Fill demo credentials
          </Button>
        </div>}
      </div>
    </div>
  );
}
