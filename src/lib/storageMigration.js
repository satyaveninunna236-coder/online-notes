import {
  NOTES_STORAGE_KEY,
  STORAGE_ENCODING_VERSION,
  decodeStorageJson,
  encodeNoteForStorage,
  isEncodedStorageString,
  needsNoteStorageEncoding,
  readNotesBackup,
  writeNotesBackup,
} from './storageCrypto.js';

export async function migrateNotesStorage(database) {
  const migrationDone = await database.settings.get('migrationDone');
  const existingDbCount = await database.notes.count();
  const backupNotes = readNotesBackup();

  const shouldImportBackup =
    !migrationDone ||
    !migrationDone.value ||
    (existingDbCount === 0 && backupNotes.length > 0);

  if (shouldImportBackup) {
    if (backupNotes.length > 0) {
      const baseTime = Date.now();
      const migratedNotes = backupNotes.map((note, index) =>
        encodeNoteForStorage({
          ...note,
          id: note.id ?? baseTime + index,
          createdAt: note.createdAt || note.timestamp || new Date(),
          updatedAt: note.updatedAt || note.lastEditedAt || new Date(),
          syncStatus: note.syncStatus || 'pending',
          deleted: Boolean(note.deleted),
          deviceId: note.deviceId || 'local',
          version: note.version || 1,
        })
      );

      await database.notes.bulkPut(migratedNotes);
    }

    if (typeof localStorage !== 'undefined') {
      const storedDarkMode = localStorage.getItem('darkMode');
      if (storedDarkMode) {
        await database.settings.put({ key: 'darkMode', value: storedDarkMode === 'true' });
      }

      const storedActiveNote = localStorage.getItem('activeNote');
      if (storedActiveNote) {
        const parsedId = parseInt(storedActiveNote, 10);
        if (!Number.isNaN(parsedId)) {
          await database.settings.put({ key: 'activeNote', value: parsedId });
        }
      }
    }

    await database.settings.put({ key: 'migrationDone', value: true });
  }

  // Convert legacy plain-JSON localStorage notes into encoded format immediately
  if (typeof localStorage !== 'undefined') {
    const rawBackup = localStorage.getItem(NOTES_STORAGE_KEY);
    if (rawBackup && !isEncodedStorageString(rawBackup)) {
      const parsedBackup = decodeStorageJson(rawBackup, null);
      if (Array.isArray(parsedBackup)) {
        writeNotesBackup(parsedBackup);
      }
    }
  }

  // Convert existing production IndexedDB note rows (active, soft-deleted, and locked titles)
  const encodingSetting = await database.settings.get('storageEncodingVersion');
  if (!encodingSetting || encodingSetting.value !== STORAGE_ENCODING_VERSION) {
    const encodePendingRows = async () => {
      const allRows = await database.notes.toArray();
      const rowsToUpdate = allRows
        .filter(needsNoteStorageEncoding)
        .map(encodeNoteForStorage);

      if (rowsToUpdate.length > 0) {
        await database.notes.bulkPut(rowsToUpdate);
      }

      await database.settings.put({
        key: 'storageEncodingVersion',
        value: STORAGE_ENCODING_VERSION,
      });
    };

    if (typeof database.transaction === 'function') {
      await database.transaction('rw', database.notes, database.settings, encodePendingRows);
    } else {
      await encodePendingRows();
    }
  }
}
