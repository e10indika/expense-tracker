import type { ReactNode } from 'react';
import { format } from 'date-fns';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/EditOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined';
import { AppIcon } from '@/components/common/AppIcon';
import { useCategoryMap } from '@/features/categories/hooks/useCategories';
import { usePaymentMethodMap } from '@/features/paymentMethods/hooks/usePaymentMethods';
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter';
import { useSettings } from '@/hooks/useSettings';
import { formatDisplayDate } from '@/utils/date';
import { DEFAULT_SETTINGS } from '@/models/settings';
import { isIncludedInAnalysis } from '@/models/expense';
import type { Expense } from '@/models/expense';

interface ExpenseDetailsDialogProps {
  open: boolean;
  expense: Expense | null;
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDuplicate: (expense: Expense) => void;
}

interface DetailRowProps {
  label: string;
  children: ReactNode;
}

function DetailRow({ label, children }: DetailRowProps) {
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ mt: 0.25 }}>{children}</Box>
    </Box>
  );
}

export function ExpenseDetailsDialog({
  open,
  expense,
  onClose,
  onEdit,
  onDuplicate,
}: ExpenseDetailsDialogProps) {
  const categoryMap = useCategoryMap();
  const paymentMethodMap = usePaymentMethodMap();
  const formatAmount = useCurrencyFormatter();
  const { data: settings } = useSettings();
  const dateFormat = settings?.dateFormat ?? DEFAULT_SETTINGS.dateFormat;

  const category = expense ? categoryMap.get(expense.categoryId) : undefined;
  const paymentMethod = expense ? paymentMethodMap.get(expense.paymentMethodId) : undefined;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Expense details</DialogTitle>
      <DialogContent>
        {expense ? (
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <DetailRow label="Item">
              <Typography variant="h6">{expense.item}</Typography>
            </DetailRow>

            <DetailRow label="Amount">
              <Typography variant="h5">{formatAmount(expense.amount)}</Typography>
            </DetailRow>

            {expense.qty !== undefined ? (
              <DetailRow label="Quantity">
                <Typography variant="body1">
                  {expense.unit ? `${expense.qty} ${expense.unit}` : expense.qty}
                </Typography>
              </DetailRow>
            ) : null}

            <DetailRow label="Date">
              <Typography variant="body1">{formatDisplayDate(expense.date, dateFormat)}</Typography>
            </DetailRow>

            <DetailRow label="Category">
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                {category ? (
                  <>
                    <AppIcon iconKey={category.icon} size={20} color={category.color} />
                    <Typography variant="body1" sx={{ color: category.color }}>
                      {category.name}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="body1" color="text.secondary">
                    Unknown category
                  </Typography>
                )}
              </Stack>
            </DetailRow>

            <DetailRow label="Payment method">
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                {paymentMethod ? (
                  <>
                    <AppIcon iconKey={paymentMethod.icon} size={20} color={paymentMethod.color} />
                    <Typography variant="body1">{paymentMethod.name}</Typography>
                  </>
                ) : (
                  <Typography variant="body1" color="text.secondary">
                    Unknown payment method
                  </Typography>
                )}
              </Stack>
            </DetailRow>

            {expense.store ? (
              <DetailRow label="Store">
                <Typography variant="body1">{expense.store}</Typography>
              </DetailRow>
            ) : null}

            {expense.isOneTime ? (
              <DetailRow label="Type">
                <Chip
                  size="small"
                  color="info"
                  variant="outlined"
                  label="One-time — called out separately from regular spending"
                />
              </DetailRow>
            ) : null}

            <DetailRow label="Analysis">
              {isIncludedInAnalysis(expense) ? (
                <Typography variant="body1">Included</Typography>
              ) : (
                <Chip
                  size="small"
                  color="warning"
                  variant="outlined"
                  label="Skipped — not counted in Analytics, Dashboard or Item Grid"
                />
              )}
            </DetailRow>

            {expense.notes ? (
              <DetailRow label="Notes">
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {expense.notes}
                </Typography>
              </DetailRow>
            ) : null}

            <Divider />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
              <DetailRow label="Created">
                <Typography variant="body2" color="text.secondary">
                  {format(new Date(expense.createdAt), 'PPpp')}
                </Typography>
              </DetailRow>
              <DetailRow label="Last updated">
                <Typography variant="body2" color="text.secondary">
                  {format(new Date(expense.updatedAt), 'PPpp')}
                </Typography>
              </DetailRow>
            </Stack>
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
        <Button
          startIcon={<ContentCopyIcon />}
          onClick={() => {
            if (expense) onDuplicate(expense);
          }}
        >
          Duplicate
        </Button>
        <Button
          variant="contained"
          startIcon={<EditIcon />}
          onClick={() => {
            if (expense) onEdit(expense);
          }}
        >
          Edit
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ExpenseDetailsDialog;
