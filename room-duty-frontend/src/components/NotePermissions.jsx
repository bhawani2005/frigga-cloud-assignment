import { Eye, Lock, Pencil, ShieldOff } from 'lucide-react';

export const VISIBILITY_OPTIONS = [
  { value: 'private', label: 'Private', desc: 'Only you can view and edit this note.', icon: Lock },
  { value: 'none', label: 'No Access', desc: 'Others cannot view unless granted access below.', icon: ShieldOff },
  { value: 'read_only', label: 'Read Only', desc: 'All users can view, unless overridden below.', icon: Eye },
  { value: 'read_write', label: 'Read and Write', desc: 'All users can view and edit, unless overridden below.', icon: Pencil },
];

const USER_PERM_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'read_only', label: 'Read Only' },
  { value: 'read_write', label: 'Read & Write' },
  { value: 'none', label: 'No Access' },
];

export function permissionBadge(perm) {
  if (perm === 'read_write') return { label: 'Read & Write', cls: 'ok' };
  if (perm === 'read_only') return { label: 'Read Only', cls: 'info' };
  if (perm === 'private') return { label: 'Private', cls: 'muted' };
  return { label: 'No Access', cls: 'warn' };
}

/**
 * Visibility & per-user permission controls for a note author (or admin on the Common Note).
 */
export default function NotePermissions({
  isCommon,
  members,
  authorId,
  defaultPermission,
  permissions,
  onChangeDefault,
  onChangeUser,
  onSavePermissions,
  saving,
  savedMsg,
}) {
  const permMap = new Map(permissions.map((p) => [String(p.userId), p.permission]));
  const otherMembers = members.filter(
    (m) => String(m.id) !== String(authorId) && !(isCommon && m.role === 'admin')
  );

  const setUserPerm = (userId, next) => {
    const filtered = permissions.filter((p) => String(p.userId) !== String(userId));
    if (next === 'default') {
      onChangeUser(filtered);
    } else {
      onChangeUser([...filtered, { userId, permission: next }]);
    }
  };

  return (
    <div className="card form">
      <div className="row between">
        <b>Visibility &amp; Permissions</b>
        <span className={`chip ${permissionBadge(defaultPermission).cls}`}>
          {permissionBadge(defaultPermission).label}
        </span>
      </div>

      <div className="perm-grid">
        {VISIBILITY_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = defaultPermission === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`perm-opt${active ? ' sel' : ''}`}
              onClick={() => onChangeDefault(opt.value)}
            >
              <div className="row gap">
                <Icon size={16} />
                <b>{opt.label}</b>
              </div>
              <span className="muted tiny">{opt.desc}</span>
            </button>
          );
        })}
      </div>

      {defaultPermission === 'private' ? (
        <p className="muted small">
          {isCommon
            ? 'Private mode hides the Common Note from regular members.'
            : 'Private mode hides this note from all other registered users.'}
        </p>
      ) : (
        <div className="list">
          <div className="row between">
            <b className="small">Individual user permissions</b>
            <span className="muted tiny">Overrides default</span>
          </div>
          {otherMembers.length === 0 && (
            <p className="muted small">No other registered users yet.</p>
          )}
          {otherMembers.map((m) => {
            const current = permMap.get(String(m.id)) || 'default';
            return (
              <div key={m.id} className="row between item perm-user">
                <div className="row gap">
                  <span className="avatar sm">{m.name[0]}</span>
                  <span>{m.name}</span>
                </div>
                <select
                  aria-label={`Permission for ${m.name}`}
                  className="perm-select"
                  value={current}
                  onChange={(e) => setUserPerm(m.id, e.target.value)}
                >
                  {USER_PERM_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      )}

      {onSavePermissions && (
        <button type="button" className="cta" disabled={saving} onClick={onSavePermissions}>
          {saving ? 'Updating permissions…' : 'Update permissions'}
        </button>
      )}
      {savedMsg && <p className="small blue">{savedMsg}</p>}
    </div>
  );
}
