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
import { useCreateCategory, useUpdateCategory } from '../hooks/useCategories';
import { categoryInputSchema } from '@/models/category';
import type { Category, CategoryInput } from '@/models/category';
import { DEFAULT_COLOR_PALETTE } from '@/constants/colors';
import { CATEGORY_ICON_KEYS } from '@/constants/icons';
import { DuplicateError } from '@/utils/errors';

interface CategoryFormDialogProps {
  open: boolean;
  mode: 'add' | 'edit';
  initial?: Category;
  onClose: () => void;
}

const emptyDefaults: CategoryInput = {
  name: '',
  color: DEFAULT_COLOR_PALETTE[0],
  icon: CATEGORY_ICON_KEYS[0],
};

const toDefaults = (initial?: Category): CategoryInput =>
  initial
    ? { name: initial.name, color: initial.color, icon: initial.icon }
    : emptyDefaults;

export function CategoryFormDialog({ open, mode, initial, onClose }: CategoryFormDialogProps) {
  const { notify } = useSnackbar();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: toDefaults(initial),
  });

  useEffect(() => {
    if (open) {
      reset(toDefaults(initial));
    }
  }, [open, initial, reset]);

  const pending = createCategory.isPending || updateCategory.isPending;

  const onSubmit: SubmitHandler<CategoryInput> = async (values) => {
    try {
      if (mode === 'edit' && initial) {
        await updateCategory.mutateAsync({ id: initial.id, patch: values });
        notify({ message: 'Category updated', severity: 'success' });
      } else {
        await createCategory.mutateAsync(values);
        notify({ message: 'Category created', severity: 'success' });
      }
      onClose();
    } catch (error) {
      if (error instanceof DuplicateError) {
        setError('name', { message: 'A category with this name already exists' });
        return;
      }
      notify({
        message: error instanceof Error ? error.message : 'Could not save category',
        severity: 'error',
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{mode === 'add' ? 'Add Category' : 'Edit Category'}</DialogTitle>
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
                Colour
              </Typography>
              <Controller
                name="color"
                control={control}
                render={({ field }) => (
                  <ColorPicker value={field.value} onChange={field.onChange} />
                )}
              />
              {errors.color ? (
                <FormHelperText error>Choose a valid colour</FormHelperText>
              ) : null}
            </Box>
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Icon
              </Typography>
              <Controller
                name="icon"
                control={control}
                render={({ field }) => (
                  <IconPicker value={field.value} onChange={field.onChange} />
                )}
              />
              {errors.icon ? <FormHelperText error>Choose an icon</FormHelperText> : null}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} color="inherit" disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {mode === 'add' ? 'Add Category' : 'Save Changes'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default CategoryFormDialog;
