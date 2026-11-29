import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Play, SlidersHorizontal, Sparkles, Sun, Target, X } from 'lucide-react-native';
import { activities } from './src/data/activities';
import { addProgressEntry, createGoal, editProgressEntry, finishSession, reconcileSession, removeProgressEntry, startSession, updateGoal } from './src/domain/model';
import type { Activity, AppData, FocusSession, Goal, GoalInput, ProgressEntry, Reflection, SessionInput } from './src/domain/types';
import { useAppData } from './src/services/useAppData';
import { parseBackup, serializeBackup } from './src/domain/backup';
import { chooseBackupFile, shareBackupFile } from './src/services/backupFiles';
import { HomeScreen } from './src/screens/HomeScreen';
import { IdeasScreen } from './src/screens/IdeasScreen';
import { GoalDetailScreen, GoalFormScreen, GoalsScreen, ProgressEntryScreen } from './src/screens/GoalScreens';
import { FocusScreen, ReflectionScreen, SetupScreen } from './src/screens/SessionScreens';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { BookCollage } from './src/ui/BookCollage';
import { AppText, EmptyState, PrimaryButton, TextButton } from './src/ui/primitives';
import { colors, radii, space } from './src/ui/theme';

type Tab = 'home' | 'ideas' | 'progress';
type Route = { name:Tab | 'settings' } | { name:'goal'; id:string } | { name:'goal-form'; id?:string } | { name:'setup'; plan:SessionInput } | { name:'focus' | 'reflection'; id:string } | { name:'check-in'; goalId:string; entryId?:string; sessionId?:string };
type Confirmation = { title:string; message:string; label:string; action:()=>void | Promise<void> };
const tabs: {id:Tab;label:string;icon:typeof Sun}[] = [{id:'home',label:'Today',icon:Sun},{id:'ideas',label:'Ideas',icon:Sparkles},{id:'progress',label:'Progress',icon:Target}];

function errorMessage(error:unknown) { return error instanceof Error ? error.message : 'Something could not be saved. Please try again.'; }
function dateLabel(time:number) { return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(time); }

export default function App() {
  return <SafeAreaProvider><StatusBar style="dark" /><ElsewhereApp /></SafeAreaProvider>;
}

function ElsewhereApp() {
  const store = useAppData();
  const { data, apply } = store;
  const [route, setRoute] = useState<Route>({name:'home'});
  const [history, setHistory] = useState<Route[]>([]);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const backupInFlight = useRef(false);
  const restored = useRef(false);
  const scroll = useRef<ScrollView>(null);

  const navigate = useCallback((next:Route, replace=false) => {
    Keyboard.dismiss();
    setError('');
    setHistory(previous=>{
      if(!replace)return [...previous,route];
      const last=previous[previous.length-1];
      return next.name==='goal'&&last?.name==='goal'&&next.id===last.id?previous.slice(0,-1):previous;
    });
    setRoute(next);
  }, [route]);

  const goTab = useCallback((name:Tab) => {
    Keyboard.dismiss(); setError(''); setHistory([]); setRoute({name});
  }, []);

  const back = useCallback(() => {
    if (confirmation) { if(!confirmBusy)setConfirmation(null); return true; }
    if (history.length) {
      const previous=history[history.length-1];
      setHistory(items=>items.slice(0,-1));
      if(previous)setRoute(previous);
      setError('');Keyboard.dismiss();return true;
    }
    if(route.name!=='home'){goTab('home');return true;}
    return false;
  }, [confirmation,confirmBusy,history,route.name,goTab]);

  useEffect(()=>{const listener=BackHandler.addEventListener('hardwareBackPress',back);return()=>listener.remove();},[back]);
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[route]);

  useEffect(()=>{
    if(store.loading||store.recovery.length)return;
    if(!restored.current){
      restored.current=true;
      const previous=data.sessions.find(session=>session.status==='active');
      if(previous){setRoute({name:'focus',id:previous.id});setHistory([]);}
    }
    const tick=()=>{
      const time=Date.now();setNow(time);
      try{apply(current=>reconcileSession(current,time));}catch{/* Recovery is shown separately. */}
    };
    tick();
    const interval=setInterval(tick,1000);
    const listener=AppState.addEventListener('change',state=>{if(state==='active')tick();});
    return()=>{clearInterval(interval);listener.remove();};
  },[store.loading,store.recovery.length,apply]);

  function attempt(action:()=>void) { try{setError('');action();}catch(cause){setError(errorMessage(cause));} }
  function planActivity(activity:Activity) {
    navigate({name:'setup',plan:{activityId:activity.id,title:activity.title,firstStep:activity.firstStep,plannedMinutes:activity.minutes}});
  }
  function planGoal(goal:Goal) {
    navigate({name:'setup',plan:{goalId:goal.id,title:goal.title,firstStep:goal.nextStep||'Choose one small starting step.',plannedMinutes:10}});
  }
  function openGoal(goal:Goal) { navigate({name:'goal',id:goal.id}); }
  function addGoal() { navigate({name:'goal-form'}); }

  function complete(session:FocusSession) {
    const proceed=()=>attempt(()=>{
      const next=apply(current=>finishSession(current,session.id,undefined,Date.now()));
      const ended=next.sessions.find(item=>item.id===session.id)!;
      const goal=next.goals.find(item=>item.id===ended.goalId);
      const credited=next.entries.some(entry=>entry.sessionId===session.id);
      if(goal&&goal.status!=='archived'&&ended.unitSnapshot===goal.unit&&!credited){navigate({name:'check-in',goalId:goal.id,sessionId:ended.id},true);}
      else navigate({name:'reflection',id:ended.id},true);
    });
    if(session.status==='active'&&now<session.endsAt){
      setConfirmation({title:'Change of plan?',message:'You can finish for now. Any goal progress is yours to confirm afterward.',label:'Finish for now',action:proceed});
    }else proceed();
  }

  function saveReflection(session:FocusSession, answer:Reflection) {
    attempt(()=>{apply(current=>finishSession(current,session.id,answer));goTab('home');});
  }

  async function reset() {
    await store.clear();
    restored.current=false;
    goTab('home');
  }

  function askReset() {
    setConfirmation({title:'Start fresh?',message:'This removes your goals, progress updates, and sessions from this app on this device. This cannot be undone.',label:'Delete my app data',action:reset});
  }

  async function runBackupOperation(action:()=>Promise<void>) {
    if(backupInFlight.current)return;
    backupInFlight.current=true;setBackupBusy(true);setBackupMessage('');setError('');
    try{await action();}
    finally{backupInFlight.current=false;setBackupBusy(false);}
  }

  function askExport() {
    if(backupInFlight.current)return;
    setConfirmation({title:'Save a copy of your progress?',message:'This file includes your goals, check-ins, sessions, and reflections as readable text. It is not encrypted. Choose a private place to save it.',label:Platform.OS==='web'?'Download backup':Platform.OS==='android'?'Choose backup folder':'Open backup save options',action:()=>runBackupOperation(async()=>{
      const exportedAt=Date.now();
      const contents=serializeBackup(store.getSnapshot(),exportedAt);
      const filename=`elsewhere-backup-${new Date(exportedAt).toISOString().replace(/[:.]/g,'-')}.json`;
      const result=await shareBackupFile(contents,filename);
      setBackupMessage(result==='saved'?'Backup saved in your chosen folder.':result==='download-requested'?'Backup download requested. Check your Downloads folder.':result==='shared'?'Backup save options closed. If you chose a destination, check there for your file.':'');
    })});
  }

  async function chooseImport() {
    if(backupInFlight.current)return;
    try{
      await runBackupOperation(async()=>{
        if(store.getSnapshot().sessions.some(session=>session.status==='active'))throw new Error('Finish your running session before importing a backup.');
        const contents=await chooseBackupFile();
        if(contents===null)return;
        const preview=parseBackup(contents);
        const date=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(preview.exportedAt);
        const count=(amount:number,label:string)=>`${amount} ${label}${amount===1?'':'s'}`;
        const summary=`Backup from ${date}: ${count(preview.counts.goals,'goal')}, ${count(preview.counts.entries,'check-in')}, and ${count(preview.counts.sessions,'session')}.`;
        const timers=preview.activeSessionsClosed?' Timers from the backup will not restart.':'';
        const replacement=store.recovery.length?'This will replace the unreadable data saved on this device.':'This will replace your current goals, progress, and sessions on this device. Export a backup first if you want to keep them.';
        setConfirmation({title:'Review your backup',message:`${summary}\n\n${replacement} Nothing will be merged.${timers}`,label:'Replace with this backup',action:()=>runBackupOperation(async()=>{
          if(store.getSnapshot().sessions.some(session=>session.status==='active'))throw new Error('Finish your running session before importing a backup.');
          await store.restore(preview.data);
          restored.current=true;
          goTab('home');
          setBackupMessage('Your backup was imported. Your confirmed progress is ready.');
        })});
      });
    }catch(cause){setError(errorMessage(cause));}
  }

  const active=data.sessions.find(session=>session.status==='active');
  const isTab=tabs.some(tab=>tab.id===route.name);
  const selectedTab:Tab=route.name==='ideas'?'ideas':route.name==='progress'||['goal','goal-form','check-in'].includes(route.name)?'progress':'home';
  const quiet=route.name==='focus'||route.name==='reflection'||route.name==='check-in';
  const nested=!isTab&&route.name!=='focus';

  function renderRoute():React.ReactNode {
    if(route.name==='home')return <HomeScreen data={data} activities={activities} onStartActivity={planActivity} onStartGoal={planGoal} onAddGoal={addGoal} onOpenProgress={()=>goTab('progress')} />;
    if(route.name==='ideas')return <IdeasScreen activities={activities} onChoose={planActivity} onAddGoal={addGoal} />;
    if(route.name==='progress')return <><GoalsScreen data={data} onOpen={openGoal} onAdd={addGoal} /><SessionHistory data={data} onOpen={session=>navigate({name:'focus',id:session.id})} /></>;
    if(route.name==='goal-form'){
      const goal=data.goals.find(item=>item.id===route.id);
      return <GoalFormScreen key={goal?.id||'new'} goal={goal} hasEntries={!!goal&&data.entries.some(entry=>entry.goalId===goal.id)} onCancel={back} onSave={(input:GoalInput)=>{
        const next=apply(current=>goal?updateGoal(current,goal.id,input):createGoal(current,input));
        const saved=goal?next.goals.find(item=>item.id===goal.id):next.goals[next.goals.length-1];
        if(saved)navigate({name:'goal',id:saved.id},true);
      }} />;
    }
    if(route.name==='goal'){
      const goal=data.goals.find(item=>item.id===route.id);
      if(!goal)return <MissingScreen onBack={()=>goTab('progress')} />;
      return <GoalDetailScreen data={data} goal={goal} onStart={()=>planGoal(goal)} onRecord={()=>navigate({name:'check-in',goalId:goal.id})} onEdit={()=>navigate({name:'goal-form',id:goal.id})} onTogglePause={()=>attempt(()=>{apply(current=>updateGoal(current,goal.id,{status:goal.status==='active'?'paused':'active'}));})} onArchive={()=>setConfirmation({title:'Put this goal aside?',message:'Your progress will stay in Archived. You can restore the goal whenever you like.',label:'Archive goal',action:()=>attempt(()=>{apply(current=>updateGoal(current,goal.id,{status:'archived'}));goTab('progress');})})} onEditEntry={(entry:ProgressEntry)=>navigate({name:'check-in',goalId:goal.id,entryId:entry.id})} onRemoveEntry={(entry:ProgressEntry)=>setConfirmation({title:'Remove this check-in?',message:`This removes ${entry.amount} ${entry.unit} from this goal's total.`,label:'Remove check-in',action:()=>attempt(()=>{apply(current=>removeProgressEntry(current,entry.id));})})} />;
    }
    if(route.name==='check-in'){
      const goal=data.goals.find(item=>item.id===route.goalId);
      if(!goal)return <MissingScreen onBack={()=>goTab('progress')} />;
      const entry=data.entries.find(item=>item.id===route.entryId);
      const session=data.sessions.find(item=>item.id===route.sessionId);
      return <ProgressEntryScreen key={`${goal.id}-${entry?.id||session?.id||'manual'}`} goal={goal} entry={entry} session={session} onSave={amount=>{
        apply(current=>{
          let next=entry?editProgressEntry(current,entry.id,amount):addProgressEntry(current,{goalId:goal.id,amount,...(session?{sessionId:session.id}:{})});
          if(session)next=finishSession(next,session.id,'yes');
          return next;
        });
        navigate({name:'goal',id:goal.id},true);
      }} onSkip={()=>attempt(()=>{if(session)apply(current=>finishSession(current,session.id,'skipped'));navigate({name:'goal',id:goal.id},true);})} />;
    }
    if(route.name==='setup')return <SetupScreen plan={route.plan} onCancel={back} onStart={minutes=>{
      const startedAt=Date.now();
      const next=apply(current=>startSession(current,{...route.plan,plannedMinutes:minutes},startedAt));
      setNow(startedAt);
      const session=next.sessions[next.sessions.length-1];
      if(session)navigate({name:'focus',id:session.id},true);
    }} />;
    if(route.name==='focus'){
      const session=data.sessions.find(item=>item.id===route.id);
      if(!session)return <MissingScreen onBack={()=>goTab('home')} />;
      return <FocusScreen session={session} now={now} onFinish={()=>complete(session)} onLeave={()=>goTab('home')} />;
    }
    if(route.name==='reflection'){
      const session=data.sessions.find(item=>item.id===route.id);
      if(!session)return <MissingScreen onBack={()=>goTab('home')} />;
      return <ReflectionScreen session={session} onAnswer={answer=>saveReflection(session,answer)} />;
    }
    return <SettingsScreen onReset={askReset} onExport={askExport} onImport={()=>void chooseImport()} backupBusy={backupBusy} hasActiveSession={!!active} backupMessage={backupMessage} encrypted={store.localStorageProtection==='encrypted'} />;
  }

  const loaded=!store.loading&&store.recovery.length===0;
  return <SafeAreaView style={styles.safe}>
    <View style={styles.app}>
      <View style={styles.header}>
        {loaded&&data.onboardingComplete&&nested?<Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={back} style={styles.iconButton}><ArrowLeft size={21} color={colors.ink} /></Pressable>:null}
        <AppText style={styles.wordmark}>elsewhere.</AppText>
        {loaded&&data.onboardingComplete?<Pressable accessibilityRole="button" accessibilityLabel={route.name==='settings'?'Close settings':'Settings'} onPress={()=>route.name==='settings'?back():navigate({name:'settings'})} style={styles.iconButton}>{route.name==='settings'?<X size={21} color={colors.ink} />:<SlidersHorizontal size={21} color={colors.ink} />}</Pressable>:null}
      </View>

      {store.loading?<View style={styles.loading}><ActivityIndicator size="large" color={colors.deepGreen} /><AppText style={styles.muted}>A little room for you…</AppText></View>:store.recovery.length?<View style={styles.recovery}><EmptyState title="Let's open this safely." description={store.recovery.join(' ')} />{error?<AppText accessibilityRole="alert">{error}</AppText>:null}<PrimaryButton label="Try again" disabled={backupBusy} onPress={()=>{restored.current=false;void store.reload();}} /><TextButton label="Import a backup" disabled={backupBusy} onPress={()=>void chooseImport()} /><TextButton label="Start fresh" disabled={backupBusy} onPress={askReset} /></View>:!data.onboardingComplete?<ScrollView contentContainerStyle={styles.grow}><Onboarding onStart={()=>attempt(()=>{apply(current=>({...current,onboardingComplete:true}));})} /></ScrollView>:<>
        {!store.storageError?<View style={styles.saveStatus}><AppText variant="caption" accessibilityLiveRegion="polite">{store.saveState==='saving'?'Saving changes…':'Saved on this device'}</AppText></View>:null}
        {store.storageError?<View style={styles.notice}><AppText variant="caption" accessibilityRole="alert">{store.storageError}</AppText><TextButton label="Retry saving" onPress={store.retrySave} /></View>:null}
        {error?<View style={styles.notice}><AppText accessibilityRole="alert">{error}</AppText><TextButton label="Dismiss" onPress={()=>setError('')} /></View>:null}
        {backupMessage&&route.name!=='settings'?<View style={styles.notice}><AppText accessibilityLiveRegion="polite" variant="caption">{backupMessage}</AppText><TextButton label="Dismiss" onPress={()=>setBackupMessage('')} /></View>:null}
        {active&&route.name!=='focus'?<Pressable style={styles.activeNotice} accessibilityRole="button" accessibilityLabel="Return to your running focus session" onPress={()=>navigate({name:'focus',id:active.id})}><Play size={15} color={colors.ink} /><AppText variant="caption" style={styles.activeText}>Your time is running</AppText><AppText variant="caption" style={styles.activeText}>Return →</AppText></Pressable>:null}
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS==='ios'?'padding':undefined}>
          <ScrollView ref={scroll} key={route.name+('id' in route?route.id:'')} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.grow} showsVerticalScrollIndicator={false}>{renderRoute()}</ScrollView>
        </KeyboardAvoidingView>
        {!quiet?<View style={styles.nav}>{tabs.map(tab=>{const Icon=tab.icon;const selected=selectedTab===tab.id;return <Pressable key={tab.id} accessibilityRole="tab" accessibilityState={{selected}} accessibilityLabel={tab.label} onPress={()=>goTab(tab.id)} style={[styles.navButton,selected&&styles.navSelected]}><Icon size={18} color={colors.ink} /><AppText variant="label" style={styles.navLabel}>{tab.label}</AppText></Pressable>;})}</View>:null}
      </>}
    </View>
    <Modal transparent visible={!!confirmation} animationType="none" onRequestClose={()=>{if(!confirmBusy)setConfirmation(null);}}>
      <View style={styles.modalOverlay}><View accessibilityViewIsModal style={styles.modalCard}><ScrollView contentContainerStyle={styles.modalContent}><AppText variant="heading">{confirmation?.title}</AppText><AppText style={styles.muted}>{confirmation?.message}</AppText>{error?<AppText accessibilityRole="alert">{error}</AppText>:null}<PrimaryButton label={confirmBusy?'Working…':confirmation?.label} disabled={confirmBusy} onPress={()=>{
        if(!confirmation||confirmBusy)return;
        const action=confirmation.action;setError('');setConfirmBusy(true);
        Promise.resolve().then(action).then(()=>setConfirmation(null)).catch(cause=>setError(errorMessage(cause))).finally(()=>setConfirmBusy(false));
      }} /><TextButton label="Keep things as they are" disabled={confirmBusy} onPress={()=>setConfirmation(null)} /></ScrollView></View></View>
    </Modal>
  </SafeAreaView>;
}

function Onboarding({onStart}:{onStart:()=>void}) {
  return <View style={styles.onboarding}><AppText variant="caption" style={styles.kicker}>A LITTLE MORE YOU</AppText><AppText variant="hero">Your day.</AppText><View style={styles.accent}><AppText variant="accent" style={styles.accentText}>Your way.</AppText></View><BookCollage /><AppText variant="heading">Make room for what matters to you.</AppText><AppText style={styles.muted}>A small goal. A little focused time. Something you choose to do.</AppText><PrimaryButton onPress={onStart}><AppText variant="label" style={styles.light}>Let's start small</AppText><ArrowRight size={19} color={colors.paper} /></PrimaryButton><AppText variant="caption">No account needed. Your goals stay on this device.</AppText></View>;
}

function MissingScreen({onBack}:{onBack:()=>void}) {
  return <View style={styles.padded}><EmptyState title="Let's start here." description="That item is no longer available." /><PrimaryButton label="Go back" onPress={onBack} /></View>;
}

function SessionHistory({data,onOpen}:{data:AppData;onOpen:(session:FocusSession)=>void}) {
  const sessions=data.sessions.filter(session=>session.status!=='active').slice(-8).reverse();
  if(!sessions.length)return null;
  return <View style={styles.history}><AppText variant="heading">Time you made room for</AppText><AppText variant="caption">Session plans are separate from confirmed goal progress.</AppText>{sessions.map(session=><Pressable key={session.id} style={styles.historyRow} accessibilityRole="button" accessibilityLabel={`View session: ${session.title}`} onPress={()=>onOpen(session)}><View style={styles.fill}><AppText variant="label">{session.title}</AppText><AppText variant="caption">{dateLabel(session.startedAt)} · {session.plannedMinutes} min planned · {session.status==='ended-early'?'finished early':'timer complete'}</AppText></View><ArrowRight size={18} color={colors.deepGreen} /></Pressable>)}</View>;
}

const styles=StyleSheet.create({
  saveStatus:{paddingHorizontal:space.lg,paddingBottom:space.xs},
  safe:{flex:1,backgroundColor:colors.cream},app:{flex:1,width:'100%',maxWidth:480,alignSelf:'center',backgroundColor:colors.cream},grow:{flexGrow:1},fill:{flex:1},header:{paddingHorizontal:space.lg,paddingTop:space.sm,paddingBottom:space.sm,flexDirection:'row',alignItems:'center',gap:space.xs},wordmark:{fontSize:27,fontWeight:'800',letterSpacing:-1.6,flex:1},iconButton:{minWidth:44,minHeight:44,borderRadius:radii.pill,alignItems:'center',justifyContent:'center'},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:space.md},muted:{color:colors.muted},recovery:{padding:space.lg,gap:space.md},padded:{padding:space.lg,gap:space.lg},notice:{marginHorizontal:space.lg,padding:space.md,borderWidth:1,borderColor:colors.muted,borderRadius:radii.md,backgroundColor:colors.paper},activeNotice:{marginHorizontal:space.lg,marginBottom:space.md,paddingHorizontal:space.md,paddingVertical:space.sm,backgroundColor:colors.lime,borderRadius:radii.pill,flexDirection:'row',gap:space.sm,alignItems:'center',minHeight:44},activeText:{color:colors.ink,flexShrink:1},nav:{flexDirection:'row',paddingHorizontal:space.md,paddingTop:space.sm,paddingBottom:space.sm,gap:space.xs},navButton:{flex:1,minHeight:49,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:space.xs,borderRadius:radii.pill,paddingHorizontal:space.xs},navSelected:{backgroundColor:colors.lime},navLabel:{fontSize:13,flexShrink:1,textAlign:'center'},onboarding:{padding:space.lg,gap:space.md},kicker:{letterSpacing:1.6,fontSize:11,fontWeight:'700'},accent:{alignSelf:'flex-start',backgroundColor:colors.lime,transform:[{rotate:'-3deg'}],paddingHorizontal:space.sm,marginBottom:space.sm},accentText:{fontSize:58,lineHeight:66},light:{color:colors.paper},modalOverlay:{flex:1,backgroundColor:'#233d2f88',padding:space.lg,alignItems:'center',justifyContent:'center'},modalCard:{width:'100%',maxWidth:400,maxHeight:'90%',backgroundColor:colors.cream,borderRadius:radii.xl,overflow:'hidden'},modalContent:{padding:space.lg,gap:space.md},settingsCard:{gap:space.md},history:{padding:space.lg,paddingTop:0,gap:space.md},historyRow:{paddingVertical:space.md,borderBottomWidth:1,borderBottomColor:colors.line,flexDirection:'row',alignItems:'center',gap:space.md},
});
