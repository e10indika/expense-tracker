import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormHelperText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { ColorPicker } from '@/components/common/ColorPicker';
import { IconPicker } from '@/components/common/IconPicker';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useCreatePaymentMethod, useUpdatePaymentMethod } from '../hooks/usePaymentMethods';
import { paymentMethodInputSchema } from '@/models/paymentMethod';
import type { PaymentMethod, PaymentMethodInput } from '@/models/paymentMethod';
import { PAYMENT_ICON_KEYS } from '@/constants/icons';
import { DuplicateError } from '@/utils/errors';

interface PaymentMethodFormDialogProps {
  open: boolean;
  mode: 'add' | 'edit';
  initial?: PaymentMethod;
  onClose: () => void;
}

const emptyDefaults: PaymentMethodInput = {
  name: '',
  icon: PAYMENT_ICON_KEYS[0],
  color: undefined,
};

const toDefaults = (initial?: PaymentMethod): PaymentMethodInput =>
  initial
    ? { name: initial.name, icon: initial.icon, color: initial.color }
    : emptyDefaults;

export function PaymentMethodFormDialog({
  open,
  mode,
  initial,
  onClose,
}: PaymentMethodFormDialogProps) {
  const { notify } = useSnackbar();
  const createPaymentMethod = useCreatePaymentMethod();
  const updatePaymentMethod = useUpdatePaymentMethod();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PaymentMethodInput>({
    resolver: zodResolver(paymentMethodInputSchema),
    defaultValues: toDefaults(initial),
  });

  useEffect(() => {
    if (open) {
      reset(toDefaults(initial));
    }
  }, [open, initial, reset]);

  const pending = createPaymentMethod.isPending || updatePaymentMethod.isPending;

  const onSubmit: SubmitHandler<PaymentMethodInput> = async (values) => {
    try {
      if (mode === 'edit' && initial) {
        await updatePaymentMethod.mutateAsync({ id: initial.id, patch: values });
        notify({ message: 'Payment method updated', severity: 'success' });
      } else {
        await createPaymentMethod.mutateAsync(values);
        notify({ message: 'Payment method created', severity: 'success' });
      }
      onClose();
    } catch (error) {
      if (error instanceof DuplicateError) {
        setError('name', { message: 'A payment method with this name already exists' });
        return;
      }
      notify({
        message: error instanceof Error ? error.message : 'Could not save payment method',
        severity: 'error',
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{mode === 'add' ? 'Add Payment Method' : 'Edit Payment Method'}</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Name"
              fullWidth
              autoFocus
              error={Boolean(errors.name)}
              helperText={errors.name?.message ?? ' '}
              {...register('name')}
            />
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Icon
              </Typography>
              <Controller
                name="icon"
                control={control}
                render={({ field }) => (
                  <IconPicker value={field.value} onChange={field.onChange} keys={PAYMENT_ICON_KEYS} />
                )}
              />
              {errors.icon ? <FormHelperText error>Choose an icon</FormHelperText> : null}
            </Box>
            <Box>
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
              >
                <Typography variant="subtitle2">Colour (optional)</Typography>
                <Controller
                  name="color"
                  control={control}
                  render={({ field }) =>
                    field.value ? (
                      <Button size="small" color="inherit" onClick={() => field.onChange(undefined)}>
                        Clear
                      </Button>
                    ) : (
                      <span />
                    )
                  }
                />
              </Stack>
              <Controller
                name="color"
                control={control}
                render={({ field }) => (
                  <ColorPicker value={field.value ?? ''} onChange={field.onChange} />
                )}
              />
              {errors.color ? (
                <FormHelperText error>Choose a valid colour</FormHelperText>
              ) : null}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} color="inherit" disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {mode === 'add' ? 'Add Payment Method' : 'Save Changes'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default PaymentMethodFormDialog;
