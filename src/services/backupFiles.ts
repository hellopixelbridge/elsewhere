import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { deleteAsync, EncodingType, StorageAccessFramework } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { backupByteLength, MAX_BACKUP_BYTES } from '../domain/backup';

export type BackupFileResult = 'saved' | 'shared' | 'download-requested' | 'canceled';

export class BackupFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFileError';
  }
}

function assertTextSize(contents: string) {
  if (contents.length > MAX_BACKUP_BYTES || backupByteLength(contents) > MAX_BACKUP_BYTES) {
    throw new BackupFileError('Choose an Elsewhere backup smaller than 5 MB.');
  }
}

function assertFilename(filename: string) {
  if (!/^elsewhere-[a-z0-9][a-z0-9._-]{0,110}\.json$/i.test(filename)) {
    throw new BackupFileError('The backup filename could not be prepared. Please try again.');
  }
}

function removeTemporaryFile(file: File | undefined) {
  try { if (file?.exists) file.delete(); } catch { /* The system may already have cleared its cache. */ }
}

/** Read only the app-owned cache copy, never the user's original document. */
export async function chooseBackupFile(): Promise<string | null> {
  let copy: File | undefined;
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', 'application/octet-stream'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    if (!asset) throw new BackupFileError('Choose one Elsewhere backup file.');
    // Expo supplied this local cache copy because copyToCacheDirectory is true.
    // Expo Go may scope its filesystem and picker cache roots differently, so
    // do not assume they have the same prefix. Never follow a remote URI.
    if (!asset.uri.startsWith('file://')) {
      throw new BackupFileError('This file could not be opened safely. Save a local copy and try again.');
    }
    copy = new File(asset.uri);
    if (!copy.exists) throw new BackupFileError('This backup is no longer available. Choose the file again.');
    const size = copy.size;
    if (!Number.isFinite(size) || size <= 0) throw new BackupFileError('Choose a non-empty Elsewhere backup file.');
    if ((asset.size !== undefined && asset.size > MAX_BACKUP_BYTES) || size > MAX_BACKUP_BYTES) {
      throw new BackupFileError('Choose an Elsewhere backup smaller than 5 MB.');
    }
    const contents = await copy.text();
    assertTextSize(contents);
    return contents;
  } catch (error) {
    if (error instanceof BackupFileError) throw error;
    throw new BackupFileError('The backup could not be read. Save a local copy and try again.');
  } finally {
    removeTemporaryFile(copy);
  }
}

/** Android saves directly to a chosen folder. iOS opens its system share sheet. */
export async function shareBackupFile(contents: string, filename: string): Promise<BackupFileResult> {
  let temporary: File | undefined;
  try {
    assertFilename(filename);
    assertTextSize(contents);
    if (Platform.OS === 'android') {
      const permission = await StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted) return 'canceled';
      // SAF creates a new document, using the MIME type to add its extension.
      // A new export cannot overwrite an existing backup with the same name.
      const created = await StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        filename.replace(/\.json$/i, ''),
        'application/json',
      );
      if (!created.startsWith('content://') || created === permission.directoryUri) {
        throw new BackupFileError('The backup file could not be created in that folder. Try another folder.');
      }
      try {
        await StorageAccessFramework.writeAsStringAsync(created, contents, { encoding: EncodingType.UTF8 });
      } catch {
        // Only remove the new, incomplete document created by this operation.
        // Existing backups and all current app data stay untouched.
        try { await deleteAsync(created, { idempotent: true }); } catch { /* The provider may be unavailable. */ }
        throw new BackupFileError('The backup could not be saved. Please choose another folder and try again.');
      }
      return 'saved';
    }
    if (!(await Sharing.isAvailableAsync())) {
      throw new BackupFileError('File sharing is unavailable on this device. Please try another device.');
    }
    temporary = new File(Paths.cache, filename);
    temporary.create({ overwrite: true });
    temporary.write(contents, { encoding: 'utf8' });
    await Sharing.shareAsync(temporary.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Save your Elsewhere backup',
    });
    // iOS reports sheet completion for both saving and cancellation.
    return 'shared';
  } catch (error) {
    if (error instanceof BackupFileError) throw error;
    throw new BackupFileError('Your backup could not be exported. Please try again.');
  } finally {
    // iOS resolves on UIActivityViewController completion. Android never shares
    // a temporary URI, avoiding deletion before another app reads the file.
    removeTemporaryFile(temporary);
  }
}
