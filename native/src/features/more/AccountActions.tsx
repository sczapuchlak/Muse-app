import React, { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Text } from '@native/components/Text';
import { MuseButton, TOUCH, rem } from '@native/components/MusePrimitives';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { accessToken, webOrigin } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/previewMode';
import { signOut, useProfile } from '@native/data/session';

const exportFailed = 'Your data could not be exported. Nothing has changed; please try again.';

/** Hands the JSON to the share sheet (Save to Files, AirDrop…); the browser preview downloads it. No copy is kept. */
async function deliver(json: string) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })), link = document.createElement('a');
    link.href = url; link.download = 'muse-saved-data.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (!await Sharing.isAvailableAsync()) throw Error('File sharing unavailable');
  const folder = new Directory(Paths.cache, `muse-export-${Date.now()}`);
  folder.create();
  try {
    const file = new File(folder, 'muse-saved-data.json');
    file.write(json);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your Muse data' });
  } finally { try { folder.delete(); } catch { /* the OS may already have cleared the cache */ } }
}

/**
 * Privacy & your data (components/Settings.tsx export + DeleteAccountButton): Export saved data downloads the same
 * JSON as the web (/api/account/export, verified bearer token) and opens the share sheet; Delete account asks for
 * DELETE in a drawer and calls /api/account/delete, then signs out. Sample mode never calls a hosted service: the
 * export is the local sample seed, and deletion is unavailable.
 */
export function AccountActions() {
  const { theme: { c } } = useTheme();
  const profile = useProfile();
  const [exporting, setExporting] = useState(false), [exportMessage, setExportMessage] = useState(''), [exportError, setExportError] = useState(false);
  const [open, setOpen] = useState(false), [confirmation, setConfirmation] = useState(''), [pending, setPending] = useState(false), [error, setError] = useState('');

  async function exportData() {
    if (exporting) return; setExporting(true); setExportMessage(''); setExportError(false);
    try {
      let data: unknown;
      if (PREVIEW) {
        data = { format: 'Muse saved personal records', sample: true, note: 'Sample data from this device. Nothing was read from an account.', exportedAt: new Date().toISOString(), data: require('@native/data/sampleRecords.generated.json') };
      } else {
        const token = await accessToken();
        const response = await fetch(`${webOrigin}/api/account/export`, { headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Export unavailable');
        data = await response.json();
        const d = data as { format?: string; data?: { profile?: { id?: string } } };
        if (d.format !== 'Muse saved personal records' || d.data?.profile?.id !== profile.id) throw Error('Invalid export');
      }
      await deliver(JSON.stringify(data, null, 2));
      setExportMessage(PREVIEW ? 'Your sample-data export is ready.' : 'Your saved-data export is ready.');
    } catch { setExportError(true); setExportMessage(exportFailed); }
    finally { setExporting(false); }
  }
  async function deleteAccount() {
    if (pending || confirmation !== 'DELETE' || PREVIEW) return; setPending(true); setError('');
    try {
      const token = await accessToken();
      if (!token) throw Error('Sign in before deleting your account.');
      const response = await fetch(`${webOrigin}/api/account/delete`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ confirmation }) });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; notice?: string; error?: string };
      if (!response.ok || result.ok !== true || result.notice !== 'account-deleted') throw Error(result.error || 'Account deletion was not confirmed. Retry or reload to check your session.');
      setOpen(false);
      await signOut().catch(() => undefined);
    } catch (e) { setError(e instanceof Error ? e.message : 'Account deletion was not confirmed. Retry or reload to check your session.'); setPending(false); }
  }

  const h3 = { fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text };
  const small = { fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <Text style={h3}>Export your data</Text>
        <Text variant="body" tone="muted">Download saved profile preferences, daily entries and emotional check-ins, Planner records, Notes with their tags, and saved meals, groceries, hydration, movement, Rituals, and Money as JSON.</Text>
        <Text style={small}>Includes archived Notes and retained Planner history. Excludes unsaved drafts and this device’s appearance preferences.</Text>
        <MuseButton label={exporting ? 'Preparing export…' : 'Export saved data'} disabled={exporting} onPress={() => void exportData()} />
        {exportMessage ? <Text accessibilityRole={exportError ? 'alert' : undefined} style={[small, exportError ? { color: c.urgency } : null]}>{exportMessage}</Text> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={h3}>Delete account</Text>
        <Text variant="body" tone="muted">Permanently delete your account and all saved Muse records. Export your data first if you want to keep a copy.</Text>
        <MuseButton label="Delete account" onPress={() => { setConfirmation(''); setError(''); setOpen(true); }} />
      </View>
      <MuseDrawer visible={open} title="Delete your account" onClose={() => { if (!pending) setOpen(false); }}
        onDone={() => void deleteAccount()} doneLabel={pending ? 'Deleting account…' : 'Permanently delete my account'} doneDisabled={pending || confirmation !== 'DELETE' || PREVIEW}>
        <View style={{ gap: 10 }}>
          <Text variant="body" tone="muted">This permanently deletes your account, daily entries, emotional check-ins, Planner, Notes, Wellness, Rituals and Money records. This cannot be undone.</Text>
          <Text style={small}>Unsaved drafts will also be lost. Retained backups are managed separately under the deployment’s retention policy.</Text>
          {PREVIEW ? <Text style={[small, { color: c.text }]}>You’re looking at sample data on this device. Switch to your account to delete it; nothing here reaches an account.</Text> : null}
          <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.68), letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>Type DELETE to confirm</Text>
            <TextInput accessibilityLabel="Type DELETE to confirm" value={confirmation} editable={!pending && !PREVIEW} onChangeText={setConfirmation} autoCapitalize="characters" autoCorrect={false} autoComplete="off" spellCheck={false}
              style={{ minHeight: TOUCH, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, paddingHorizontal: 12, fontFamily: fonts.ui, fontSize: 16, color: c.text }} />
          </View>
          <Text style={small}>Only your currently signed-in account will be deleted.</Text>
          {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.urgency }}>{error}</Text> : null}
        </View>
      </MuseDrawer>
    </View>
  );
}
