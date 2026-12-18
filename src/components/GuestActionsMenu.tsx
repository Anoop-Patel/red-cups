import { CircularProgress, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Divider } from '@mui/material';
import { Download, Eye, EllipsisVertical, MessageCircle, Pencil, Receipt as ReceiptIcon, Trash2, UserCheck, UserX, Wallet } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/constants';
import { usePaymentFlow } from '@/context/PaymentFlowContext';
import { useAttendance } from '@/hooks/useAttendance';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import type { Guest } from '@/types';

interface GuestActionsMenuProps {
  guest: Guest;
  onDelete?: (guest: Guest) => void;
  /** Compact = mobile card menu (fewer, most-used actions first) */
  compact?: boolean;
}

export function GuestActionsMenu({ guest, onDelete, compact }: GuestActionsMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();
  const { openPayment } = usePaymentFlow();
  const { shareWhatsApp, downloadPdf, viewReceipt, isBusy } = useReceiptActions();
  const attendance = useAttendance();
  const busy = isBusy(guest.id) || attendance.isBusy(guest.id);

  const close = () => setAnchor(null);
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  return (
    <>
      <IconButton
        aria-label={`Actions for ${guest.fullName}`}
        aria-haspopup="menu"
        onClick={(e: MouseEvent<HTMLElement>) => {
          e.stopPropagation();
          setAnchor(e.currentTarget);
        }}
        disabled={busy}
      >
        {busy ? <CircularProgress size={18} /> : <EllipsisVertical size={20} />}
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        onClick={(e) => e.stopPropagation()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 230 } } }}
      >
        <MenuItem onClick={run(() => navigate(ROUTES.guestDetails(guest.id)))}>
          <ListItemIcon><Eye size={18} /></ListItemIcon>
          <ListItemText>View details</ListItemText>
        </MenuItem>
        <MenuItem onClick={run(() => openPayment(guest.id))} disabled={guest.pendingAmount <= 0}>
          <ListItemIcon><Wallet size={18} /></ListItemIcon>
          <ListItemText secondary={guest.pendingAmount <= 0 ? 'Fully paid' : undefined}>Add payment</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            close();
            void shareWhatsApp(guest.id);
          }}
        >
          <ListItemIcon><MessageCircle size={18} /></ListItemIcon>
          <ListItemText>Send WhatsApp receipt</ListItemText>
        </MenuItem>
        <MenuItem onClick={run(() => void downloadPdf(guest.id))}>
          <ListItemIcon><Download size={18} /></ListItemIcon>
          <ListItemText>Download receipt</ListItemText>
        </MenuItem>
        {!compact && (
          <MenuItem onClick={run(() => void viewReceipt(guest.id))}>
            <ListItemIcon><ReceiptIcon size={18} /></ListItemIcon>
            <ListItemText>View receipt</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={run(() => void (guest.checkedInAt ? attendance.undoCheckIn(guest) : attendance.checkIn(guest)))}>
          <ListItemIcon>{guest.checkedInAt ? <UserX size={18} /> : <UserCheck size={18} />}</ListItemIcon>
          <ListItemText>{guest.checkedInAt ? 'Undo check-in' : 'Check in'}</ListItemText>
        </MenuItem>
        <MenuItem onClick={run(() => navigate(ROUTES.guestEdit(guest.id)))}>
          <ListItemIcon><Pencil size={18} /></ListItemIcon>
          <ListItemText>Edit guest</ListItemText>
        </MenuItem>
        {onDelete && <Divider />}
        {onDelete && (
          <MenuItem onClick={run(() => onDelete(guest))} sx={{ color: 'error.main' }}>
            <ListItemIcon sx={{ color: 'inherit' }}><Trash2 size={18} /></ListItemIcon>
            <ListItemText>Delete guest</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
