/* Toasts + promise-based confirmation dialogs. */
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Snackbar,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

type ToastTone = 'success' | 'error' | 'info' | 'warning';
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface FeedbackContextValue {
  toast: (message: string, tone?: ToastTone) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toastState, setToastState] = useState<Toast | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });

  const toast = useCallback((message: string, tone: ToastTone = 'success') => {
    setToastState({ id: Date.now(), message, tone });
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const closeConfirm = (result: boolean) => {
    resolver.current?.(result);
    resolver.current = null;
    setConfirmState(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <Snackbar
        key={toastState?.id}
        open={!!toastState}
        autoHideDuration={3500}
        onClose={(_, reason) => reason !== 'clickaway' && setToastState(null)}
        // Bottom-center on phones (above the bottom nav), bottom-right on larger screens
        anchorOrigin={{ vertical: 'bottom', horizontal: isMobile ? 'center' : 'right' }}
        className="rc-toast"
      >
        <Alert
          onClose={() => setToastState(null)}
          severity={toastState?.tone ?? 'success'}
          variant="filled"
          sx={{ width: '100%', alignItems: 'center' }}
        >
          {toastState?.message}
        </Alert>
      </Snackbar>
      <Dialog open={!!confirmState} onClose={() => closeConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{confirmState?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText component="div">{confirmState?.message}</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => closeConfirm(false)} color="inherit">
            {confirmState?.cancelLabel ?? 'Cancel'}
          </Button>
          <Button
            onClick={() => closeConfirm(true)}
            variant="contained"
            color={confirmState?.destructive ? 'error' : 'primary'}
            autoFocus
          >
            {confirmState?.confirmLabel ?? 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </FeedbackContext.Provider>
  );
}

export const useFeedback = () => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider');
  return ctx;
};
