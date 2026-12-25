import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, CardContent, CardHeader, Stack, Typography } from '@mui/material';
import { apiRequest, apiUrl } from '@/repositories/http/client';
import { buildBackupData, downloadTextFile } from '@/services/exportService';
import { createDexieRepositories } from '@/repositories';
import { db } from '@/storage/db';

interface BackupStatus {
  last_success: string | null;
  last_error: string | null;
}

export function CloudStorageCard() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ['cloud-backup-status'],
    queryFn: async () => {
      const data = await apiRequest<BackupStatus>('backups/status');
      return {
        ...data,
        overdue:
          !!data.last_success && Date.now() - Date.parse(data.last_success) > 48 * 60 * 60 * 1000,
      };
    },
    enabled: !!apiUrl,
    refetchInterval: 60_000,
  });
  async function runBackup() {
    setBusy(true);
    setMessage(null);
    try {
      await apiRequest('backups', 'POST');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Backup failed.');
    } finally {
      setBusy(false);
      await client.invalidateQueries({ queryKey: ['cloud-backup-status'] });
    }
  }
  async function downloadBrowserBackup() {
    setBusy(true);
    setMessage(null);
    try {
      const data = await buildBackupData(createDexieRepositories(db));
      downloadTextFile(
        `expense-tracker-browser-backup-${Date.now()}.json`,
        'application/json',
        JSON.stringify(data, null, 2),
      );
    } catch {
      setMessage('Could not read browser data.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader title="Data storage & backups" />
      <CardContent>
        <Stack spacing={2}>
          {!apiUrl ? (
            <Alert severity="warning">
              Your records are stored only in this browser. Cloud storage has not been configured.
              Export a JSON backup to keep a separate copy.
            </Alert>
          ) : (
            <>
              <Typography>
                Expenses are saved to your cloud database. Saving requires an internet connection.
              </Typography>
              {status.isPending && <Typography>Checking backup status…</Typography>}
              {status.isError && (
                <Alert severity="error">
                  Could not check backups. Your backup status is unknown.
                </Alert>
              )}
              {status.data && (
                <>
                  <Typography>
                    Last successful GitHub backup:{' '}
                    {status.data.last_success
                      ? new Date(status.data.last_success).toLocaleString()
                      : 'None yet'}
                  </Typography>
                  {status.data.last_error && (
                    <Alert severity="error">{status.data.last_error}</Alert>
                  )}
                  {!status.data.last_success && (
                    <Alert severity="warning">
                      Run your first backup after configuring the private GitHub repository.
                    </Alert>
                  )}
                  {status.data.overdue && (
                    <Alert severity="warning">
                      Backups are overdue. Check the backup configuration.
                    </Alert>
                  )}
                </>
              )}
              <Button variant="outlined" disabled={busy} onClick={() => void runBackup()}>
                Back up to GitHub now
              </Button>
              <Typography variant="body2">
                Moving existing browser records? Download them below, then use JSON restore. Restore
                replaces the records in your cloud database.
              </Typography>
              <Button disabled={busy} onClick={() => void downloadBrowserBackup()}>
                Download existing browser backup
              </Button>
            </>
          )}
          {message && <Alert severity="error">{message}</Alert>}
        </Stack>
      </CardContent>
    </Card>
  );
}
