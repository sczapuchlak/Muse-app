import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { currentPaycheck, categoryUses, templateFromPaycheck, formatMoney, moneyError, moneyText, parseMoney, paycheckSummary, type MoneyTag, type CardPayment, type Allocation, type CreditCard, type MoneyAction, type MoneyBill, type MoneyCategory, type Paycheck } from '@/lib/money';
import { recurrenceLabel, nextRecurringDate, type RecurringPayment } from '@/lib/recurring';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { recurringEdits } from '@/lib/money-reconcile';
import { shiftDate } from '@/lib/dates';
import { Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { monthDay } from '@native/data/hooks';
import type { stores } from '@native/data/stores';

type MStore = ReturnType<typeof stores.money>;
type MView = ReturnType<MStore['getSnapshot']>;
export type MoneyEditing =
  | { kind: 'paycheck'; r: Paycheck } | { kind: 'row'; r: Allocation } | { kind: 'bill'; r: MoneyBill }
  | { kind: 'tag'; r:MoneyTag } | { kind: 'payment'; r: CardPayment } | { kind: 'card'; r: CreditCard } | { kind: 'category'; r: MoneyCategory } | { kind: 'recurring'; r: RecurringPayment };

/**
 * Money's records, editable on iPhone: paychecks and their plans, bills, cards, categories and recurring payments.
 * Every save is the web's MoneyAction validated by moneyError first; the shared reducer keeps cards and plans
 * reconciled exactly as on Muse Web.
 */
export function MoneyManage({ view, store, today, only }: { view: MView; store: MStore; today: string; only: 'paychecks' | 'recurring' | 'cards' | 'categories' }) {
  const s = view.state;
  const [editing, setEditing] = useState<MoneyEditing | null>(null);
  const [error, setError] = useState('');
  const paycheck = currentPaycheck(s, today) ?? [...s.paychecks].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate))[0];
  const [paycheckId, setPaycheckId] = useState(paycheck?.id ?? '');
  const shown = s.paychecks.find((p) => p.id === paycheckId) ?? paycheck;
  const summary = shown ? paycheckSummary(s, shown) : null;
  const dispatch = (action: MoneyAction) => { const problem = moneyError(s, action); if (view.error || !view.loaded) return false; if (problem) { setError(problem); return false; } setError(''); if(action.type==='save'&&action.collection==='recurring'){for(const edit of recurringEdits(store.getSnapshot().state,action.record,today))store.dispatch(edit);}else store.dispatch(action); return true; };
  const id = () => crypto.randomUUID();
  const recent = [...s.paychecks].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate));
  const [recurringStatus,setRecurringStatus]=useState('all'),[query,setQuery]=useState('');
  return (
    <>
      {only === 'paychecks' ? <Section title="Paychecks" action={<IconButton icon="plus" filled label="New paycheck" onPress={() => setEditing({ kind: 'paycheck', r: { id: id(), name: 'Paycheck', receivedDate: today, periodStart: today, periodEnd: shiftDate(today, 13), autoBills:true } })} />}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{recent.map((p) => <Chip key={p.id} label={`${p.name} · ${monthDay(p.receivedDate)}`} selected={shown?.id === p.id} onPress={() => setPaycheckId(p.id)} />)}</View>
        {shown && summary ? (
          <Card pad={10}>
            <Row title={shown.name} detail={`${monthDay(shown.periodStart)} – ${monthDay(shown.periodEnd)} · ${formatMoney(summary.basis)} ${summary.basisKind} · ${formatMoney(summary.remaining)} unplanned`} onPress={() => setEditing({ kind: 'paycheck', r: shown })} />
            {summary.rows.map((r) => <View key={r.id}><Divider /><Row title={r.name} detail={r.auto ? 'From Recurring' : undefined} trailing={<Text variant="label">{formatMoney(r.plannedCents)}</Text>} onPress={r.auto ? undefined : () => setEditing({ kind: 'row', r })} /></View>)}
            <Button compact kind="ghost" label="Save as template" onPress={()=>dispatch({type:'save',collection:'templates',record:templateFromPaycheck(s,shown,id(),shown.name)})}/>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{s.templates.map(t=><Chip key={t.id} label={`Use ${t.name}`} onPress={()=>{const p={id:id(),name:t.name,receivedDate:today,periodStart:today,periodEnd:shiftDate(today,13),expectedCents:t.expectedCents};if(dispatch({type:'apply-template',templateId:t.id,paycheck:p}))setPaycheckId(p.id);}}/>)}</View>
            <Button compact kind="ghost" icon="plus" label="Add to the plan" onPress={() => setEditing({ kind: 'row', r: { id: id(), paycheckId: shown.id, name: '', plannedCents: 0 } })} />
          </Card>
        ) : null}
      </Section> : null}
      {only === 'recurring' ? <><Section title="Bills" action={<IconButton icon="plus" filled label="New bill" onPress={() => setEditing({ kind: 'bill', r: { id: id(), name: '', amountCents: 0, dueDate: today, recurrence: 'once', paid: false } })} />}>
        <Card pad={10}>
          {[...s.bills].filter((b) => !b.paid || b.dueDate >= shiftDate(today, -31)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 20).map((b, i) => (
            <View key={b.id}>{i ? <Divider /> : null}<Row title={b.name} detail={`${monthDay(b.dueDate)} · ${b.paid ? 'Paid' : b.dueDate < today ? 'Overdue' : 'Unpaid'}`} strike={b.paid} trailing={<Text variant="label">{formatMoney(b.amountCents)}</Text>} onPress={() => setEditing({ kind: 'bill', r: b })} /></View>
          ))}
          {!s.bills.length ? <Text variant="meta" tone="muted">No bills.</Text> : null}
        </Card>
      </Section>
      <Section title="Recurring" action={<IconButton icon="plus" filled label="New recurring payment" onPress={()=>setEditing({kind:'recurring',r:{id:id(),name:'',amountBehavior:'fixed',recurrence:{interval:1,unit:'month'},nextChargeDate:today,billingSource:'Direct',status:'active',kind:'subscription'}})}/>}>
        <Field accessibilityLabel="Search recurring payments" placeholder="Search recurring payments" value={query} onChangeText={setQuery}/>
        <Segmented value={recurringStatus} onChange={setRecurringStatus} options={[{value:'all',label:'All'},{value:'active',label:'Active'},{value:'paused',label:'Paused'},{value:'cancelled',label:'Cancelled'}]}/>
        <Card pad={10}>
          {s.recurring.filter(r=>(recurringStatus==='all'||r.status===recurringStatus)&&r.name.toLowerCase().includes(query.toLowerCase())).map((r, i) => (
            <View key={r.id}>{i ? <Divider /> : null}<Row title={r.name} detail={`${recurrenceLabel(r.recurrence)} · ${r.status === 'paused' ? 'Paused' : r.status === 'cancelled' ? 'Cancelled' : `next ${nextRecurringDate(r, today) ? monthDay(nextRecurringDate(r, today)!) : '—'}`}`} trailing={<Text variant="label">{r.amountCents !== undefined ? formatMoney(r.amountCents) : '—'}</Text>} onPress={() => setEditing({ kind: 'recurring', r })} /></View>
          ))}
          {!s.recurring.length ? <Text variant="meta" tone="muted">Subscriptions and repeating payments appear here.</Text> : null}
        </Card>
      </Section></> : null}
      {only === 'cards' ? <Section title="Manage cards" action={<IconButton icon="plus" filled label="New card" onPress={() => setEditing({ kind: 'card', r: { id: id(), name: '', balanceCents: 0 } })} />}>
        <Card pad={10}>{s.cards.map((c, i) => <View key={c.id}>{i ? <Divider /> : null}<Row title={c.name} detail={c.dueDate ? `Due ${monthDay(c.dueDate)}` : undefined} trailing={<Text variant="label">{formatMoney(c.balanceCents)}</Text>} onPress={() => setEditing({ kind: 'card', r: c })} /></View>)}{!s.cards.length ? <Text variant="meta" tone="muted">No cards.</Text> : null}</Card>
        <Section title="Payments" action={<IconButton icon="plus" filled label="Record card payment" onPress={()=>setEditing({kind:'payment',r:{id:id(),cardId:s.cards[0]?.id??'',date:today,amountCents:0}})}/>}><Card pad={10}>{s.payments.map(p=><Row key={p.id} title={s.cards.find(c=>c.id===p.cardId)?.name??'Card'} detail={monthDay(p.date)} trailing={<Text variant="label">{formatMoney(p.amountCents)}</Text>} onPress={()=>setEditing({kind:'payment',r:p})}/>)}</Card></Section>
      </Section> : null}
      {only === 'categories' ? <Section title="Categories" action={<IconButton icon="plus" filled label="New category" onPress={() => setEditing({ kind: 'category', r: { id: id(), name: '', accent: 'primary', archived: false, subcategories: [] } })} />}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{s.categories.map((c) => <Chip key={c.id} label={c.name} onPress={() => setEditing({ kind: 'category', r: c })} />)}</View>
      </Section> : null}
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Editor mutate={dispatch} today={today} editing={editing} view={view} onClose={() => { setEditing(null); setError(''); }} error={error}
        save={(a) => { if (dispatch(a)) setEditing(null); }} />
    </>
  );
}

const cents = (v: string) => (v.trim() ? parseMoney(v) : undefined);
function MoneyField({ label, value, onChange }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const [text, setText] = useState(moneyText(value));
  return <Field accessibilityLabel={label} label={label} keyboardType="decimal-pad" value={text} placeholder="0.00" onChangeText={(t) => { setText(t); const c = cents(t); onChange(c !== undefined || !t.trim() ? c : Number.NaN); }} />;
}

function Editor({ mutate, today, editing, view, onClose, save, error }: { mutate:(a:MoneyAction)=>boolean; today:string; editing: MoneyEditing | null; view: MView; onClose: () => void; save: (a: MoneyAction) => void; error: string }) {
  const [draft, setDraft] = useState<MoneyEditing | null>(editing), [tpl, setTpl] = useState('');
  React.useEffect(() => { setDraft(editing); setTpl(''); }, [editing]);
  if (!draft) return null;
  const s = view.state;
  const isNew = (coll: keyof typeof s) => !(s[coll] as { id: string }[]).some((x) => x.id === draft.r.id);
  const set = (p: object) => setDraft({ ...draft, r: { ...draft.r, ...p } } as MoneyEditing);
  const cats = s.categories.filter((c) => !c.archived);
  const CategoryChips = ({ value }: { value?: string }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Chip label="None" selected={!value} onPress={() => set({ categoryId: undefined })} />{cats.map((c) => <Chip key={c.id} label={c.name} selected={value === c.id} onPress={() => set({ categoryId: c.id })} />)}</View>;
  let body: React.ReactNode = null, title = '', action: MoneyAction | null = null, remove: (() => void) | null = null;
  switch (draft.kind) {
    case 'paycheck': { const r = draft.r, fresh = isNew('paychecks'); title = fresh ? 'New paycheck' : 'Paycheck'; action = fresh && tpl ? { type: 'apply-template', templateId: tpl, paycheck: { ...r, autoBills: true } } as MoneyAction : { type: 'save', collection: 'paychecks', record: {...r,...(!fresh?{}:{autoBills:true})} };
      body = <>{fresh && s.templates.length ? <ChoiceMenu label="Use a template" value={tpl} options={[{ id: '', label: 'Start blank' }, ...s.templates.map((t) => ({ id: t.id, label: `Use template: ${t.name}` }))]} onSelect={(id) => { setTpl(id); const t = s.templates.find((x) => x.id === id); if (t) set({ name: t.name, expectedCents: t.expectedCents }); }} /> : null}<Field accessibilityLabel="Record name" label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} />
        <DateField label="Received" value={r.receivedDate} onChange={(d) => d && set({ receivedDate: d })} />
        <DateField label="Covers from" value={r.periodStart} onChange={(d) => d && set({ periodStart: d })} />
        <DateField label="Until" value={r.periodEnd} onChange={(d) => d && set({ periodEnd: d })} />
        <MoneyField label="Expected" value={r.expectedCents} onChange={(v) => set({ expectedCents: v })} />
        <MoneyField label="Received amount" value={r.actualCents} onChange={(v) => set({ actualCents: v })}/><Field label="Note" value={r.note??''} onChangeText={note=>set({note:note||undefined})}/></>; break; }
    case 'row': { const r = draft.r; title = 'Plan row'; action = { type: 'save', collection: 'allocations', record: r };
      body = <><Field accessibilityLabel="Record name" label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} placeholder="Groceries" /><MoneyField label="Planned" value={r.plannedCents} onChange={(v) => set({ plannedCents: v ?? 0 })} />
        <ChoiceMenu label="Plan category" value={r.categoryId??''} options={[{id:'',label:'Choose a category'},...s.categories.filter(c=>!c.archived||c.id===r.categoryId).map(c=>({id:c.id,label:c.name}))]} onSelect={categoryId=>set({categoryId:categoryId||undefined,subcategoryId:undefined})}/>
        <ChoiceMenu label="Plan subcategory" value={r.subcategoryId??''} options={[{id:'',label:'None'},...(s.categories.find(c=>c.id===r.categoryId)?.subcategories??[]).map(c=>({id:c.id,label:c.name}))]} onSelect={subcategoryId=>set({subcategoryId:subcategoryId||undefined})}/>
        <ChoiceMenu label="Card this plan pays" value={r.cardId??''} options={[{id:'',label:'No card'},...s.cards.map(c=>({id:c.id,label:c.name}))]} onSelect={cardId=>set({cardId:cardId||undefined})}/>
        <ChoiceMenu label="Funds a bill" value={r.billId??''} options={[{id:'',label:'No bill'},...s.bills.map(b=>({id:b.id,label:`${b.name} · ${b.dueDate}`}))]} onSelect={billId=>set({billId:billId||undefined})}/>
        <MoneyField label="Manual actual · optional" value={r.actualCents} onChange={actualCents=>set({actualCents})}/><Text variant="meta" tone="muted">Leave blank to use recorded purchases and linked payments. A manual amount replaces those records in Actual.</Text>
        <DateField label="Due" value={r.dueDate} optional onChange={(d) => set({ dueDate: d })}/><Field label="Note" value={r.note??''} onChangeText={note=>set({note:note||undefined})}/></>;
      if (!isNew('allocations')) remove = () => save({ type: 'remove', collection: 'allocations', id: r.id }); break; }
    case 'bill': { const r = draft.r; title = 'Bill'; action = { type: 'save', collection: 'bills', record: r };
      body = <><Field accessibilityLabel="Record name" label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} /><MoneyField label="Amount" value={r.amountCents} onChange={(v) => set({ amountCents: v ?? 0 })} />
        <DateField label="Due" value={r.dueDate} onChange={(d) => d && set({ dueDate: d })} />
        <Segmented value={r.recurrence} onChange={(recurrence) => set({ recurrence })} options={[{ value: 'once', label: 'Once' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} />
        <CategoryChips value={r.categoryId} /><Chip label={r.paid ? '✓ Paid' : 'Mark paid'} selected={r.paid} onPress={() => set({ paid: !r.paid })} /></>; break; }
    case 'tag': {const r=draft.r;title='Tag';action={type:'save',collection:'tags',record:{...r,name:r.name.replace(/^#/, '')}};body=<Field accessibilityLabel="Tag name" label="Name" value={r.name} onChangeText={name=>set({name})} maxLength={60}/>;break;}
    case 'payment': {const r=draft.r;title='Card payment';action={type:'save',collection:'payments',record:r};body=<><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{s.cards.map(c=><Chip key={c.id} label={c.name} selected={r.cardId===c.id} onPress={()=>set({cardId:c.id,allocationId:undefined})}/>)}</View><MoneyField label="Payment amount" value={r.amountCents} onChange={v=>set({amountCents:v??0})}/><DateField label="Paid on" value={r.date} onChange={date=>date&&set({date})}/><Text variant="label">Counts toward</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><Chip label="No paycheck" selected={!r.allocationId} onPress={()=>set({allocationId:undefined,paycheckId:undefined})}/>{s.allocations.filter(a=>a.cardId===r.cardId).map(a=><Chip key={a.id} label={a.name} selected={r.allocationId===a.id} onPress={()=>set({allocationId:a.id,paycheckId:a.paycheckId})}/>)}</View><Field label="Note" value={r.note??''} onChangeText={note=>set({note:note||undefined})}/><Text variant="meta" tone="muted">Card payments reduce the recorded balance and never count as another purchase.</Text></>;if(!isNew('payments'))remove=()=>save({type:'remove',collection:'payments',id:r.id});break;}
    case 'card': { const r = draft.r; title = 'Card'; action = { type: 'save', collection: 'cards', record: r };
      body = <><Field accessibilityLabel="Record name" label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} /><MoneyField label="Balance" value={r.balanceCents} onChange={(v) => set({ balanceCents: v ?? 0 })} />
        <MoneyField label="Limit" value={r.limitCents} onChange={(v) => set({ limitCents: v })} /><MoneyField label="Planned payment" value={r.plannedPaymentCents} onChange={(v) => set({ plannedPaymentCents: v })} />
        <MoneyField label="Minimum payment" value={r.minimumCents} onChange={minimumCents=>set({minimumCents})}/><Field label="APR (%)" accessibilityLabel="Card APR" keyboardType="decimal-pad" value={r.apr===undefined?'':String(r.apr)} onChangeText={v=>set({apr:v.trim()?Number(v):undefined})}/><Field label="Note" value={r.note??''} onChangeText={note=>set({note:note||undefined})}/>
        <DateField label="Payment due" value={r.dueDate} optional onChange={(d) => set({ dueDate: d })} /></>; break; }
    case 'category': { const r = draft.r; title = 'Category'; action = { type: 'save', collection: 'categories', record: r };
      body = <><Field accessibilityLabel="Record name" label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={60} />
        {r.subcategories.map(sub=><View key={sub.id} style={{flexDirection:'row',gap:6,alignItems:'center'}}><View style={{flex:1}}><Field label="Subcategory" value={sub.name} onChangeText={name=>set({subcategories:r.subcategories.map(x=>x.id===sub.id?{...x,name}:x)})}/></View><IconButton icon="trash" label={`Delete subcategory ${sub.name}`} onPress={()=>{if(!s.categories.find(c=>c.id===r.id)?.subcategories.some(x=>x.id===sub.id)){set({subcategories:r.subcategories.filter(x=>x.id!==sub.id)});return;}const uses=categoryUses(s,r.id,sub.id);Alert.alert('Delete subcategory?',uses.total?`${uses.summary} will keep their records without this subcategory.`:'This removes the subcategory.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{if(mutate({type:'delete-subcategory',categoryId:r.id,id:sub.id}))set({subcategories:r.subcategories.filter(x=>x.id!==sub.id)});}}]);}}/></View>)}<Button compact kind="secondary" label="Add subcategory" onPress={()=>set({subcategories:[...r.subcategories,{id:crypto.randomUUID(),name:''}]})}/>
        {!isNew('categories')?<Button kind="danger" label="Delete category" onPress={()=>{const uses=categoryUses(s,r.id);Alert.alert('Delete category?',uses.total?`${uses.summary} will remain without this category.`:'This removes the category.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>save({type:'delete-category',id:r.id})}]);}}/>:null}
        {!isNew('categories') ? <Button kind="secondary" label={r.archived ? 'Restore' : 'Archive'} onPress={() => save({ type: 'archive', collection: 'categories', id: r.id, archived: !r.archived })} /> : null}</>; break; }
    case 'recurring': { const r = draft.r; title = r.name || 'Recurring payment'; action = { type: 'save', collection: 'recurring', record: r };
      body = <><Field label="Name" accessibilityLabel="Recurring name" value={r.name} maxLength={160} onChangeText={name=>set({name})}/>
        <Segmented value={r.kind??'other'} onChange={kind=>set({kind})} options={[{value:'bill',label:'Bill'},{value:'subscription',label:'Subscription'},{value:'other',label:'Other'}]}/>
        <Segmented value={r.amountBehavior} onChange={amountBehavior=>set({amountBehavior})} options={[{value:'fixed',label:'Fixed'},{value:'estimated',label:'Estimated'}]}/>
        <MoneyField label={r.amountBehavior === 'estimated' ? 'About' : 'Amount'} value={r.amountCents} onChange={(v) => set({ amountCents: v })} />
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1}}><Field label="Every" accessibilityLabel="Recurrence interval" keyboardType="number-pad" value={String(r.recurrence.interval)} onChangeText={v=>set({recurrence:{...r.recurrence,interval:Number(v)}})}/></View><View style={{flex:2}}><Segmented value={r.recurrence.unit} onChange={unit=>set({recurrence:{...r.recurrence,unit}})} options={[{value:'day',label:'Days'},{value:'week',label:'Weeks'},{value:'month',label:'Months'},{value:'year',label:'Years'}]}/></View></View>
        <CategoryChips value={r.categoryId}/><Field label="Billed through" accessibilityLabel="Billed through" value={r.billingSource} onChangeText={billingSource=>set({billingSource})}/><Field label="Manage link" accessibilityLabel="Manage link" value={r.manageAt??''} autoCapitalize="none" onChangeText={v=>set({manageAt:v.trim()||undefined})}/>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><Chip label="Debit / cash" selected={!r.cardId&&!r.paymentMethodId} onPress={()=>set({cardId:undefined,paymentMethodId:undefined})}/>{s.cards.map(c=><Chip key={c.id} label={c.name} selected={r.cardId===c.id} onPress={()=>set({cardId:c.id,paymentMethodId:undefined})}/>)}{s.paymentMethods.map(m=><Chip key={m.id} label={m.name} selected={r.paymentMethodId===m.id} onPress={()=>set({paymentMethodId:m.id,cardId:undefined})}/>)}</View>
        <View style={{flexDirection:'row',gap:6}}><Chip label="Show in Bills" selected={!!r.showInBills} onPress={()=>set({showInBills:!r.showInBills})}/><Chip label="Autopay" selected={!!r.autopay} onPress={()=>set({autopay:!r.autopay})}/></View><Text variant="meta" tone="muted">Autopay is a setup preference, not confirmation that a charge was paid.</Text>
        <DateField label="Ends" value={r.endDate} optional onChange={endDate=>set({endDate})}/><Field label="Note" value={r.note??''} onChangeText={note=>set({note:note||undefined})} multiline/>
        <DateField label="Next charge" value={r.nextChargeDate} onChange={(d) => d && set({ nextChargeDate: d })} />
        <Segmented value={r.status} onChange={(status) => set({ status, ...(status === 'cancelled' ? { cancelledDate: r.cancelledDate ?? today } : {}) })} options={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'cancelled', label: 'Cancelled' }]} /></>; break; }
  }

  return (
    <Sheet visible title={title} doneDisabled={draft.kind==='row'&&!draft.r.categoryId&&!draft.r.billId} onClose={onClose} onDone={() => action && save(action)}>
      <View key={`${draft.kind}:${draft.r.id}`} style={{ gap: 12 }}>{body}</View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      {remove ? <Button kind="danger" label="Remove" onPress={() => Alert.alert('Remove this?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: remove! }])} /> : null}
    </Sheet>
  );
}

/** Shared native form entry for the same records opened from the faithful Money panels. */
export function MoneyRecordEditor({request,view,store,today,onClose}:{request:MoneyEditing;view:MView;store:MStore;today:string;onClose:()=>void}) {
 const [error,setError]=useState('');
 const mutate=(a:MoneyAction)=>{if(!view.loaded||view.error)return false;const problem=moneyError(store.getSnapshot().state,a);if(problem){setError(problem);return false;}setError('');if(a.type==='save'&&a.collection==='recurring'){for(const edit of recurringEdits(store.getSnapshot().state,a.record,today))store.dispatch(edit);}else store.dispatch(a);return true;};
 return <Editor today={today} editing={request} view={view} onClose={onClose} error={error} mutate={mutate} save={a=>{if(mutate(a))onClose();}}/>;
}
