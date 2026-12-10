import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import type { PlannerAction, PlannerState, TaskGroup, TaskTag, Workspace } from '@/lib/planner';
import type { AccentColor } from '@/lib/appearance-values';
import { taskDensities } from '@/lib/task-density-preference';
import { GlassPopover } from '@native/components/GlassPopover';
import { MuseColorPicker, pinAccent } from '@native/components/MuseColorPicker';
import { MuseIconButton } from '@native/components/MuseIconButton';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { ChoiceMenu, MuseButton, TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { IconPicker } from '@native/features/profile/ProfilePickers';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { selectTaskDensity, useTaskDensity } from './taskDensity';

type Dispatch = (action: PlannerAction) => void;
type Kind = 'workspace' | 'group' | 'tag';
type Entry = Workspace | TaskGroup | TaskTag;

/**
 * components/planner/PlannerUtilities.tsx's Board Settings: the GlassPopover the gear opens, holding
 * TaskDensityToggle ("Task cards": Compact / Spacious) and PlannerOrganizationPanel (Workspaces / Tags).
 */
export function BoardSettings({ visible, onClose, state, dispatch }: { visible: boolean; onClose: () => void; state: PlannerState; dispatch: Dispatch }) {
  return (
    <GlassPopover visible={visible} title="Board Settings" onClose={onClose}>
      <TaskDensityToggle />
      <PlannerOrganizationPanel state={state} dispatch={dispatch} onClose={onClose} />
    </GlassPopover>
  );
}

/** components/planner/TaskDensityToggle.tsx: an editor-label and two compact choice-buttons. */
function TaskDensityToggle() {
  const { theme } = useTheme();
  const density = useTaskDensity();
  return (
    <View accessibilityLabel="Task card size" style={{ gap: 8 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: theme.c.muted }}>Task cards</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {taskDensities.map((d) => <MuseButton key={d} label={d === 'compact' ? 'Compact' : 'Spacious'} selected={density === d} onPress={() => selectTaskDensity(d)} style={{ borderRadius: webRadius.pill, paddingHorizontal: 4 }} />)}
      </View>
    </View>
  );
}

/** components/ColorLabel.tsx: a 7px accent dot, the optional 16px icon, then the name. */
function ColorLabel({ color, icon, children }: { color?: string; icon?: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, ink = color ? accentColor(theme, color) : undefined;
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {ink ? <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: c.border, backgroundColor: ink, shadowColor: ink, shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } }} /> : null}
      {icon ? <Icon name={icon} size={16} color={c.text} /> : null}
      <Text style={{ flex: 1, minWidth: 0, fontFamily: fonts.ui, fontSize: rem(0.88), lineHeight: rem(0.88) * 1.35, color: c.text }}>{children}</Text>
    </View>
  );
}

/** components/planner/PlannerOrganization.tsx PlannerOrganizationPanel. */
function PlannerOrganizationPanel({ state, dispatch, onClose }: { state: PlannerState; dispatch: Dispatch; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [kind, setKind] = useState<Kind>('workspace');
  const [editing, setEditing] = useState<string | null>(null), [creating, setCreating] = useState(false), [removing, setRemoving] = useState<string | null>(null);
  const entries: Entry[] = kind === 'workspace' ? state.workspaces : [...state.tags, ...state.groups];
  return (
    <View>
      {/* .muse-manager-tabs */}
      <View accessibilityLabel="Organization type" style={{ flexDirection: 'row', gap: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.divider ?? c.border }}>
        {(['workspace', 'tag'] as const).map((k) => (
          <MuseButton key={k} label={k === 'workspace' ? 'Workspaces' : 'Tags'} selected={kind === k} height={36} textStyle={{ fontSize: rem(0.72), lineHeight: rem(0.72) * 1.3 }} style={{ borderRadius: 8, paddingHorizontal: 0 }}
            onPress={() => { setKind(k); setEditing(null); setCreating(false); setRemoving(null); }} />
        ))}
      </View>
      {/* .muse-inline-manager-list */}
      <View style={{ marginVertical: 12 }}>
        {entries.map((entry) => {
          const group = 'workspaceId' in entry, entryKind: Kind = kind === 'tag' && group ? 'group' : kind;
          const blocked = kind === 'workspace' && (state.workspaces.length <= 1 || state.tasks.some((t) => t.workspaceId === entry.id) || state.groups.some((g) => g.workspaceId === entry.id));
          return (
            <View key={`${kind}/${entry.id}`} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.divider ?? c.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH }}>
                <ColorLabel icon={entry.icon} color={'accent' in entry ? entry.accent : undefined}>
                  {entry.name}{group ? <Text style={{ fontSize: rem(0.75), color: c.muted }}> · legacy tag in {state.workspaces.find((w) => w.id === (entry as TaskGroup).workspaceId)?.name}</Text> : null}
                </ColorLabel>
                <MuseIconButton icon="edit" label={`Edit ${entry.name}`} onPress={() => { setEditing(entry.id); setCreating(false); }} />
                <MuseIconButton icon="trash" label={blocked ? 'Move tasks and groups first; keep at least one workspace' : `Delete ${entry.name}`} disabled={blocked} onPress={() => setRemoving(entry.id)} />
              </View>
              {editing === entry.id ? <OrganizationEditor key={entry.id} kind={entryKind} initial={entry} state={state} dispatch={dispatch} onClose={() => setEditing(null)} /> : null}
              {removing === entry.id ? (
                <View style={{ gap: 12, marginTop: 8 }}>
                  <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.75), lineHeight: rem(0.75) * 1.45, color: c.muted }}>Remove {entry.name}? Tasks remain; their references to this item are cleared.</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <MuseButton label="Remove" style={{ paddingHorizontal: 4 }} onPress={() => { dispatch({ type: `${entryKind}/delete`, id: entry.id } as PlannerAction); setRemoving(null); setEditing(null); }} />
                    <MuseButton label="Keep it" style={{ paddingHorizontal: 4 }} onPress={() => setRemoving(null)} />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {creating ? <OrganizationEditor key={kind} kind={kind} state={state} dispatch={dispatch} onClose={() => setCreating(false)} />
        : <MuseButton label={`+ New ${kind}`} style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }} onPress={() => { setCreating(true); setEditing(null); }} />}
      {/* .popover-footer */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.divider ?? c.border }}>
        <MuseButton label="Done" style={{ paddingHorizontal: 4 }} onPress={onClose} />
      </View>
    </View>
  );
}

/** OrganizationEditor (.muse-inline-editor): name, the Workspace menu for legacy tags, color, icon, then Save/Cancel. */
function OrganizationEditor({ kind, initial, state, dispatch, onClose }: { kind: Kind; initial?: Entry; state: PlannerState; dispatch: Dispatch; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [name, setName] = useState(initial?.name ?? '');
  const [accent, setAccent] = useState<AccentColor>(initial && 'accent' in initial && initial.accent ? initial.accent as AccentColor : 'primary');
  const [icon, setIcon] = useState<string>(initial?.icon ?? '');
  const [workspaceId, setWorkspace] = useState(initial && 'workspaceId' in initial ? initial.workspaceId : state.workspaces[0]?.id ?? '');
  const noun = kind === 'group' ? 'legacy tag' : kind;
  const save = () => {
    if (!name.trim()) return;
    const id = initial?.id ?? crypto.randomUUID(), color = pinAccent(theme, accent), ic = (icon || undefined) as Workspace['icon'];
    if (kind === 'workspace') dispatch({ type: 'workspace/save', workspace: { id, name: name.trim(), accent: color, icon: ic } });
    if (kind === 'group') dispatch({ type: 'group/save', group: { id, name: name.trim(), workspaceId, accent: color, icon: ic } });
    if (kind === 'tag') dispatch({ type: 'tag/save', tag: { id, name: name.trim().replace(/^#/, ''), accent: color, icon: ic } });
    onClose();
  };
  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.text }}>{initial ? 'Name' : `New ${noun}`}</Text>
        <TextInput autoFocus accessibilityLabel={initial ? 'Name' : `New ${noun}`} value={name} onChangeText={setName} maxLength={40} returnKeyType="done" onSubmitEditing={save} placeholderTextColor={c.muted}
          style={{ minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
      </View>
      {kind === 'group' ? <ChoiceMenu label="Workspace" value={workspaceId} options={state.workspaces.map((w) => ({ id: w.id, label: w.name, accent: accentColor(theme, w.accent) }))} onSelect={setWorkspace} /> : null}
      <MuseColorPicker value={accent} onChange={setAccent} />
      <IconPicker allowNone value={icon} onChange={setIcon} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <MuseButton primary label={initial ? 'Save changes' : `Add ${noun}`} disabled={!name.trim()} style={{ paddingHorizontal: 4 }} onPress={save} />
        <MuseButton label="Cancel" style={{ paddingHorizontal: 4 }} onPress={onClose} />
      </View>
    </View>
  );
}
