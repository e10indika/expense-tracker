import {
  Box,
  Checkbox,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { AppIcon } from '@/components/common/AppIcon';

export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: string;
  color?: string;
}

interface MultiSelectFilterProps {
  id: string;
  label: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  emptyLabel?: string;
}

// Sentinel value for the "Select all" row; never part of the committed selection.
const SELECT_ALL = '__select_all__';

export function MultiSelectFilter({
  id,
  label,
  options,
  value,
  onChange,
  emptyLabel = 'All',
}: MultiSelectFilterProps) {
  const labelId = `${id}-label`;
  const allSelected = options.length > 0 && value.length === options.length;
  const someSelected = value.length > 0 && !allSelected;

  const handleChange = (event: SelectChangeEvent<string[]>) => {
    const next = event.target.value;
    const selected = typeof next === 'string' ? next.split(',') : next;
    if (selected.includes(SELECT_ALL)) {
      onChange(allSelected ? [] : options.map((option) => option.value));
      return;
    }
    onChange(selected);
  };

  const renderValue = (selected: string[]) => {
    if (selected.length === 0) return emptyLabel;
    if (allSelected) return `${emptyLabel} (${options.length})`;
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {selected.map((entry) => {
          const option = options.find((o) => o.value === entry);
          return (
            <Chip
              key={entry}
              size="small"
              label={option?.label ?? 'Unknown'}
              variant="outlined"
              sx={option?.color ? { borderColor: `${option.color}66` } : undefined}
            />
          );
        })}
      </Box>
    );
  };

  return (
    <FormControl fullWidth size="small">
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        multiple
        value={value}
        onChange={handleChange}
        renderValue={renderValue}
      >
        <MenuItem value={SELECT_ALL} disabled={options.length === 0}>
          <Checkbox checked={allSelected} indeterminate={someSelected} />
          <ListItemText primary="Select all" />
        </MenuItem>
        <Divider />
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            <Checkbox checked={value.includes(option.value)} />
            {option.icon ? (
              <Box component="span" sx={{ display: 'inline-flex', mr: 1 }}>
                <AppIcon iconKey={option.icon} size={18} color={option.color} />
              </Box>
            ) : null}
            <ListItemText primary={option.label} />
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export default MultiSelectFilter;
