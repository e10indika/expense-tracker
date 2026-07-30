import { useEffect, useRef, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Chip,
  Collapse,
  Divider,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import FilterListIcon from '@mui/icons-material/FilterList';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { AppIcon } from '@/components/common/AppIcon';
import { useCategories, useCategoryMap } from '@/features/categories/hooks/useCategories';
import {
  usePaymentMethods,
  usePaymentMethodMap,
} from '@/features/paymentMethods/hooks/usePaymentMethods';
import { fromISODate, toISODate } from '@/utils/date';
import type { ID } from '@/models/common';
import {
  ANALYSIS_FILTER_OPTIONS,
  DATE_PRESET_OPTIONS,
  SORT_OPTIONS,
} from '../hooks/useExpenseListState';
import type {
  AnalysisFilterOption,
  DateRangePreset,
  ExpenseListFilters,
  SortOption,
} from '../hooks/useExpenseListState';

interface ExpenseFilterBarProps {
  filters: ExpenseListFilters;
  sort: SortOption;
  activeFilterCount: number;
  onSearchChange: (value: string) => void;
  onDatePresetChange: (preset: DateRangePreset) => void;
  onCustomRangeChange: (from: string, to: string) => void;
  onCategoriesChange: (ids: ID[]) => void;
  onPaymentMethodsChange: (ids: ID[]) => void;
  onPriceRangeChange: (min: string, max: string) => void;
  onAnalysisChange: (analysis: AnalysisFilterOption) => void;
  onSortChange: (sort: SortOption) => void;
  onClearAll: () => void;
}

const readMultiValue = (value: string | ID[]): ID[] =>
  typeof value === 'string' ? value.split(',').filter(Boolean) : value;

const dateChipLabel = (filters: ExpenseListFilters): string => {
  if (filters.datePreset === 'custom') {
    const from = filters.customFrom.trim() || '…';
    const to = filters.customTo.trim() || '…';
    return `${from} – ${to}`;
  }
  return DATE_PRESET_OPTIONS.find((option) => option.value === filters.datePreset)?.label ?? '';
};

const priceChipLabel = (filters: ExpenseListFilters): string => {
  const min = filters.minAmount.trim();
  const max = filters.maxAmount.trim();
  if (min && max) return `${min} – ${max}`;
  if (min) return `≥ ${min}`;
  return `≤ ${max}`;
};

export function ExpenseFilterBar({
  filters,
  sort,
  activeFilterCount,
  onSearchChange,
  onDatePresetChange,
  onCustomRangeChange,
  onCategoriesChange,
  onPaymentMethodsChange,
  onPriceRangeChange,
  onAnalysisChange,
  onSortChange,
  onClearAll,
}: ExpenseFilterBarProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [expanded, setExpanded] = useState(false);

  const { data: categoryData } = useCategories();
  const { data: paymentMethodData } = usePaymentMethods();
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const categories = categoryData ?? [];
  const paymentMethods = paymentMethodData ?? [];

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [searchInput, setSearchInput] = useState(filters.search);
  const [prevExternalSearch, setPrevExternalSearch] = useState(filters.search);

  if (filters.search !== prevExternalSearch) {
    setPrevExternalSearch(filters.search);
    setSearchInput(filters.search);
  }

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  const handleSearchInput = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onSearchChange(value);
    }, 300);
  };

  const handleCategoryChange = (event: SelectChangeEvent<ID[]>) => {
    onCategoriesChange(readMultiValue(event.target.value));
  };

  const handlePaymentChange = (event: SelectChangeEvent<ID[]>) => {
    onPaymentMethodsChange(readMultiValue(event.target.value));
  };

  const removeCategory = (id: ID) => {
    onCategoriesChange(filters.categoryIds.filter((value) => value !== id));
  };

  const removePayment = (id: ID) => {
    onPaymentMethodsChange(filters.paymentMethodIds.filter((value) => value !== id));
  };

  const isCustomRange = filters.datePreset === 'custom';
  const hasPriceFilter =
    filters.minAmount.trim().length > 0 || filters.maxAmount.trim().length > 0;
  const controlSx = { minWidth: { xs: '100%', sm: 220 }, flex: { md: '1 1 220px' } };

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ alignItems: { sm: 'center' } }}
        >
          <TextField
            placeholder="Search item, category, notes, payment…"
            value={searchInput}
            onChange={(event) => handleSearchInput(event.target.value)}
            size="small"
            fullWidth
            slotProps={{
              htmlInput: { 'aria-label': 'Search expenses' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ flexGrow: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 200 } }}>
            <InputLabel id="expense-sort-label">Sort by</InputLabel>
            <Select
              labelId="expense-sort-label"
              label="Sort by"
              value={sort}
              onChange={(event: SelectChangeEvent) => onSortChange(event.target.value as SortOption)}
            >
              {SORT_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {isMobile ? (
            <Badge badgeContent={activeFilterCount} color="primary">
              <Button
                variant="outlined"
                size="medium"
                startIcon={<FilterListIcon />}
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label="Toggle filters"
                fullWidth
              >
                Filters
              </Button>
            </Badge>
          ) : null}
        </Stack>

        <Collapse in={!isMobile || expanded} unmountOnExit>
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              sx={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 2, rowGap: 2 }}
            >
              <FormControl size="small" sx={controlSx}>
                <InputLabel id="expense-date-range-label">Date range</InputLabel>
                <Select
                  labelId="expense-date-range-label"
                  label="Date range"
                  value={filters.datePreset}
                  onChange={(event: SelectChangeEvent) =>
                    onDatePresetChange(event.target.value as DateRangePreset)
                  }
                >
                  {DATE_PRESET_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {isCustomRange ? (
                <>
                  <DatePicker
                    label="From"
                    value={filters.customFrom ? fromISODate(filters.customFrom) : null}
                    onChange={(value) =>
                      onCustomRangeChange(
                        value && !Number.isNaN(value.getTime()) ? toISODate(value) : '',
                        filters.customTo,
                      )
                    }
                    slotProps={{ textField: { size: 'small', sx: controlSx } }}
                  />
                  <DatePicker
                    label="To"
                    value={filters.customTo ? fromISODate(filters.customTo) : null}
                    minDate={filters.customFrom ? fromISODate(filters.customFrom) : undefined}
                    onChange={(value) =>
                      onCustomRangeChange(
                        filters.customFrom,
                        value && !Number.isNaN(value.getTime()) ? toISODate(value) : '',
                      )
                    }
                    slotProps={{ textField: { size: 'small', sx: controlSx } }}
                  />
                </>
              ) : null}

              <FormControl size="small" sx={controlSx}>
                <InputLabel id="expense-category-filter-label">Categories</InputLabel>
                <Select
                  multiple
                  labelId="expense-category-filter-label"
                  value={filters.categoryIds}
                  onChange={handleCategoryChange}
                  input={<OutlinedInput label="Categories" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((id) => {
                        const category = categoryMap.get(id);
                        return (
                          <Chip
                            key={id}
                            size="small"
                            label={category?.name ?? 'Unknown'}
                            icon={
                              category ? (
                                <Box component="span" sx={{ display: 'inline-flex', ml: 0.5 }}>
                                  <AppIcon iconKey={category.icon} size={14} color={category.color} />
                                </Box>
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </Box>
                  )}
                >
                  {categories.map((category) => (
                    <MenuItem key={category.id} value={category.id}>
                      <Checkbox
                        size="small"
                        checked={filters.categoryIds.includes(category.id)}
                      />
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <AppIcon iconKey={category.icon} size={18} color={category.color} />
                        <span>{category.name}</span>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={controlSx}>
                <InputLabel id="expense-payment-filter-label">Payment Methods</InputLabel>
                <Select
                  multiple
                  labelId="expense-payment-filter-label"
                  value={filters.paymentMethodIds}
                  onChange={handlePaymentChange}
                  input={<OutlinedInput label="Payment Methods" />}
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {selected.map((id) => {
                        const method = paymentMethodMap.get(id);
                        return (
                          <Chip
                            key={id}
                            size="small"
                            label={method?.name ?? 'Unknown'}
                            icon={
                              method ? (
                                <Box component="span" sx={{ display: 'inline-flex', ml: 0.5 }}>
                                  <AppIcon iconKey={method.icon} size={14} color={method.color} />
                                </Box>
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </Box>
                  )}
                >
                  {paymentMethods.map((method) => (
                    <MenuItem key={method.id} value={method.id}>
                      <Checkbox
                        size="small"
                        checked={filters.paymentMethodIds.includes(method.id)}
                      />
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <AppIcon iconKey={method.icon} size={18} color={method.color} />
                        <span>{method.name}</span>
                      </Stack>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={controlSx}>
                <InputLabel id="expense-analysis-filter-label">Analysis</InputLabel>
                <Select
                  labelId="expense-analysis-filter-label"
                  label="Analysis"
                  value={filters.analysis}
                  onChange={(event: SelectChangeEvent) =>
                    onAnalysisChange(event.target.value as AnalysisFilterOption)
                  }
                >
                  {ANALYSIS_FILTER_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                label="Min price"
                type="number"
                size="small"
                value={filters.minAmount}
                onChange={(event) => onPriceRangeChange(event.target.value, filters.maxAmount)}
                slotProps={{
                  htmlInput: { min: 0, inputMode: 'decimal', 'aria-label': 'Minimum price' },
                }}
                sx={{ minWidth: { xs: '100%', sm: 140 }, flex: { md: '1 1 140px' } }}
              />
              <TextField
                label="Max price"
                type="number"
                size="small"
                value={filters.maxAmount}
                onChange={(event) => onPriceRangeChange(filters.minAmount, event.target.value)}
                slotProps={{
                  htmlInput: { min: 0, inputMode: 'decimal', 'aria-label': 'Maximum price' },
                }}
                sx={{ minWidth: { xs: '100%', sm: 140 }, flex: { md: '1 1 140px' } }}
              />
            </Stack>
          </LocalizationProvider>
        </Collapse>

        {activeFilterCount > 0 ? (
          <>
            <Divider />
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
            >
              <Typography variant="body2" color="text.secondary">
                Active filters:
              </Typography>
              {filters.search.trim().length > 0 ? (
                <Chip
                  size="small"
                  label={`Search: ${filters.search.trim()}`}
                  onDelete={() => onSearchChange('')}
                />
              ) : null}
              {filters.datePreset !== 'all' ? (
                <Chip
                  size="small"
                  label={dateChipLabel(filters)}
                  onDelete={() => onDatePresetChange('all')}
                />
              ) : null}
              {filters.categoryIds.map((id) => (
                <Chip
                  key={`cat-${id}`}
                  size="small"
                  label={categoryMap.get(id)?.name ?? 'Category'}
                  onDelete={() => removeCategory(id)}
                />
              ))}
              {filters.paymentMethodIds.map((id) => (
                <Chip
                  key={`pay-${id}`}
                  size="small"
                  label={paymentMethodMap.get(id)?.name ?? 'Payment method'}
                  onDelete={() => removePayment(id)}
                />
              ))}
              {hasPriceFilter ? (
                <Chip
                  size="small"
                  label={priceChipLabel(filters)}
                  onDelete={() => onPriceRangeChange('', '')}
                />
              ) : null}
              {filters.analysis !== 'all' ? (
                <Chip
                  size="small"
                  label={
                    ANALYSIS_FILTER_OPTIONS.find((option) => option.value === filters.analysis)
                      ?.label ?? 'Analysis'
                  }
                  onDelete={() => onAnalysisChange('all')}
                />
              ) : null}
              <Button size="small" color="inherit" onClick={onClearAll}>
                Clear all
              </Button>
            </Stack>
          </>
        ) : null}
      </Stack>
    </Paper>
  );
}

export default ExpenseFilterBar;
