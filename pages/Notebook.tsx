import React, { useState, useEffect, useRef } from 'react';
import { Folder, Note } from '../types';
import { getUserFolders, saveUserFolders } from '../services/authService';
import { useAppContext } from '../App';
import {
  FolderPlus,
  FilePlus,
  Save,
  Trash2,
  Folder as FolderIcon,
  FileText,
  Edit3,
  Image as ImageIcon,
  Bold,
  Italic,
  List,
  Heading,
  Type,
  Underline,
  Menu,
  Cloud,
  CloudOff,
  ArrowLeft,
  X,
  Check,
} from 'lucide-react';
import DOMPurify from 'dompurify';

export const Notebook: React.FC = () => {
  const { user, language, t } = useAppContext();
  const isHindi = language === 'hi';

  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);

  // Inline folder creation & delete confirmation (no window.prompt / window.confirm)
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);

  // Editor State
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const loadedFolders = getUserFolders();
    setFolders(loadedFolders);
    if (loadedFolders.length > 0) {
      setSelectedFolderId(loadedFolders[0].id);
    }
  }, [user]);

  useEffect(() => {
    if (folders.length > 0) {
      setSaveStatus('saving');
      saveUserFolders(folders);
      const timer = setTimeout(() => setSaveStatus('saved'), 600);
      return () => clearTimeout(timer);
    }
  }, [folders]);

  useEffect(() => {
    if (editMode && editorRef.current) {
      const safeHtml = DOMPurify.sanitize(noteContent);
      if (editorRef.current.innerHTML !== safeHtml) {
        editorRef.current.innerHTML = safeHtml;
      }
    }
  }, [editMode]);

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const newFolder: Folder = {
      id: Date.now().toString(),
      name: trimmed,
      notes: [],
    };
    setFolders((prev) => [...prev, newFolder]);
    setSelectedFolderId(newFolder.id);
    setNewFolderName('');
    setAddingFolder(false);
  };

  const confirmDeleteFolder = (id: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== id));
    if (selectedFolderId === id) {
      setSelectedFolderId(null);
      setSelectedNote(null);
    }
    setConfirmDeleteFolderId(null);
  };

  const createNote = () => {
    let targetFolderId = selectedFolderId;
    let baseFolders = folders;

    if (!targetFolderId) {
      const defaultFolder: Folder = {
        id: 'default-' + Date.now(),
        name: isHindi ? 'मेरे NCERT नोट्स' : 'My Study Notes',
        notes: [],
      };
      baseFolders = [...folders, defaultFolder];
      targetFolderId = defaultFolder.id;
      setSelectedFolderId(targetFolderId);
    }

    const newNote: Note = {
      id: Date.now().toString(),
      title: isHindi ? 'नया नोट' : 'Untitled Note',
      content: '',
      images: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const updatedFolders = baseFolders.map((f) =>
      f.id === targetFolderId ? { ...f, notes: [newNote, ...f.notes] } : f
    );
    setFolders(updatedFolders);
    setSelectedNote(newNote);
    setNoteTitle(newNote.title);
    setNoteContent(newNote.content);
    setEditMode(true);
    setShowMobileSidebar(false);
  };

  const saveNote = () => {
    if (!selectedNote || !selectedFolderId) return;

    const updatedNote: Note = {
      ...selectedNote,
      title: noteTitle.trim() || (isHindi ? 'बिना शीर्षक नोट' : 'Untitled Note'),
      content: DOMPurify.sanitize(noteContent),
      updatedAt: Date.now(),
    };

    const updatedFolders = folders.map((f) =>
      f.id === selectedFolderId
        ? { ...f, notes: f.notes.map((n) => (n.id === updatedNote.id ? updatedNote : n)) }
        : f
    );

    setFolders(updatedFolders);
    setSelectedNote(updatedNote);
    setEditMode(false);
  };

  const confirmDeleteNote = (noteId: string) => {
    if (!selectedFolderId) return;
    const updatedFolders = folders.map((f) =>
      f.id === selectedFolderId
        ? { ...f, notes: f.notes.filter((n) => n.id !== noteId) }
        : f
    );
    setFolders(updatedFolders);
    if (selectedNote?.id === noteId) {
      setSelectedNote(null);
      setEditMode(false);
    }
    setConfirmDeleteNoteId(null);
  };

  const execCommand = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setNoteContent(editorRef.current.innerHTML);
      editorRef.current.focus();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          document.execCommand('insertImage', false, ev.target.result as string);
          if (editorRef.current) setNoteContent(editorRef.current.innerHTML);
        }
      };
      reader.readAsDataURL(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const activeFolder = folders.find((f) => f.id === selectedFolderId);

  return (
    <div className="h-[calc(100dvh-11.5rem)] xl:h-[calc(100dvh-8.5rem)] min-h-[500px] flex gap-4 relative font-sans">
      {/* Mobile Folder Drawer Toggle */}
      <button
        type="button"
        onClick={() => setShowMobileSidebar((prev) => !prev)}
        aria-label={isHindi ? 'फ़ोल्डर सूची खोलें' : 'Toggle folders sidebar'}
        className="md:hidden fixed bottom-20 right-4 z-30 w-12 h-12 rounded-2xl bg-ink text-white shadow-[0_8px_20px_rgba(0,0,0,0.18)] flex items-center justify-center"
      >
        <Menu className="w-5 h-5" aria-hidden="true" />
      </button>

      {/* Sidebar: Folders */}
      <aside
        aria-label={isHindi ? 'नोटबुक फ़ोल्डर' : 'Notebook folders'}
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white shadow-xl transform transition-transform duration-200 md:relative md:translate-x-0 md:shadow-[0_1px_2px_rgba(0,0,0,0.04)] md:border md:border-black/[0.08] md:rounded-2xl flex flex-col ${
          showMobileSidebar ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-black/[0.06] flex justify-between items-center">
          <h1 className="font-semibold text-ink text-base">{t.notebookTitle}</h1>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAddingFolder((prev) => !prev)}
              aria-label={isHindi ? 'नया फ़ोल्डर बनाएं' : 'Create new folder'}
              className="p-2 rounded-xl bg-paper border border-black/[0.08] text-ink hover:bg-black/[0.05] transition-colors"
            >
              <FolderPlus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowMobileSidebar(false)}
              aria-label={t.close}
              className="md:hidden p-2 rounded-xl bg-paper text-slate-700"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {addingFolder && (
          <form onSubmit={handleCreateFolderSubmit} className="p-3 border-b border-black/[0.06] flex gap-1.5">
            <label htmlFor="new-folder-name" className="sr-only">
              {isHindi ? 'फ़ोल्डर का नाम' : 'Folder name'}
            </label>
            <input
              id="new-folder-name"
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={isHindi ? 'फ़ोल्डर का नाम...' : 'Folder name...'}
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-black/15 bg-paper focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              autoFocus
            />
            <button
              type="submit"
              aria-label={t.confirm}
              className="px-3 py-2 rounded-xl bg-ink text-white text-xs font-semibold"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {folders.map((folder) => {
            const isSelected = selectedFolderId === folder.id;
            const confirming = confirmDeleteFolderId === folder.id;
            return (
              <div
                key={folder.id}
                className={`p-3 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                  isSelected ? 'bg-ink text-white' : 'hover:bg-paper text-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolderId(folder.id);
                    setSelectedNote(null);
                    setShowMobileSidebar(false);
                  }}
                  className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                >
                  <FolderIcon
                    className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-600'}`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold truncate text-sm">{folder.name}</span>
                </button>

                {confirming ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => confirmDeleteFolder(folder.id)}
                      aria-label={t.confirm}
                      className="px-2 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold"
                    >
                      {t.delete}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFolderId(null)}
                      aria-label={t.cancel}
                      className="p-1 rounded-lg bg-white/20 text-current"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        isSelected ? 'text-zinc-300' : 'text-slate-600'
                      }`}
                    >
                      {folder.notes.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFolderId(folder.id)}
                      aria-label={`${t.delete} ${folder.name}`}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isSelected
                          ? 'text-zinc-300 hover:bg-white/15 hover:text-white'
                          : 'text-slate-600 hover:bg-red-50 hover:text-red-700'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Note List */}
      <section
        aria-label={isHindi ? 'नोट्स सूची' : 'Notes list'}
        className={`w-full md:w-72 lg:w-80 bg-white rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden ${
          selectedNote ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-black/[0.06] flex justify-between items-center gap-2">
          <div className="min-w-0">
            <h2 className="font-semibold text-ink text-sm truncate">
              {activeFolder?.name || (isHindi ? 'फ़ोल्डर चुनें' : 'Select Folder')}
            </h2>
            <p className="text-xs text-slate-600 font-medium">
              {activeFolder?.notes.length || 0} {t.notebookNotesCount}
            </p>
          </div>
          <button
            type="button"
            onClick={createNote}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] bg-ink text-white hover:bg-black rounded-xl text-xs font-semibold transition-colors shrink-0"
          >
            <FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.notebookNewNote}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-paper/40">
          {(!activeFolder || activeFolder.notes.length === 0) && (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center space-y-3">
              <FileText className="w-8 h-8 text-slate-500" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">{t.notebookEmptyTitle}</p>
              <button
                type="button"
                onClick={createNote}
                className="px-4 py-2.5 rounded-xl bg-ink text-white text-xs font-semibold hover:bg-black"
              >
                {t.notebookEmptyCta}
              </button>
            </div>
          )}

          {activeFolder?.notes.map((note) => {
            const isSelected = selectedNote?.id === note.id;
            const confirming = confirmDeleteNoteId === note.id;
            return (
              <div
                key={note.id}
                className={`p-3.5 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-white border-ink ring-1 ring-ink'
                    : 'bg-white border-black/[0.08] hover:border-black/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNote(note);
                    setNoteTitle(note.title);
                    setNoteContent(note.content);
                    setEditMode(false);
                  }}
                  className="w-full text-left"
                >
                  <h3 className="font-semibold text-sm text-ink line-clamp-1 mb-1">{note.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {note.content.replace(/<[^>]*>?/gm, '') ||
                      (isHindi ? 'खाली नोट...' : 'Empty note...')}
                  </p>
                </button>

                <div className="mt-2.5 pt-2.5 border-t border-black/[0.06] flex justify-between items-center">
                  <span className="text-xs text-slate-600">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                  {confirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => confirmDeleteNote(note.id)}
                        className="px-2 py-1 rounded-lg bg-red-700 text-white text-xs font-semibold"
                      >
                        {t.delete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteNoteId(null)}
                        className="px-2 py-1 rounded-lg bg-paper text-slate-700 text-xs font-semibold"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNoteId(note.id)}
                      aria-label={`${t.delete} ${note.title}`}
                      className="text-slate-600 hover:text-red-700 p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Editor Area */}
      <section
        aria-label={isHindi ? 'नोट संपादक' : 'Note editor'}
        className={`${
          !selectedNote ? 'hidden md:flex' : 'flex'
        } flex-1 bg-white rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex-col overflow-hidden`}
      >
        {selectedNote ? (
          <>
            <div className="p-4 border-b border-black/[0.06] flex flex-col gap-3 bg-white">
              <div className="flex justify-between items-center gap-3 w-full">
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedNote(null)}
                    aria-label={t.back}
                    className="md:hidden p-2 text-ink hover:bg-paper rounded-xl shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {editMode ? (
                    <>
                      <label htmlFor="note-title-input" className="sr-only">
                        {t.notebookTitlePlaceholder}
                      </label>
                      <input
                        id="note-title-input"
                        type="text"
                        value={noteTitle}
                        dir="auto"
                        onChange={(e) => setNoteTitle(e.target.value)}
                        className="font-semibold text-xl text-ink focus:outline-none w-full bg-transparent placeholder:text-slate-500"
                        placeholder={t.notebookTitlePlaceholder}
                      />
                    </>
                  ) : (
                    <h2 className="font-semibold text-xl text-ink truncate">
                      {selectedNote.title}
                    </h2>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-paper px-3 py-1.5 rounded-lg border border-black/[0.06]">
                    {saveStatus === 'saved' ? (
                      <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <CloudOff className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    )}
                    <span>
                      {saveStatus === 'saved'
                        ? t.notebookSaved
                        : isHindi
                        ? 'सहेजा जा रहा है...'
                        : 'Saving...'}
                    </span>
                  </div>

                  {editMode ? (
                    <button
                      type="button"
                      onClick={saveNote}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-ink text-white rounded-xl hover:bg-black text-sm font-semibold transition-colors"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>{t.notebookSave}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-paper border border-black/12 text-ink rounded-xl hover:bg-black/[0.04] text-sm font-semibold transition-colors"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                      <span>{isHindi ? 'संपादित करें' : 'Edit'}</span>
                    </button>
                  )}
                </div>
              </div>

              {editMode && (
                <div
                  role="toolbar"
                  aria-label={isHindi ? 'टेक्स्ट फ़ॉर्मेटिंग' : 'Formatting toolbar'}
                  className="flex flex-wrap items-center gap-1 p-1.5 bg-paper rounded-xl border border-black/[0.08]"
                >
                  <ToolbarButton onClick={() => execCommand('bold')} icon={<Bold className="w-4 h-4" />} title={isHindi ? 'बोल्ड' : 'Bold'} />
                  <ToolbarButton onClick={() => execCommand('italic')} icon={<Italic className="w-4 h-4" />} title={isHindi ? 'इटैलिक' : 'Italic'} />
                  <ToolbarButton onClick={() => execCommand('underline')} icon={<Underline className="w-4 h-4" />} title={isHindi ? 'अंडरलाइन' : 'Underline'} />
                  <div className="w-px h-5 bg-slate-300 mx-1" aria-hidden="true" />
                  <ToolbarButton onClick={() => execCommand('formatBlock', 'H1')} icon={<Heading className="w-4 h-4" />} title={isHindi ? 'शीर्षक 1' : 'Heading 1'} />
                  <ToolbarButton onClick={() => execCommand('formatBlock', 'H2')} icon={<Type className="w-4 h-4" />} title={isHindi ? 'शीर्षक 2' : 'Heading 2'} />
                  <div className="w-px h-5 bg-slate-300 mx-1" aria-hidden="true" />
                  <ToolbarButton onClick={() => execCommand('insertUnorderedList')} icon={<List className="w-4 h-4" />} title={isHindi ? 'सूची' : 'Bullet List'} />
                  <div className="w-px h-5 bg-slate-300 mx-1" aria-hidden="true" />
                  <ToolbarButton
                    onClick={() => fileInputRef.current?.click()}
                    icon={<ImageIcon className="w-4 h-4" />}
                    title={isHindi ? 'चित्र जोड़ें' : 'Insert Image'}
                  />
                  <label htmlFor="notebook-image-upload" className="sr-only">
                    {isHindi ? 'चित्र जोड़ें' : 'Insert Image'}
                  </label>
                  <input
                    id="notebook-image-upload"
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleImageUpload}
                  />
                </div>
              )}
            </div>

            <div className="flex-1 p-5 sm:p-7 overflow-y-auto bg-paper/20">
              {editMode ? (
                <div
                  ref={editorRef}
                  contentEditable
                  role="textbox"
                  aria-multiline="true"
                  aria-label={t.notebookContentPlaceholder}
                  dir="auto"
                  onInput={() => {
                    if (editorRef.current) setNoteContent(editorRef.current.innerHTML);
                  }}
                  className="w-full h-full focus:outline-none prose prose-slate max-w-none text-slate-800 leading-relaxed min-h-[360px] text-base"
                />
              ) : (
                <div
                  className="prose prose-slate max-w-none text-slate-800 leading-relaxed break-words text-base"
                  dir="auto"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(selectedNote.content) }}
                />
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center space-y-4">
            <div
              className="w-14 h-14 rounded-2xl bg-paper border border-black/[0.08] flex items-center justify-center text-ink"
              aria-hidden="true"
            >
              <Edit3 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h2 className="text-lg font-semibold text-ink">{t.notebookEmptyTitle}</h2>
              <p className="text-sm text-slate-600">{t.notebookEmptySub}</p>
            </div>
            <button
              type="button"
              onClick={createNote}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black transition-colors"
            >
              <FilePlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.notebookEmptyCta}</span>
            </button>
          </div>
        )}
      </section>

      {showMobileSidebar && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden backdrop-blur-xs"
          onClick={() => setShowMobileSidebar(false)}
        />
      )}
    </div>
  );
};

const ToolbarButton: React.FC<{ onClick: () => void; icon: React.ReactNode; title: string }> = ({
  onClick,
  icon,
  title,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={title}
    title={title}
    className="p-2 text-slate-700 hover:text-ink hover:bg-white rounded-lg transition-colors"
  >
    {icon}
  </button>
);
