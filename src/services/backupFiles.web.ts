import { MAX_BACKUP_BYTES } from '../domain/backup';

export type BackupFileResult = 'saved' | 'shared' | 'download-requested' | 'canceled';

export class BackupFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFileError';
  }
}

function browserDocument() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new BackupFileError('Open Elsewhere in your browser to use backup files.');
  }
  return document;
}

/** Opens a local picker from the user's click. Nothing is uploaded. */
export function chooseBackupFile(): Promise<string | null> {
  const page = browserDocument();
  return new Promise((resolve, reject) => {
    const input = page.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.multiple = false;
    input.setAttribute('aria-label', 'Choose an Elsewhere backup');
    input.style.position = 'fixed';
    input.style.left = '-10000px';
    input.style.top = '0';
    let handled = false;
    let focusTimer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      input.removeEventListener('change', choose);
      input.removeEventListener('cancel', cancel);
      window.removeEventListener('focus', focus);
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      input.remove();
    };

    const cancel = () => {
      if (handled) return;
      handled = true;
      cleanup();
      resolve(null);
    };

    const choose = () => {
      if (handled) return;
      const file = input.files?.[0];
      if (!file) { cancel(); return; }
      handled = true;
      cleanup();
      if (file.size === 0) { reject(new BackupFileError('Choose a non-empty Elsewhere backup file.')); return; }
      if (file.size > MAX_BACKUP_BYTES) { reject(new BackupFileError('Choose an Elsewhere backup smaller than 5 MB.')); return; }
      void file.text().then(contents => {
        if (new Blob([contents]).size > MAX_BACKUP_BYTES) throw new BackupFileError('Choose an Elsewhere backup smaller than 5 MB.');
        resolve(contents);
      }).catch(error => reject(error instanceof BackupFileError ? error : new BackupFileError('The backup could not be read. Choose the file again.')));
    };

    // Modern browsers emit `cancel`. Focus is a fallback for older pickers;
    // give their change event time to arrive before treating an empty selection
    // as cancellation. Once reading starts, this fallback cannot cancel it.
    const focus = () => {
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => { if (!handled) choose(); }, 1000);
    };

    input.addEventListener('change', choose);
    input.addEventListener('cancel', cancel);
    window.addEventListener('focus', focus);
    page.body.appendChild(input);
    try { input.click(); } catch {
      handled = true;
      cleanup();
      reject(new BackupFileError('The file picker could not open. Please try again.'));
    }
  });
}

/** Starts a local JSON download; no server or Web Share API is involved. */
export async function shareBackupFile(contents: string, filename: string): Promise<BackupFileResult> {
  const page = browserDocument();
  if (!/^elsewhere-[a-z0-9][a-z0-9._-]{0,110}\.json$/i.test(filename)) {
    throw new BackupFileError('The backup filename could not be prepared. Please try again.');
  }
  const blob = new Blob([contents], { type: 'application/json;charset=utf-8' });
  if (blob.size > MAX_BACKUP_BYTES) throw new BackupFileError('This backup is larger than 5 MB and could not be exported.');
  let url: string | undefined;
  let link: HTMLAnchorElement | undefined;
  try {
    url = URL.createObjectURL(blob);
    link = page.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    page.body.appendChild(link);
    link.click();
    // Download consumers may still need the object URL after click returns.
    const downloadUrl = url;
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
    url = undefined;
    return 'download-requested';
  } catch {
    throw new BackupFileError('The download could not start. Please try again.');
  } finally {
    link?.remove();
    if (url !== undefined) URL.revokeObjectURL(url);
  }
}
