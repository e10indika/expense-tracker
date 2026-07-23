import { useMemo, useState } from 'react';
import { Box, ButtonBase, TextField, Typography } from '@mui/material';
import { AppIcon, AVAILABLE_ICON_KEYS } from '@/components/common/AppIcon';

interface IconPickerProps {
  value: string;
  onChange: (key: string) => void;
  keys?: readonly string[];
}

export function IconPicker({ value, onChange, keys = AVAILABLE_ICON_KEYS }: IconPickerProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (term.length === 0) return keys;
    return keys.filter((key) => key.toLowerCase().includes(term));
  }, [keys, search]);

  return (
    <Box>
      <TextField
        label="Search icons"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        size="small"
        fullWidth
        slotProps={{ htmlInput: { 'aria-label': 'Search icons' } }}
      />
      <Box
        role="listbox"
        aria-label="Icon options"
        sx={{
          mt: 1.5,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))',
          gap: 1,
          maxHeight: 200,
          overflowY: 'auto',
          p: 0.5,
        }}
      >
        {filtered.map((key) => {
          const selected = key === value;
          return (
            <ButtonBase
              key={key}
              role="option"
              aria-label={`Icon ${key}`}
              aria-selected={selected}
              onClick={() => onChange(key)}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 44,
                height: 44,
                borderRadius: 1.5,
                color: selected ? 'primary.main' : 'text.secondary',
                bgcolor: selected ? 'action.selected' : 'transparent',
                boxShadow: (theme) =>
                  `inset 0 0 0 ${selected ? 2 : 1}px ${
                    selected ? theme.palette.primary.main : theme.palette.divider
                  }`,
                '&:hover': { bgcolor: 'action.hover' },
                '&:focus-visible': {
                  outline: (theme) => `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              <AppIcon iconKey={key} size={22} />
            </ButtonBase>
          );
        })}
      </Box>
      {filtered.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          No icons match "{search}"
        </Typography>
      ) : null}
    </Box>
  );
}

export default IconPicker;
