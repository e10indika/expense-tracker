import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import type { ImportSummary } from '@/services/importService';

interface ImportSummaryDialogProps {
  open: boolean;
  summary: ImportSummary | null;
  onClose: () => void;
}

export function ImportSummaryDialog({ open, summary, onClose }: ImportSummaryDialogProps) {
  const isJson = summary?.kind === 'json';
  const title = isJson ? 'Backup restored' : 'Import complete';
  const primaryLabel = isJson ? 'Expenses restored' : 'Expenses imported';
  const categoryLabel = isJson ? 'Categories restored' : 'Categories created';
  const paymentLabel = isJson ? 'Payment methods restored' : 'Payment methods created';

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {summary ? (
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Chip color="success" label={`${primaryLabel}: ${summary.imported}`} />
              {summary.skipped > 0 ? (
                <Chip color="warning" label={`Skipped: ${summary.skipped}`} />
              ) : null}
              {summary.createdCategories > 0 ? (
                <Chip variant="outlined" label={`${categoryLabel}: ${summary.createdCategories}`} />
              ) : null}
              {summary.createdPaymentMethods > 0 ? (
                <Chip
                  variant="outlined"
                  label={`${paymentLabel}: ${summary.createdPaymentMethods}`}
                />
              ) : null}
            </Stack>

            {summary.errors.length > 0 ? (
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Details
                </Typography>
                <Box
                  sx={{
                    maxHeight: 240,
                    overflowY: 'auto',
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                  }}
                >
                  <List dense disablePadding>
                    {summary.errors.map((message, index) => (
                      <ListItem key={index} divider={index < summary.errors.length - 1}>
                        <ListItemText
                          slotProps={{ primary: { variant: 'body2' } }}
                          primary={message}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Everything imported cleanly.
              </Typography>
            )}
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} variant="contained">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ImportSummaryDialog;
