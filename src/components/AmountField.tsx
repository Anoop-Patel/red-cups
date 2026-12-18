import { InputAdornment, TextField, type TextFieldProps } from '@mui/material';

type AmountFieldProps = Omit<TextFieldProps, 'onChange' | 'value'> & {
  value: string;
  onChange: (value: string) => void;
};

/** Numeric currency input: decimal keypad on phones, ₹ prefix, max 2 decimals. */
export function AmountField({ value, onChange, slotProps, ...rest }: AmountFieldProps) {
  return (
    <TextField
      {...rest}
      value={value}
      onChange={(e) => {
        const next = e.target.value.replace(/[^\d.]/g, '');
        if (/^\d*\.?\d{0,2}$/.test(next)) onChange(next);
      }}
      slotProps={{
        ...slotProps,
        input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> },
        htmlInput: { inputMode: 'decimal', autoComplete: 'off', enterKeyHint: 'next' },
      }}
    />
  );
}
