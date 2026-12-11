import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, Globe, Lock, Pencil, Plus, RefreshCw, Shield, Trash2, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLive } from '../lib/live.js';
import NotePermissions, { permissionBadge } from '../components/NotePermissions.jsx';

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function previewText(text) {
  const clean = String(text || '').trim();
  if (!clean) return 'Empty note — tap to open';
  return clean.length > 90 ? `${clean.slice(0, 90)}…` : clean;
}

function visibilitySummary(note) {
  if (!note.canManage) return permissionBadge(note.myPermission);
  if (note.defaultPermission === 'private') return permissionBadge('private');
  const overrides = note.permissions?.length || 0;
  const base = permissionBadge(note.defaultPermission);
  if (note.defaultPermission === 'none' && overrides > 0) {
    return { label: `Shared (${overrides})`, cls: 'violet' };
  }
  return overrides > 0 ? { label: `${base.label} · ${overrides} custom`, cls: base.cls } : base;
}

export default function Notes() {
  const { user } = useAuth();
  const [notes, setNotes] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all'); // all | mine | shared
  const [mode, setMode] = useState('list'); // list | create | detail
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [notesRes, membersRes] = await Promise.all([api.get('/notes'), api.get('/members')]);
      setNotes(notesRes.notes || []);
      setMembers(membersRes || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLive(load);

  const commonNote = notes.find((n) => n.isCommon);
  const myNotes = notes.filter((n) => !n.isCommon && n.author.id === user.id);
  const sharedNotes = notes.filter((n) => !n.isCommon && n.author.id !== user.id);

  if (mode === 'create') {
    return (
      <CreateNote
        members={members}
        authorId={user.id}
        onBack={() => setMode('list')}
        onCreated={(created) => {
          load();
          setSelectedId(created.id);
          setMode('detail');
        }}
      />
    );
  }

  if (mode === 'detail' && selectedId) {
    return (
      <NoteDetail
        noteId={selectedId}
        members={members}
        onBack={() => {
          setSelectedId(null);
          setMode('list');
          load();
        }}
        onDeleted={() => {
          setSelectedId(null);
          setMode('list');
          load();
        }}
      />
    );
  }

  const openNote = (id) => {
    setSelectedId(id);
    setMode('detail');
  };

  return (
    <>
      <div className="row between">
        <div>
          <h1>Notepad</h1>
          <p className="muted small">Common room note &amp; permission-controlled notes.</p>
        </div>
        <button className="chip ok" onClick={() => setMode('create')}>
          <Plus size={14} />New note
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading…</p>}

      {!loading && commonNote && (
        <button type="button" className="hero note-hero" onClick={() => openNote(commonNote.id)}>
          <div className="row between" style={{ width: '100%' }}>
            <span className="chip glass"><Globe size={13} /> COMMON NOTE</span>
            <span className="chip glass">
              {commonNote.canEdit ? <Pencil size={12} /> : <Eye size={12} />}
              {commonNote.canEdit ? 'Read & Write' : 'Read Only'}
            </span>
          </div>
          <h2>{commonNote.title}</h2>
          <p className="hero-sub">{previewText(commonNote.content)}</p>
          <span className="hero-sub">
            {commonNote.lastEditedBy ? `Edited by ${commonNote.lastEditedBy.name} · ` : ''}
            {formatTime(commonNote.updatedAt)}
          </span>
        </button>
      )}

      {!loading && !commonNote && (
        <div className="card">
          <div className="row gap">
            <Lock size={16} />
            <b>Common Room Note</b>
          </div>
          <p className="muted small" style={{ margin: '6px 0 0' }}>
            You currently do not have access to the Common Note.
          </p>
        </div>
      )}

      <div className="seg">
        {[
          ['all', `All (${myNotes.length + sharedNotes.length})`],
          ['mine', `My Notes (${myNotes.length})`],
          ['shared', `Shared (${sharedNotes.length})`],
        ].map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {(tab === 'all' || tab === 'mine') && (
        <>
          <div className="row between">
            <h2>My custom notes</h2>
            <span className="muted small">{myNotes.length}</span>
          </div>
          {myNotes.length === 0 ? (
            <div className="card">
              <p className="muted small" style={{ margin: 0 }}>
                No personal notes yet. Tap <b>New note</b> to create one and set who can view or edit it.
              </p>
            </div>
          ) : (
            <div className="list-cards">
              {myNotes.map((n) => {
                const badge = visibilitySummary(n);
                return (
                  <button key={n.id} type="button" className="card note-card" onClick={() => openNote(n.id)}>
                    <div className="row between">
                      <b className="note-title">{n.title}</b>
                      <span className={`chip ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <p className="muted small note-preview">{previewText(n.content)}</p>
                    <div className="row between muted tiny">
                      <span>{n.lastEditedBy ? `Last edited by ${n.lastEditedBy.name}` : 'Author: You'}</span>
                      <span>{formatTime(n.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {(tab === 'all' || tab === 'shared') && (
        <>
          <div className="row between">
            <h2>Shared with me</h2>
            <span className="muted small">{sharedNotes.length}</span>
          </div>
          {sharedNotes.length === 0 ? (
            <div className="card">
              <p className="muted small" style={{ margin: 0 }}>
                No custom notes have been shared with you yet.
              </p>
            </div>
          ) : (
            <div className="list-cards">
              {sharedNotes.map((n) => {
                const badge = permissionBadge(n.myPermission);
                return (
                  <button key={n.id} type="button" className="card note-card" onClick={() => openNote(n.id)}>
                    <div className="row between">
                      <b className="note-title">{n.title}</b>
                      <span className={`chip ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <p className="muted small note-preview">{previewText(n.content)}</p>
                    <div className="row between muted tiny">
                      <span><Users size={11} /> by {n.author.name}</span>
                      <span>{formatTime(n.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

function CreateNote({ members, authorId, onBack, onCreated }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [defaultPermission, setDefaultPermission] = useState('private');
  const [permissions, setPermissions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setError('Please enter a note title');
    setBusy(true);
    setError('');
    try {
      const created = await api.post('/notes', {
        title: title.trim(),
        content,
        defaultPermission,
        permissions: defaultPermission === 'private' ? [] : permissions,
      });
      onCreated(created);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={handleCreate}>
      <button type="button" className="backbtn" onClick={onBack}>
        <ArrowLeft size={18} />Back
      </button>
      <h1>New note</h1>

      <div className="card form">
        <label>
          Title
          <input
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Grocery list, Weekend plan..."
          />
        </label>
        <label>
          Content
          <textarea
            rows={7}
            maxLength={50000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your note here..."
          />
        </label>
      </div>

      <NotePermissions
        isCommon={false}
        members={members}
        authorId={authorId}
        defaultPermission={defaultPermission}
        permissions={permissions}
        onChangeDefault={(next) => {
          setDefaultPermission(next);
          if (next === 'private') setPermissions([]);
        }}
        onChangeUser={setPermissions}
      />

      {error && <p className="error">{error}</p>}
      <button type="submit" className="cta" disabled={busy || !title.trim()}>
        {busy ? 'Creating…' : 'Create note'}
      </button>
    </form>
  );
}

function NoteDetail({ noteId, members, onBack, onDeleted }) {
  const [note, setNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [defaultPermission, setDefaultPermission] = useState('private');
  const [permissions, setPermissions] = useState([]);
  const [showPerms, setShowPerms] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [remoteChanged, setRemoteChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [permSaving, setPermSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [permMsg, setPermMsg] = useState('');
  const [error, setError] = useState('');

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const updatedAtRef = useRef(null);

  const syncFromServer = (n) => {
    setNote(n);
    setTitle(n.title);
    setContent(n.content || '');
    if (n.canManage) {
      setDefaultPermission(n.defaultPermission || 'private');
      setPermissions((n.permissions || []).map((p) => ({ userId: p.userId, permission: p.permission })));
    }
    updatedAtRef.current = n.updatedAt;
    setDirty(false);
    setRemoteChanged(false);
  };

  const fetchNote = useCallback(
    async (force = false) => {
      try {
        const fresh = await api.get(`/notes/${noteId}`);
        setError('');
        if (!force && dirtyRef.current && updatedAtRef.current && fresh.updatedAt !== updatedAtRef.current) {
          setRemoteChanged(true);
          return;
        }
        if (force || !dirtyRef.current) {
          syncFromServer(fresh);
        }
      } catch (e) {
        setError(e.message);
      }
    },
    [noteId]
  );

  useEffect(() => {
    fetchNote(true);
  }, [fetchNote]);

  useLive(
    useCallback(() => {
      fetchNote(false);
    }, [fetchNote])
  );

  const saveContent = async () => {
    if (!note?.canEdit) return;
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const payload = { content };
      if (!note.isCommon || note.canManage) payload.title = title.trim();
      const updated = await api.put(`/notes/${note.id}`, payload);
      syncFromServer(updated);
      setMsg('Saved');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const savePermissions = async () => {
    if (!note?.canManage) return;
    setPermSaving(true);
    setError('');
    setPermMsg('');
    try {
      const updated = await api.put(`/notes/${note.id}/permissions`, {
        defaultPermission,
        permissions: defaultPermission === 'private' ? [] : permissions,
      });
      setNote((prev) => ({
        ...prev,
        defaultPermission: updated.defaultPermission,
        permissions: updated.permissions,
        updatedAt: updated.updatedAt,
      }));
      updatedAtRef.current = updated.updatedAt;
      setDefaultPermission(updated.defaultPermission);
      setPermissions((updated.permissions || []).map((p) => ({ userId: p.userId, permission: p.permission })));
      setPermMsg('Permissions updated');
    } catch (e) {
      setError(e.message);
    } finally {
      setPermSaving(false);
    }
  };

  const removeNote = async () => {
    if (!note?.canDelete) return;
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/notes/${note.id}`);
      onDeleted();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!note) {
    return (
      <>
        <button type="button" className="backbtn" onClick={onBack}>
          <ArrowLeft size={18} />Back
        </button>
        {error ? <p className="error">{error}</p> : <p className="muted">Loading note…</p>}
      </>
    );
  }

  const badge = permissionBadge(note.myPermission);
  const canEditTitle = note.canEdit && (!note.isCommon || note.canManage);

  return (
    <>
      <div className="row between">
        <button type="button" className="backbtn" onClick={onBack}>
          <ArrowLeft size={18} />Back
        </button>
        <div className="row gap">
          {note.canManage && (
            <button
              type="button"
              className={`chip ${showPerms ? 'ok' : 'info'}`}
              onClick={() => {
                setShowPerms((s) => !s);
                setPermMsg('');
              }}
            >
              <Shield size={13} />Permissions
            </button>
          )}
          {note.canDelete && (
            <button type="button" className="iconbtn" aria-label="Delete note" onClick={removeNote}>
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="row between">
        <span className={`chip ${note.isCommon ? 'violet' : badge.cls}`}>
          {note.isCommon ? 'Common Note' : note.canManage ? 'Your note' : `Shared by ${note.author.name}`}
        </span>
        <span className={`chip ${badge.cls}`}>
          {note.canEdit ? <Pencil size={12} /> : <Eye size={12} />}
          {badge.label}
        </span>
      </div>

      {remoteChanged && (
        <button type="button" className="banner" onClick={() => fetchNote(true)}>
          <RefreshCw size={15} />Updated by another user — tap to load latest
        </button>
      )}

      {!note.canEdit && (
        <div className="banner">
          <Eye size={15} />Read Only — you can view this note but cannot edit it.
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {showPerms && note.canManage && (
        <NotePermissions
          isCommon={note.isCommon}
          members={members}
          authorId={note.author.id}
          defaultPermission={defaultPermission}
          permissions={permissions}
          onChangeDefault={(next) => {
            setDefaultPermission(next);
            setPermMsg('');
            if (next === 'private') setPermissions([]);
          }}
          onChangeUser={(next) => {
            setPermissions(next);
            setPermMsg('');
          }}
          onSavePermissions={savePermissions}
          saving={permSaving}
          savedMsg={permMsg}
        />
      )}

      <div className="card form">
        <label>
          Title
          <input
            value={title}
            maxLength={120}
            readOnly={!canEditTitle}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
              setMsg('');
            }}
          />
        </label>
        <label>
          Content
          <textarea
            rows={10}
            maxLength={50000}
            readOnly={!note.canEdit}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setDirty(true);
              setMsg('');
            }}
            placeholder={note.canEdit ? 'Write collaboratively…' : 'Nothing written yet.'}
          />
        </label>
        <div className="row between muted tiny">
          <span>
            Author: {note.author.name}
            {note.lastEditedBy ? ` · Last edited by ${note.lastEditedBy.name}` : ''}
          </span>
          <span>{formatTime(note.updatedAt)}</span>
        </div>
      </div>

      {note.canEdit && (
        <button
          type="button"
          className="cta"
          disabled={saving || !dirty || (canEditTitle && !title.trim())}
          onClick={saveContent}
        >
          {saving ? 'Saving…' : dirty ? 'Save changes' : 'All changes saved'}
        </button>
      )}
      {msg && <p className="small blue center">{msg}</p>}
    </>
  );
}
