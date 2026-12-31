import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import {
  decodeNoteFromStorage,
  encodeNoteChanges,
  encodeNoteForStorage,
  readNotesBackup,
  writeNotesBackup,
} from '../lib/storageCrypto';
import { migrateNotesStorage } from '../lib/storageMigration';

export function useNotesDb() {
  const [isMigrating, setIsMigrating] = useState(true);

  // Retrieve notes (excluding deleted ones for now, but keeping them in DB for sync)
  const notes = useLiveQuery(
    async () => {
      const allNotes = await db.notes.filter(note => !note.deleted).toArray();
      // Decode at rest fields and sort newest to oldest, with pinned at the top
      return allNotes.map(decodeNoteFromStorage).sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;

        const getNoteTime = (note) => {
          const dateVal = note.updatedAt || note.lastEditedAt || note.timestamp || note.createdAt || note.id;
          if (!dateVal) return 0;
          const time = new Date(dateVal).getTime();
          return isNaN(time) ? 0 : time;
        };

        return getNoteTime(b) - getNoteTime(a);
      });
    },
    []
  );

  // Active Note State
  const activeNoteItem = useLiveQuery(() => db.settings.get('activeNote'));
  const [activeNoteState, setActiveNoteState] = useState(null);

  useEffect(() => {
    if (activeNoteItem !== undefined && activeNoteItem !== null && activeNoteItem.value !== undefined) {
      setActiveNoteState(activeNoteItem.value);
    }
  }, [activeNoteItem]);

  // Dark Mode State (used in /notes workspace; public pages stay light without a toggle)
  const darkModeItem = useLiveQuery(() => db.settings.get('darkMode'));
  const darkMode = darkModeItem ? darkModeItem.value : false;

  // Migrate legacy localStorage notes and upgrade unencoded IndexedDB rows
  useEffect(() => {
    const migrateData = async () => {
      try {
        await migrateNotesStorage(db);
        setIsMigrating(false);
      } catch (err) {
        console.error("Migration failed:", err);
        setIsMigrating(false); // don't block app load
      }
    };

    migrateData();
  }, []);

  // Synchronize encoded notes backup to localStorage whenever notes change
  useEffect(() => {
    if (notes && !isMigrating) {
      if (!writeNotesBackup(notes)) {
        console.warn('Failed to sync notes to localStorage');
      }
    }
  }, [notes, isMigrating]);

  // Synchronize activeNote to localStorage
  useEffect(() => {
    if (activeNoteState !== null && activeNoteState !== undefined) {
      localStorage.setItem('activeNote', String(activeNoteState));
    } else {
      localStorage.removeItem('activeNote');
    }
  }, [activeNoteState]);

  // Synchronize darkMode to localStorage and documentElement inside /notes
  useEffect(() => {
    try {
      localStorage.setItem('darkMode', String(darkMode));
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', Boolean(darkMode));
    }
  }, [darkMode]);

  const addNote = async (noteData) => {
    const now = new Date();
    const newNote = {
      ...noteData,
      createdAt: noteData.createdAt || now,
      updatedAt: noteData.updatedAt || now,
      syncStatus: 'pending',
      deleted: false,
      deviceId: 'local',
      version: 1
    };
    const id = await db.notes.add(encodeNoteForStorage(newNote));
    // Instant encoded localStorage backup
    const backupNote = decodeNoteFromStorage({ ...newNote, id: newNote.id ?? id });
    const current = readNotesBackup();
    writeNotesBackup([backupNote, ...current]);
    return id;
  };

  const updateNote = async (id, changes) => {
    const updatedAt = new Date();
    const encodedChanges = encodeNoteChanges(changes);
    const res = await db.notes.update(id, {
      ...encodedChanges,
      updatedAt,
      syncStatus: 'pending',
      version: changes.version ? changes.version + 1 : 1
    });
    // Instant encoded localStorage backup
    const decodedChanges = decodeNoteFromStorage(changes);
    const current = readNotesBackup();
    const updated = current.map(n =>
      Number(n.id) === Number(id) ? { ...n, ...decodedChanges, updatedAt } : n
    );
    writeNotesBackup(updated);
    return res;
  };

  const deleteNote = async (id) => {
    // Soft delete for sync purposes
    const res = await db.notes.update(id, {
      deleted: true,
      updatedAt: new Date(),
      syncStatus: 'pending'
    });
    // Instant encoded localStorage backup
    const current = readNotesBackup();
    const updated = current.filter(n => Number(n.id) !== Number(id));
    writeNotesBackup(updated);
    return res;
  };

  const togglePin = async (id) => {
    const note = await db.notes.get(id);
    if (note) {
      const nextPinned = !note.isPinned;
      const updatedAt = new Date();
      const res = await db.notes.update(id, {
        isPinned: nextPinned,
        updatedAt,
        syncStatus: 'pending'
      });
      const current = readNotesBackup();
      const updated = current.map(n =>
        Number(n.id) === Number(id) ? { ...n, isPinned: nextPinned, updatedAt } : n
      );
      writeNotesBackup(updated);
      return res;
    }
  };

  const setActiveNote = async (id) => {
    const val = (id !== null && id !== undefined) ? Number(id) : null;
    setActiveNoteState(val);
    if (val !== null) {
      await db.settings.put({ key: 'activeNote', value: val });
      localStorage.setItem('activeNote', String(val));
    } else {
      await db.settings.put({ key: 'activeNote', value: null });
      localStorage.removeItem('activeNote');
    }
  };
  
  const setDarkMode = async (isDark) => {
    await db.settings.put({ key: 'darkMode', value: Boolean(isDark) });
    try {
      localStorage.setItem('darkMode', String(Boolean(isDark)));
    } catch {
      // Ignore storage errors
    }
  };

  return {
    notes: notes || [],
    isMigrating,
    addNote,
    updateNote,
    deleteNote,
    togglePin,
    activeNote: activeNoteState,
    setActiveNote,
    darkMode,
    setDarkMode
  };
}
