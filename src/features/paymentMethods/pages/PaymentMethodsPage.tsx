import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import PaymentIcon from '@mui/icons-material/Payment';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { AppIcon } from '@/components/common/AppIcon';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useRepositories } from '@/hooks/useRepositories';
import { PaymentMethodFormDialog } from '../components/PaymentMethodFormDialog';
import { usePaymentMethods, useDeletePaymentMethod } from '../hooks/usePaymentMethods';
import type { PaymentMethod } from '@/models/paymentMethod';

type SortOption = 'name-asc' | 'name-desc' | 'newest' | 'oldest';

interface DialogState {
  open: boolean;
  mode: 'add' | 'edit';
  initial?: PaymentMethod;
}

const CLOSED_DIALOG: DialogState = { open: false, mode: 'add' };

function sortMethods(items: PaymentMethod[], sortBy: SortOption): PaymentMethod[] {
  const copy = [...items];
  switch (sortBy) {
    case 'name-asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'name-desc':
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    case 'newest':
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case 'oldest':
      return copy.sort((a, b) => a.createdAt - b.createdAt);
  }
}

export function PaymentMethodsPage() {
  const { expenses } = useRepositories();
  const { notify } = useSnackbar();
  const { data, isLoading, isError, error, refetch } = usePaymentMethods();
  const deletePaymentMethod = useDeletePaymentMethod();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');
  const [dialog, setDialog] = useState<DialogState>(CLOSED_DIALOG);
  const [confirmTarget, setConfirmTarget] = useState<PaymentMethod | null>(null);
  const [deleting, setDeleting] = useState(false);

  const methods = data ?? [];

  const visible = useMemo(() => {
    const all = data ?? [];
    const term = search.trim().toLowerCase();
    const filtered =
      term.length === 0
        ? all
        : all.filter((method) => method.name.toLowerCase().includes(term));
    return sortMethods(filtered, sortBy);
  }, [data, search, sortBy]);

  const openAdd = () => setDialog({ open: true, mode: 'add' });
  const openEdit = (method: PaymentMethod) =>
    setDialog({ open: true, mode: 'edit', initial: method });
  const closeDialog = () => setDialog(CLOSED_DIALOG);

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      const count = await expenses.countByPaymentMethod(confirmTarget.id);
      if (count > 0) {
        notify({
          message: `Can't delete — ${count} expense(s) use this payment method. Reassign or remove them first.`,
          severity: 'error',
        });
        return;
      }
      await deletePaymentMethod.mutateAsync(confirmTarget.id);
      notify({ message: 'Payment method deleted', severity: 'success' });
    } catch (err) {
      notify({
        message: err instanceof Error ? err.message : 'Could not delete payment method',
        severity: 'error',
      });
    } finally {
      setDeleting(false);
      setConfirmTarget(null);
    }
  };

  const addButton = (
    <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
      Add Payment Method
    </Button>
  );

  return (
    <PageContainer
      title="Payment Methods"
      subtitle="Track how each expense was paid"
      actions={addButton}
    >
      {isLoading ? (
        <LoadingState label="Loading payment methods…" />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ mb: 3, alignItems: { sm: 'center' } }}
          >
            <TextField
              placeholder="Search payment methods"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              size="small"
              fullWidth
              slotProps={{
                htmlInput: { 'aria-label': 'Search payment methods' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ maxWidth: { sm: 360 } }}
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="payment-sort-label">Sort by</InputLabel>
              <Select
                labelId="payment-sort-label"
                label="Sort by"
                value={sortBy}
                onChange={(event: SelectChangeEvent) => setSortBy(event.target.value as SortOption)}
              >
                <MenuItem value="name-asc">Name A–Z</MenuItem>
                <MenuItem value="name-desc">Name Z–A</MenuItem>
                <MenuItem value="newest">Newest</MenuItem>
                <MenuItem value="oldest">Oldest</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          {visible.length === 0 ? (
            <EmptyState
              icon={<PaymentIcon sx={{ fontSize: 40 }} />}
              title={
                methods.length === 0
                  ? 'No payment methods yet'
                  : 'No payment methods match your search'
              }
              description={
                methods.length === 0
                  ? 'Create your first payment method to track how expenses were paid.'
                  : 'Try a different search term.'
              }
              action={methods.length === 0 ? addButton : undefined}
            />
          ) : (
            <Grid container spacing={2}>
              {visible.map((method) => (
                <Grid key={method.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Card sx={{ height: '100%' }}>
                    <CardContent>
                      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                        <Box
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 44,
                            height: 44,
                            borderRadius: 2,
                            flexShrink: 0,
                            color: method.color ?? 'text.secondary',
                            bgcolor: method.color ? `${method.color}1A` : 'action.hover',
                          }}
                        >
                          <AppIcon iconKey={method.icon} size={22} color={method.color} />
                        </Box>
                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                          <Typography variant="subtitle1" noWrap title={method.name}>
                            {method.name}
                          </Typography>
                          {method.isDefault ? (
                            <Chip label="Default" size="small" sx={{ mt: 0.5 }} />
                          ) : null}
                        </Box>
                        <Tooltip title="Edit">
                          <IconButton
                            aria-label={`Edit ${method.name}`}
                            onClick={() => openEdit(method)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            aria-label={`Delete ${method.name}`}
                            color="error"
                            onClick={() => setConfirmTarget(method)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </>
      )}

      <PaymentMethodFormDialog
        open={dialog.open}
        mode={dialog.mode}
        initial={dialog.initial}
        onClose={closeDialog}
      />

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Delete payment method"
        message={confirmTarget ? `Delete "${confirmTarget.name}"? This can't be undone.` : ''}
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setConfirmTarget(null);
        }}
      />
    </PageContainer>
  );
}

export default PaymentMethodsPage;
