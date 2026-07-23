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
import CategoryIcon from '@mui/icons-material/Category';
import { PageContainer } from '@/components/layout/PageContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { AppIcon } from '@/components/common/AppIcon';
import { useSnackbar } from '@/app/providers/SnackbarProvider';
import { useRepositories } from '@/hooks/useRepositories';
import { CategoryFormDialog } from '../components/CategoryFormDialog';
import { useCategories, useDeleteCategory } from '../hooks/useCategories';
import type { Category } from '@/models/category';

type SortOption = 'name-asc' | 'name-desc' | 'newest' | 'oldest';

interface DialogState {
  open: boolean;
  mode: 'add' | 'edit';
  initial?: Category;
}

const CLOSED_DIALOG: DialogState = { open: false, mode: 'add' };

function sortCategories(items: Category[], sortBy: SortOption): Category[] {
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

export function CategoriesPage() {
  const { expenses } = useRepositories();
  const { notify } = useSnackbar();
  const { data, isLoading, isError, error, refetch } = useCategories();
  const deleteCategory = useDeleteCategory();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');
  const [dialog, setDialog] = useState<DialogState>(CLOSED_DIALOG);
  const [confirmTarget, setConfirmTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = data ?? [];

  const visible = useMemo(() => {
    const all = data ?? [];
    const term = search.trim().toLowerCase();
    const filtered =
      term.length === 0
        ? all
        : all.filter((category) => category.name.toLowerCase().includes(term));
    return sortCategories(filtered, sortBy);
  }, [data, search, sortBy]);

  const openAdd = () => setDialog({ open: true, mode: 'add' });
  const openEdit = (category: Category) =>
    setDialog({ open: true, mode: 'edit', initial: category });
  const closeDialog = () => setDialog(CLOSED_DIALOG);

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      const count = await expenses.countByCategory(confirmTarget.id);
      if (count > 0) {
        notify({
          message: `Can't delete — ${count} expense(s) use this category. Reassign or remove them first.`,
          severity: 'error',
        });
        return;
      }
      await deleteCategory.mutateAsync(confirmTarget.id);
      notify({ message: 'Category deleted', severity: 'success' });
    } catch (err) {
      notify({
        message: err instanceof Error ? err.message : 'Could not delete category',
        severity: 'error',
      });
    } finally {
      setDeleting(false);
      setConfirmTarget(null);
    }
  };

  const addButton = (
    <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
      Add Category
    </Button>
  );

  return (
    <PageContainer
      title="Categories"
      subtitle="Organise expenses into meaningful groups"
      actions={addButton}
    >
      {isLoading ? (
        <LoadingState label="Loading categories…" />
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
              placeholder="Search categories"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              size="small"
              fullWidth
              slotProps={{
                htmlInput: { 'aria-label': 'Search categories' },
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
              <InputLabel id="category-sort-label">Sort by</InputLabel>
              <Select
                labelId="category-sort-label"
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
              icon={<CategoryIcon sx={{ fontSize: 40 }} />}
              title={categories.length === 0 ? 'No categories yet' : 'No categories match your search'}
              description={
                categories.length === 0
                  ? 'Create your first category to start organising expenses.'
                  : 'Try a different search term.'
              }
              action={categories.length === 0 ? addButton : undefined}
            />
          ) : (
            <Grid container spacing={2}>
              {visible.map((category) => (
                <Grid key={category.id} size={{ xs: 12, sm: 6, md: 4 }}>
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
                            color: category.color,
                            bgcolor: `${category.color}1A`,
                          }}
                        >
                          <AppIcon iconKey={category.icon} size={22} color={category.color} />
                        </Box>
                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                          <Typography variant="subtitle1" noWrap title={category.name}>
                            {category.name}
                          </Typography>
                          {category.isDefault ? (
                            <Chip label="Default" size="small" sx={{ mt: 0.5 }} />
                          ) : null}
                        </Box>
                        <Tooltip title="Edit">
                          <IconButton
                            aria-label={`Edit ${category.name}`}
                            onClick={() => openEdit(category)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            aria-label={`Delete ${category.name}`}
                            color="error"
                            onClick={() => setConfirmTarget(category)}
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

      <CategoryFormDialog
        open={dialog.open}
        mode={dialog.mode}
        initial={dialog.initial}
        onClose={closeDialog}
      />

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Delete category"
        message={
          confirmTarget
            ? `Delete "${confirmTarget.name}"? This can't be undone.`
            : ''
        }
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

export default CategoriesPage;
