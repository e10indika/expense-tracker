import { useState } from 'react';
import { Box, ButtonBase, InputAdornment, TextField } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { DEFAULT_COLOR_PALETTE, HEX_COLOR_REGEX } from '@/constants/colors';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  const [custom, setCustom] = useState(value);
  const [prevValue, setPrevValue] = useState(value);

  // Sync the text field when the controlled value changes externally (e.g. swatch click).
  if (value !== prevValue) {
    setPrevValue(value);
    setCustom(value);
  }

  const normalized = value.toUpperCase();
  const customValid = custom.length === 0 || HEX_COLOR_REGEX.test(custom);

  const handleCustomChange = (next: string) => {
    setCustom(next);
    if (HEX_COLOR_REGEX.test(next)) {
      onChange(next.toUpperCase());
    }
  };

  return (
    <Box>
      <Box
        role="listbox"
        aria-label="Colour palette"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}
      >
        {DEFAULT_COLOR_PALETTE.map((hex) => {
          const selected = hex.toUpperCase() === normalized;
          return (
            <ButtonBase
              key={hex}
              role="option"
              aria-label={`Colour ${hex}`}
              aria-selected={selected}
              onClick={() => onChange(hex)}
              sx={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                bgcolor: hex,
                color: '#FFFFFF',
                boxShadow: selected
                  ? (theme) => `0 0 0 2px ${theme.palette.background.paper}, 0 0 0 4px ${hex}`
                  : 'inset 0 0 0 1px rgba(0,0,0,0.15)',
                transition: 'transform 120ms ease',
                '&:hover': { transform: 'scale(1.1)' },
                '&:focus-visible': {
                  outline: (theme) => `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              {selected ? <CheckIcon sx={{ fontSize: 18 }} /> : null}
            </ButtonBase>
          );
        })}
      </Box>
      <TextField
        label="Custom colour"
        value={custom}
        onChange={(event) => handleCustomChange(event.target.value)}
        placeholder="#RRGGBB"
        size="small"
        error={!customValid}
        helperText={customValid ? ' ' : 'Enter a valid hex colour like #4F46E5'}
        slotProps={{
          htmlInput: { 'aria-label': 'Custom hex colour', maxLength: 7 },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Box
                  aria-hidden
                  sx={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    bgcolor: HEX_COLOR_REGEX.test(custom) ? custom : 'transparent',
                    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.2)',
                  }}
                />
              </InputAdornment>
            ),
          },
        }}
        sx={{ mt: 2, maxWidth: 220 }}
      />
    </Box>
  );
}

export default ColorPicker;
