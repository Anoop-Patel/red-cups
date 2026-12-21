import { Autocomplete, Dialog, IconButton, InputAdornment, TextField } from '@mui/material';
import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusChip } from '@/components/StatusChip';
import { ROUTES } from '@/config/constants';
import { useData } from '@/context/DataContext';
import type { Guest } from '@/types';
import { formatCurrency, formatPhone } from '@/utils/format';

export const matchGuest = (g: Guest, q: string): boolean => {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  const digits = query.replace(/\D/g, '');
  return (
    g.fullName.toLowerCase().includes(query) ||
    g.guestCode.toLowerCase().includes(query) ||
    (digits.length >= 3 && !!g.mobile && `${g.countryCode}${g.mobile}`.replace(/\D/g, '').includes(digits))
  );
};

/** Desktop/tablet: inline autocomplete in the top bar. */
export function GlobalSearch() {
  const { guests } = useData();
  const navigate = useNavigate();
  const [input, setInput] = useState('');

  return (
    <Autocomplete<Guest, false, false, true>
      freeSolo
      className="rc-global-search"
      options={guests}
      inputValue={input}
      onInputChange={(_, v) => setInput(v)}
      filterOptions={(opts, s) => (s.inputValue.trim() ? opts.filter((g) => matchGuest(g, s.inputValue)).slice(0, 8) : [])}
      getOptionLabel={(g) => (typeof g === 'string' ? g : g.fullName)}
      onChange={(_, value) => {
        if (!value) return;
        if (typeof value === 'string') navigate(`${ROUTES.guests}?q=${encodeURIComponent(value)}`);
        else navigate(ROUTES.guestDetails(value.id));
        setInput('');
      }}
      renderOption={(props, g) => {
        const { key, ...rest } = props as typeof props & { key: string };
        return (
          <li key={key} {...rest} className={`${rest.className ?? ''} rc-guest-option`}>
            <span>
              <strong>{g.fullName}</strong>
              <small>{formatPhone(g.countryCode, g.mobile)}</small>
            </span>
            <StatusChip status={g.paymentStatus} size="sm" />
          </li>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search guests by name or mobile"
          size="small"
          slotProps={{
            input: {
              ...params.InputProps,
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={17} />
                </InputAdornment>
              ),
            },
          }}
        />
      )}
    />
  );
}

/** Phones: full-screen search sheet. */
export function MobileSearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { guests } = useData();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const results = useMemo(() => (q.trim() ? guests.filter((g) => matchGuest(g, q)).slice(0, 25) : []), [guests, q]);

  const go = (path: string) => {
    onClose();
    setQ('');
    navigate(path);
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <div className="rc-msearch">
        <div className="rc-msearch__bar">
          <IconButton aria-label="Close search" onClick={onClose}>
            <ChevronLeft size={22} />
          </IconButton>
          <TextField
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name or mobile number"
            onKeyDown={(e) => e.key === 'Enter' && q.trim() && go(`${ROUTES.guests}?q=${encodeURIComponent(q)}`)}
            slotProps={{ htmlInput: { type: 'search', enterKeyHint: 'search', 'aria-label': 'Search guests' } }}
          />
        </div>
        <ul className="rc-msearch__list">
          {results.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => go(ROUTES.guestDetails(g.id))}>
                <span>
                  <strong>{g.fullName}</strong>
                  <small>{formatPhone(g.countryCode, g.mobile)}</small>
                </span>
                <span className="rc-msearch__right">
                  <StatusChip status={g.paymentStatus} size="sm" />
                  {g.pendingAmount > 0 && <small className="rc-text-danger">{formatCurrency(g.pendingAmount)} due</small>}
                </span>
              </button>
            </li>
          ))}
          {q.trim() && results.length === 0 && <li className="rc-msearch__empty">No guests match “{q}”</li>}
          {!q.trim() && <li className="rc-msearch__empty">Search by guest name, mobile number or guest ID</li>}
        </ul>
      </div>
    </Dialog>
  );
}
