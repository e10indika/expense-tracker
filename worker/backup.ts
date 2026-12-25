import type { Env } from './types';
import { hash } from './auth';
import { snapshot, snapshotSchema } from './data';

export async function backupToGitHub(env: Env): Promise<void> {
  try {
    if (!env.BACKUP_GITHUB_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(env.BACKUP_REPOSITORY)) {
      throw new Error('Configure the private backup repository and its token.');
    }
    const headers = {
      Authorization: `Bearer ${env.BACKUP_GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'expense-tracker-backup',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const repoUrl = `https://api.github.com/repos/${env.BACKUP_REPOSITORY}`;
    const repo = await fetch(repoUrl, { headers });
    if (!repo.ok || ((await repo.json()) as { private?: boolean }).private !== true) {
      throw new Error(
        'Backup repository must exist, be private, and allow access with the configured token.',
      );
    }
    const data = snapshotSchema.parse(await snapshot(env));
    const digest = await hash(JSON.stringify({ ...data, exportedAt: '' }));
    const previous = await env.DB.prepare(
      'SELECT digest, file_sha FROM backup_status WHERE id = 1',
    ).first<{ digest: string; file_sha: string }>();
    const fileUrl = `${repoUrl}/contents/expense-tracker-backup.json`;
    const existing = await fetch(fileUrl, { headers });
    if (!existing.ok && existing.status !== 404)
      throw new Error('Could not read the backup repository. Check its token.');
    const file = existing.ok ? ((await existing.json()) as { sha: string }) : undefined;
    let fileSha = file?.sha;
    if (previous?.digest !== digest || !file || previous.file_sha !== file.sha) {
      const json = JSON.stringify(data, null, 2);
      const bytes = new TextEncoder().encode(json);
      // Same supported size as restore; fail visibly instead of making an unrestorable backup.
      if (bytes.length > 8 * 1024 * 1024)
        throw new Error(
          'Backup exceeds 8 MB. Export manually and extend the backup/restore limit.',
        );
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const saved = await fetch(fileUrl, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Expense backup ${data.exportedAt}`,
          content: btoa(binary),
          sha: file?.sha,
        }),
      });
      if (!saved.ok)
        throw new Error(
          'GitHub rejected the backup. Check token permissions, expiry, or concurrent changes.',
        );
      fileSha = ((await saved.json()) as { content?: { sha?: string } }).content?.sha;
      if (!fileSha) throw new Error('GitHub did not confirm the backup file.');
    }
    await env.DB.prepare(
      `INSERT INTO backup_status(id, last_success, last_error, digest, file_sha) VALUES(1, ?, NULL, ?, ?)
      ON CONFLICT(id) DO UPDATE SET last_success=excluded.last_success, last_error=NULL, digest=excluded.digest, file_sha=excluded.file_sha`,
    )
      .bind(new Date().toISOString(), digest, fileSha)
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Backup failed.';
    await env.DB.prepare(
      `INSERT INTO backup_status(id, last_error) VALUES(1, ?)
      ON CONFLICT(id) DO UPDATE SET last_error=excluded.last_error`,
    )
      .bind(message)
      .run();
    throw new Error(message, { cause: error });
  }
}
