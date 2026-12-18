import { IconButton, InputAdornment, TextField } from '@mui/material';
import { Search, X } from 'lucide-react';

interface SearchFieldProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function SearchField({ value, onChange, placeholder = 'Search', autoFocus }: SearchFieldProps) {
  return (
    <TextField
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoFocus={autoFocus}
      className="rc-search"
      slotProps={{
        htmlInput: { 'aria-label': placeholder, type: 'search', enterKeyHint: 'search' },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Search size={18} />
            </InputAdornment>
          ),
          endAdornment: value ? (
            <InputAdornment position="end">
              <IconButton aria-label="Clear search" onClick={() => onChange('')} edge="end">
                <X size={16} />
              </IconButton>
            </InputAdornment>
          ) : null,
        },
      }}
    />
  );
}
