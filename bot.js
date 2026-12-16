'use strict';
/** ميوزك النيبة 1.3.0 — لوحة مالك وإدارة حسابات التشغيل ومحرك مكالمات تيليگرام. */
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { execFileSync } = require('child_process');
const { Telegraf, Markup } = require('telegraf');

// ==================== الإعدادات الأساسية ====================
// ضع بيانات جديدة هنا فقط. ألغِ التوكن القديم الذي انكشف سابقاً ولا ترسله بالمحادثة.
const BOT_TOKEN = 'PUT_NEW_BOT_TOKEN_HERE';
const API_ID = 0; // API ID من my.telegram.org/apps
const API_HASH = 'PUT_API_HASH_HERE';
const OWNER_ID = 8076760353;
const RIGHTS = '@LinkAlNiba';
// ============================================================
const ENGINE_DIR = path.join(__dirname, '.music_engine_runtime');
const GO_MOD = 'module music-alniba/engine\n\ngo 1.26.0\n\nrequire github.com/amarnathcjd/gortc v0.1.5\n';
const GO_MAIN = "package main\nimport (\n \"bufio\"\n \"context\"\n \"encoding/json\"\n \"errors\"\n \"fmt\"\n \"log\"\n \"os\"\n \"os/signal\"\n \"path/filepath\"\n \"strconv\"\n \"strings\"\n \"sync\"\n \"syscall\"\n \"github.com/amarnathcjd/gogram/telegram\"\n \"github.com/amarnathcjd/gortc\"\n)\ntype Command struct { Action string `json:\"action\"`; Chat string `json:\"chat\"`; URL string `json:\"url\"`; Account string `json:\"account\"` }\ntype Account struct { ID string; Client *telegram.Client; Busy string }\ntype Playback struct { Call *gortc.Call; Cancel context.CancelFunc; Account *Account }\nvar ( accounts []*Account; calls=map[string]*Playback{}; mu sync.Mutex; appID int; appHash string )\nfunc emit(v any){ b,_:=json.Marshal(v); fmt.Println(string(b)) }\nfunc loadAccounts() error {\n files,err:=filepath.Glob(\"accounts/*.session\"); if err!=nil{return err}\n for _,f:=range files { id:=strings.TrimSuffix(filepath.Base(f),\".session\"); c,e:=telegram.NewClient(telegram.ClientConfig{AppID:int32(appID),AppHash:appHash,Session:f}); if e!=nil{log.Printf(\"account %s init: %v\",id,e);continue}; if _,e=c.Conn();e!=nil{log.Printf(\"account %s connect: %v\",id,e);continue}; me,e:=c.GetMe();if e!=nil{log.Printf(\"account %s not authorized: %v\",id,e);continue};log.Printf(\"account %s ready: id=%d\",id,me.ID);accounts=append(accounts,&Account{ID:id,Client:c}) }\n if len(accounts)==0{return errors.New(\"no authorized playback accounts\")};return nil\n}\nfunc acquire(id string)*Account{mu.Lock();defer mu.Unlock();for _,a:=range accounts{if a.Busy==\"\"&&(id==\"\"||a.ID==id){a.Busy=\"busy\";return a}};return nil}\nfunc release(a *Account){if a==nil{return};mu.Lock();a.Busy=\"\";mu.Unlock()}\nfunc startPlay(cmd Command) error {\n mu.Lock();if calls[cmd.Chat]!=nil{mu.Unlock();return errors.New(\"group already has an active stream\")};mu.Unlock()\n a:=acquire(cmd.Account);if a==nil{return errors.New(\"no free authorized playback account; add another account for concurrent groups\")}\n call:=gortc.NewCall(a.Client);ctx,cancel:=context.WithCancel(context.Background());p:=&Playback{Call:call,Cancel:cancel,Account:a}\n mu.Lock();calls[cmd.Chat]=p;mu.Unlock()\n call.OnConnected(func(){go func(){err:=call.Stream(ctx,gortc.FromURL(cmd.URL));if err!=nil&&!errors.Is(err,context.Canceled){emit(map[string]any{\"event\":\"stream_error\",\"chat\":cmd.Chat,\"error\":err.Error()})};_=call.Leave();cancel();release(a);mu.Lock();if calls[cmd.Chat]==p{delete(calls,cmd.Chat)};mu.Unlock();emit(map[string]any{\"event\":\"stream_ended\",\"chat\":cmd.Chat})}()})\n var target any=cmd.Chat;if n,e:=strconv.ParseInt(cmd.Chat,10,64);e==nil{target=n}\n if err:=call.Join(target);err!=nil{cancel();release(a);mu.Lock();delete(calls,cmd.Chat);mu.Unlock();return fmt.Errorf(\"join group call: %w\",err)}\n emit(map[string]any{\"event\":\"playing\",\"chat\":cmd.Chat,\"account\":a.ID});return nil\n}\nfunc stop(chat string)error{mu.Lock();p:=calls[chat];mu.Unlock();if p==nil{return errors.New(\"no active playback in this group\")};p.Cancel();_=p.Call.Leave();return nil}\nfunc handle(c Command)error{switch c.Action{case \"play\":return startPlay(c);case \"stop\",\"skip\":return stop(c.Chat);case \"status\":mu.Lock();defer mu.Unlock();if calls[c.Chat]!=nil{emit(map[string]any{\"event\":\"status\",\"chat\":c.Chat,\"playing\":true,\"account\":calls[c.Chat].Account.ID})}else{emit(map[string]any{\"event\":\"status\",\"chat\":c.Chat,\"playing\":false})};return nil;default:return fmt.Errorf(\"unknown action %q\",c.Action)}}\nfunc main(){appID=__API_ID__;appHash=__API_HASH__;if appID==0||appHash==\"PUT_API_HASH_HERE\"{log.Fatal(\"configure API_ID/API_HASH in bot.js\")};if err:=loadAccounts();err!=nil{log.Printf(\"ENGINE READY WITHOUT ACCOUNTS: %v\",err)};sig:=make(chan os.Signal,1);signal.Notify(sig,syscall.SIGINT,syscall.SIGTERM);go func(){<-sig;mu.Lock();for _,p:=range calls{p.Cancel();_=p.Call.Leave()};mu.Unlock();os.Exit(0)}();emit(map[string]any{\"event\":\"ready\",\"accounts\":len(accounts)});scanner:=bufio.NewScanner(os.Stdin);scanner.Buffer(make([]byte,4096),2*1024*1024);for scanner.Scan(){var c Command;if e:=json.Unmarshal(scanner.Bytes(),&c);e!=nil{emit(map[string]any{\"event\":\"error\",\"error\":e.Error()});continue};if e:=handle(c);e!=nil{emit(map[string]any{\"event\":\"error\",\"chat\":c.Chat,\"error\":e.Error()})}}}\n";
const GO_LOGIN = "package main\nimport(\"log\";\"os\";\"path/filepath\";\"github.com/amarnathcjd/gogram/telegram\")\nfunc main(){const apiID=__API_ID__;const apiHash=__API_HASH__;if apiID==0||apiHash==\"PUT_API_HASH_HERE\"{log.Fatal(\"API_ID/API_HASH غير مضبوطين\")};if len(os.Args)<2{log.Fatal(\"missing session path\")};if err:=os.MkdirAll(\"accounts\",0700);err!=nil{log.Fatal(err)};session:=filepath.Clean(os.Args[1]);if filepath.Dir(session)!=\"accounts\"{log.Fatal(\"invalid session path\")};client,err:=telegram.NewClient(telegram.ClientConfig{AppID:int32(apiID),AppHash:apiHash,Session:session});if err!=nil{log.Fatal(err)};if _,err=client.Conn();err!=nil{log.Fatal(err)};log.Println(\"أدخل رقم الهاتف مع رمز الدولة، ثم رمز تيليگرام وكلمة مرور التحقق إن طُلبت.\");client.AuthPrompt();me,err:=client.GetMe();if err!=nil{log.Fatal(\"تعذر تأكيد الحساب: \",err)};if err:=os.Chmod(session,0600);err!=nil{log.Println(\"session chmod:\",err)};log.Printf(\"AUTH_SUCCESS:%d\",me.ID)}\n";
function configuredGo(source) {
 return source.replaceAll('__API_ID__',String(Number(API_ID))).replaceAll('__API_HASH__',JSON.stringify(API_HASH)).replace('appID=0 // ضع API_ID هنا من my.telegram.org/apps',`appID=${Number(API_ID)}`).replace('appHash="PUT_API_HASH_HERE" // ضع API_HASH هنا ولا تشاركه',`appHash=${JSON.stringify(API_HASH)}`);
}

function ensureGo() {
 const toolDir=path.join(__dirname,'.go_toolchain_runtime');
 const legacyToolDir=path.join(ENGINE_DIR,'toolchain');
 fs.mkdirSync(toolDir,{recursive:true});
 // Older 1.3.0 placed the Go distribution inside the Go module. Go then
 // scanned GOROOT/test as project source and go mod tidy failed with malformed imports.
 // Move that already-downloaded distribution out of the module before running Go commands.
 if(fs.existsSync(path.join(legacyToolDir,'go','bin','go')) && !fs.existsSync(path.join(toolDir,'go','bin','go'))){
  fs.renameSync(path.join(legacyToolDir,'go'),path.join(toolDir,'go'));
 }
 if(fs.existsSync(legacyToolDir))fs.rmSync(legacyToolDir,{recursive:true,force:true});
 const localGo=path.join(toolDir,'go','bin','go');
 if(fs.existsSync(localGo)){
  process.env.GOROOT=path.join(toolDir,'go');
  process.env.PATH=path.dirname(localGo)+path.delimiter+(process.env.PATH||'');
  execFileSync(localGo,['version'],{stdio:'inherit'});
  return;
 }
 try { execFileSync('go',['version'],{stdio:'ignore'}); return; } catch {}
 const arch=process.arch==='arm64'?'arm64':process.arch==='x64'?'amd64':null;
 if(process.platform!=='linux'||!arch)throw new Error('Go غير مثبت، والتنزيل التلقائي مدعوم على Linux amd64/arm64 فقط.');
 const goBin=path.join(toolDir,'go','bin');
 const archive=path.join(toolDir,`go1.26.0.linux-${arch}.tar.gz`);
 console.log('تنزيل Go 1.26 تلقائياً لأول تشغيل...');
 execFileSync('curl',['-fL','--retry','3','--connect-timeout','20',`https://go.dev/dl/go1.26.0.linux-${arch}.tar.gz`,'-o',archive],{stdio:'inherit'});
 execFileSync('tar',['-xzf',archive,'-C',toolDir],{stdio:'inherit'});
 try{fs.unlinkSync(archive)}catch{}
 process.env.GOROOT=path.join(toolDir,'go');
 process.env.PATH=goBin+path.delimiter+(process.env.PATH||'');
 execFileSync(localGo,['version'],{stdio:'inherit'});
}
function buildEngine() {
  if (!API_ID || API_HASH === 'PUT_API_HASH_HERE') throw new Error('أكمل API_ID و API_HASH بأعلى bot.js.');
  ensureGo();
  fs.mkdirSync(ENGINE_DIR, {recursive:true});
  fs.writeFileSync(path.join(ENGINE_DIR,'go.mod'), GO_MOD);
  fs.writeFileSync(path.join(ENGINE_DIR,'main.go'), configuredGo(GO_MAIN));
  fs.writeFileSync(path.join(ENGINE_DIR,'login.go'), configuredGo(GO_LOGIN));
  console.log('جاري تجهيز محرك المكالمات لأول تشغيل (Go 1.26)...');
  const goCmd=process.env.GOROOT?path.join(process.env.GOROOT,'bin','go'):'go';
  // The module root must contain only module source; Go's own test tree is stored beside it.
  fs.rmSync(path.join(ENGINE_DIR,'toolchain'),{recursive:true,force:true});
  execFileSync(goCmd,['mod','tidy'],{cwd:ENGINE_DIR,stdio:'inherit',env:process.env});
  execFileSync(goCmd,['build','-trimpath','-o',path.join(ENGINE_DIR,'music-engine'),'.'],{cwd:ENGINE_DIR,stdio:'inherit',env:process.env});
  execFileSync(goCmd,['build','-trimpath','-o',path.join(ENGINE_DIR,'account-login'),'login.go'],{cwd:ENGINE_DIR,stdio:'inherit',env:process.env});
}

// Node.js built-in SQLite: avoids native better-sqlite3 bindings on Wispbyte/Node 26.
const { DatabaseSync } = require('node:sqlite');
const yts = require('yt-search');
const youtubedl = require('youtube-dl-exec');
const os = require('os');

const ROOT = __dirname;
const DB = new DatabaseSync(path.join(ROOT, 'music_alniba.sqlite'));
DB.exec('PRAGMA journal_mode=WAL;');
DB.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, first_seen TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS groups(id TEXT PRIMARY KEY,title TEXT,active INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS queue(id INTEGER PRIMARY KEY AUTOINCREMENT,chat_id TEXT NOT NULL,title TEXT NOT NULL,url TEXT NOT NULL,requester INTEGER NOT NULL,status TEXT DEFAULT 'queued',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY AUTOINCREMENT,file TEXT UNIQUE,added_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS queue_group ON queue(chat_id,status,id);
`);
const q=(s,...a)=>DB.prepare(s).all(...a), one=(s,...a)=>DB.prepare(s).get(...a), run=(s,...a)=>DB.prepare(s).run(...a);
const isOwner=ctx=>ctx.from?.id===OWNER_ID;
const getText=(k,d)=>one('SELECT v FROM settings WHERE k=?',k)?.v ?? d;
const setText=(k,v)=>run('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,v);
const pending=new Map(), results=new Map(), active=new Map(), suppressNext=new Set();
const DEFAULT_TEXTS={
 welcome:'أهلاً وسهلاً، أنا ميوزك النيبة، تحب تضيفني لمجموعتك؟',
 empty:'ما حصلت نتائج لهذا البحث.',
 queued:'انضافت الأغنية للطابور.',
 playing:'دا يشتغل هسه:',
 stopped:'تم إيقاف التشغيل.',
 skipped:'تم تخطي الأغنية.',
 error:'صار خطأ أثناء تنفيذ الطلب.',
 searching:'⏳ جاري البحث عن الأغنية...',
 searchResults:'🎵 نتائج البحث — اختار الأغنية:',
 searchError:'تعذر إكمال البحث، حاول مرة ثانية.'
};
const textValue=k=>getText(k,DEFAULT_TEXTS[k]??'');
if(BOT_TOKEN==='PUT_NEW_BOT_TOKEN_HERE') throw new Error('ضع توكن بوت جديد داخل BOT_TOKEN في bot.js');
const bot=new Telegraf(BOT_TOKEN);
// Telegram returns 400 when an edit repeats identical text/markup; treat it as a harmless no-op.
async function safeEdit(ctx, text, extra){try{return await ctx.editMessageText(text,extra);}catch(e){if(e?.response?.error_code===400 && /message is not modified/i.test(e?.response?.description||e.message||''))return;throw e;}}
async function safeEditById(chatId,messageId,text,extra){try{return await bot.telegram.editMessageText(chatId,messageId,undefined,text,extra);}catch(e){if(e?.response?.error_code===400 && /message is not modified/i.test(e?.response?.description||e.message||''))return;throw e;}}

function panel(){return Markup.inlineKeyboard([
 [Markup.button.callback('👥 المستخدمين','p:users'),Markup.button.callback('💬 المجموعات','p:groups')],
 [Markup.button.callback('🎧 حسابات التشغيل','p:accounts')],
 [Markup.button.callback('✏️ تعديل النصوص','p:texts')]
]);}
function accountPanel(){return Markup.inlineKeyboard([
 [Markup.button.callback('➕ إضافة حساب برقم الهاتف','a:upload')],
 [Markup.button.callback('📋 عرض الحسابات','a:list')],
 [Markup.button.callback('⬅️ رجوع','p:home')]
]);}
const textKeys=[['welcome','الترحيب'],['empty','لا توجد نتائج'],['queued','إضافة للطابور'],['playing','بدء التشغيل'],['stopped','إيقاف التشغيل'],['skipped','تخطي الأغنية'],['error','رسالة الخطأ'],['searching','رسالة جاري البحث'],['searchResults','عنوان نتائج البحث'],['searchError','خطأ البحث']];
function textPanel(){return Markup.inlineKeyboard([...textKeys.map(([k,n])=>[Markup.button.callback(`✏️ ${n}`,`t:${k}`)]),[Markup.button.callback('⬅️ رجوع','p:home')]]);}
function remember(ctx){run('INSERT OR IGNORE INTO users(id) VALUES(?)',ctx.from.id);if(ctx.chat.type!=='private')run('INSERT INTO groups(id,title) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title',String(ctx.chat.id),ctx.chat.title||'');}
function sendEngine(obj){if(!engine||engine.killed)return false;engine.stdin.write(JSON.stringify(obj)+'\n');return true;}
function resolveAudio(url){
 const r=spawnSync(youtubedl.execPath,['--no-warnings','--no-playlist','-f','bestaudio[ext=m4a]/bestaudio','-g',url],{encoding:'utf8',timeout:90000,maxBuffer:2*1024*1024});
 if(r.status!==0||!r.stdout.trim())throw new Error((r.stderr||'تعذر استخراج رابط الصوت. تأكد من تثبيت yt-dlp.').slice(-500));
 return r.stdout.trim().split(/\r?\n/)[0];
}
function nextSong(chat){
 chat=String(chat); if(active.has(chat))return;
 const item=one("SELECT * FROM queue WHERE chat_id=? AND status='queued' ORDER BY id LIMIT 1",chat);
 if(!item)return;
 let audio;
 try{audio=resolveAudio(item.url);}catch(e){run("UPDATE queue SET status='failed' WHERE id=?",item.id);bot.telegram.sendMessage(chat,`تعذر تجهيز الصوت: ${e.message}`).catch(()=>{});return nextSong(chat);}
 if(!sendEngine({action:'play',chat,url:audio})){bot.telegram.sendMessage(chat,`محرك المكالمات غير جاهز حالياً. راجع سجل الاستضافة.\n${RIGHTS}`).catch(()=>{});return;}
 run("UPDATE queue SET status='playing' WHERE id=?",item.id);
 active.set(chat,item.id);
 bot.telegram.sendMessage(chat,`${getText('playing','دا يشتغل هسه:')}\n${item.title}\n${RIGHTS}`).catch(()=>{});
}
let engine;
function startEngine(){
 const bin=path.join(ENGINE_DIR,'music-engine');
 if(!fs.existsSync(bin)){try{buildEngine();}catch(e){console.error('فشل بناء محرك الصوت:',e.code==='ENOENT'?'تعذر العثور على أداة مطلوبة للتجهيز التلقائي (curl أو tar أو Go).':e.message);return;}}
 const ffmpegPath=require('ffmpeg-static');const env={...process.env};if(ffmpegPath)env.PATH=path.dirname(ffmpegPath)+path.delimiter+(env.PATH||'');engine=spawn(bin,[],{cwd:ROOT,env,stdio:['pipe','pipe','inherit']});
 let buf='';engine.stdout.setEncoding('utf8');engine.stdout.on('data',chunk=>{
  buf+=chunk;let lines=buf.split(/\r?\n/);buf=lines.pop();
  for(const line of lines){if(!line.trim())continue;let e;try{e=JSON.parse(line)}catch{continue;}
   if(e.event==='ready')console.log('Audio engine ready; accounts:',e.accounts);
   if(e.event==='stream_ended'){const chat=String(e.chat);const id=active.get(chat);if(id){run("UPDATE queue SET status='done' WHERE id=? AND status='playing'",id);active.delete(chat);}if(suppressNext.delete(chat))continue;setTimeout(()=>nextSong(chat),400);}
   if(e.event==='stream_error'){console.error(e.error);const id=active.get(String(e.chat));if(id)run("UPDATE queue SET status='failed' WHERE id=?",id);active.delete(String(e.chat));setTimeout(()=>nextSong(e.chat),500);}
   if(e.event==='error'){console.error('Engine:',e.error);const chat=String(e.chat||'');const id=active.get(chat);if(id){run("UPDATE queue SET status='failed' WHERE id=? AND status='playing'",id);active.delete(chat);bot.telegram.sendMessage(chat,`تعذر بدء تشغيل الأغنية: ${String(e.error||'خطأ بالمحرك').slice(0,220)}\n${RIGHTS}`).catch(()=>{});}}
  }
 });
 engine.on('exit',(c)=>{console.error('Audio engine exited:',c);engine=null;});
}
function isGroupAdmin(ctx){return ctx.getChatMember(ctx.from.id).then(m=>['creator','administrator'].includes(m.status)).catch(()=>false);}
async function search(ctx,term,mode){
 const status=await ctx.reply(`${textValue('searching')}\n${RIGHTS}`);
 try{
  const r=await yts(term);const videos=(r.videos||[]).slice(0,6);
  if(!videos.length)return safeEditById(ctx.chat.id,status.message_id,textValue('empty'));
  const key=`${ctx.chat.id}_${ctx.from.id}_${Date.now()}`;
  results.set(key,{videos,mode,chat:String(ctx.chat.id),owner:ctx.from.id});
  const keyboard=Markup.inlineKeyboard(videos.map((v,i)=>[Markup.button.callback(`${i+1}. ${v.title.slice(0,48)}`,`s:${key}:${i}`)]));
  return safeEditById(ctx.chat.id,status.message_id,`${textValue('searchResults')}\n${RIGHTS}`,keyboard);
 }catch(e){
  console.error('SEARCH ERROR:',e);
  return safeEditById(ctx.chat.id,status.message_id,`${textValue('searchError')}\n${String(e.message||e).slice(0,180)}\n${RIGHTS}`);
 }
}

bot.start(async ctx=>{remember(ctx);if(isOwner(ctx))return ctx.reply('لوحة مالك ميوزك النيبة',panel());return ctx.reply(getText('welcome','أهلاً وسهلاً، أنا ميوزك النيبة، تحب تضيفني لمجموعتك؟'),Markup.inlineKeyboard([[Markup.button.url('إضافة إلى مجموعتي',`https://t.me/${bot.botInfo.username}?startgroup=true`)]]));});
bot.action(/^p:(.+)$/,async ctx=>{
 if(!isOwner(ctx))return ctx.answerCbQuery('غير مصرح');
 const k=ctx.match[1];
 if(k==='home')return safeEdit(ctx,'👑 لوحة مالك ميوزك النيبة',panel());
 if(k==='accounts')return safeEdit(ctx,'🎧 إدارة حسابات التشغيل\nأضف حساباً برقم الهاتف ورمز الدخول من هذه اللوحة، أو اعرض الحسابات المسجلة.',accountPanel());
 if(k==='texts')return safeEdit(ctx,'✏️ اختار النص الذي تريد تعديله. تظهر القيمة الافتراضية حتى قبل حفظ أي تعديل:',textPanel());
 if(k==='users')return ctx.editMessageText(`👥 عدد المستخدمين: ${one('SELECT COUNT(*) n FROM users').n}`,Markup.inlineKeyboard([[Markup.button.callback('⬅️ رجوع','p:home')]]));
 if(k==='groups'){const a=q('SELECT id,title FROM groups ORDER BY title');return ctx.editMessageText(a.length?a.map(x=>`${x.title||'مجموعة'} — ${x.id}`).join('\n'):'لا توجد مجموعات مسجلة.',Markup.inlineKeyboard([[Markup.button.callback('⬅️ رجوع','p:home')]]));}
});
let loginProcess=null,loginPanel=null,loginOutput='';
function updateLoginPanel(extra=''){if(!loginPanel)return;const body=`🔐 إضافة حساب تشغيل\n\n${extra||loginOutput||'انتظر مطالبة رقم الهاتف.'}\n\nأرسل خطوات تسجيل الدخول هنا برسائل خاصة. تُحذف رسائل الإدخال بعد استلامها. /cancel للإلغاء.`;safeEditById(loginPanel.chatId,loginPanel.messageId,body,Markup.inlineKeyboard([[Markup.button.callback('إلغاء','a:login_cancel')],[Markup.button.callback('⬅️ رجوع','p:accounts')]])).catch(()=>{});}
function beginAccountLogin(ctx){if(loginProcess)return ctx.answerCbQuery('هناك عملية تسجيل حساب جارية بالفعل.');if(!API_ID||API_HASH==='PUT_API_HASH_HERE')return ctx.editMessageText('أكمل API_ID وAPI_HASH في قسم الإعدادات أعلى bot.js أولاً.',accountPanel());try{buildEngine();const sessionName=`accounts/account-${Date.now()}.session`;const child=spawn(path.join(ENGINE_DIR,'account-login'),[sessionName],{cwd:ROOT,stdio:['pipe','pipe','pipe']});loginProcess=child;loginPanel={chatId:ctx.chat.id,messageId:ctx.callbackQuery.message.message_id,sessionName};loginOutput='⏳ بدأ تسجيل الدخول. أدخل رقم الهاتف مع رمز الدولة عندما تظهر المطالبة.';updateLoginPanel(loginOutput);const consume=chunk=>{const clean=String(chunk).replace(/\\u001b\\[[0-9;]*m/g,'').replace(/[\\r\\n]+/g,' ').trim();if(clean){loginOutput=clean.slice(-1200);updateLoginPanel(loginOutput);}};child.stdout.on('data',consume);child.stderr.on('data',consume);child.on('error',err=>{loginProcess=null;loginOutput=`تعذر تشغيل تسجيل الدخول: ${err.message}`;updateLoginPanel(loginOutput);});child.on('exit',code=>{const sessionPath=path.join(ROOT,sessionName);loginProcess=null;if(code===0&&fs.existsSync(sessionPath)&&fs.statSync(sessionPath).size>100){try{fs.chmodSync(sessionPath,0o600);run('INSERT OR IGNORE INTO accounts(file) VALUES(?)',sessionName);}catch{}loginOutput='✅ تم تسجيل الحساب وحفظ جلسته. جارٍ إعادة تشغيل محرك المكالمات.';updateLoginPanel(loginOutput);if(engine){engine.kill('SIGTERM');engine=null;setTimeout(startEngine,1800);}else startEngine();}else{try{if(fs.existsSync(sessionPath))fs.unlinkSync(sessionPath);}catch{}loginOutput=`❌ لم يكتمل تسجيل الحساب (رمز الخروج ${code}). أعد المحاولة.`;updateLoginPanel(loginOutput);}});}catch(e){loginProcess=null;return safeEdit(ctx,`فشل بدء تسجيل الحساب: ${e.message}`,accountPanel());}}
bot.action('a:upload',async ctx=>{if(!isOwner(ctx)||ctx.chat.type!=='private')return ctx.answerCbQuery('غير مصرح');await ctx.answerCbQuery();return beginAccountLogin(ctx);});
bot.action('a:login_cancel',async ctx=>{if(!isOwner(ctx))return ctx.answerCbQuery('غير مصرح');if(loginProcess){loginProcess.kill('SIGTERM');loginProcess=null;}loginPanel=null;return ctx.editMessageText('تم إلغاء تسجيل الحساب.',accountPanel());});
bot.action('a:list',async ctx=>{if(!isOwner(ctx))return ctx.answerCbQuery('غير مصرح');const files=fs.existsSync(path.join(ROOT,'accounts'))?fs.readdirSync(path.join(ROOT,'accounts')).filter(x=>x.endsWith('.session')):[];return ctx.editMessageText(files.length?`📋 حسابات التشغيل (${files.length})\\n\\n${files.map((x,i)=>`${i+1}. ${x}`).join('\\n')}`:'لا توجد حسابات تشغيل مسجلة.',accountPanel());});
bot.action(/^t:(.+)$/,async ctx=>{
 if(!isOwner(ctx))return ctx.answerCbQuery('غير مصرح');
 const key=ctx.match[1];
 if(!Object.hasOwn(DEFAULT_TEXTS,key))return ctx.answerCbQuery('هذا النص غير معروف.');
 pending.set(ctx.from.id,{kind:'text',key,chatId:ctx.chat.id,messageId:ctx.callbackQuery.message.message_id});
 await ctx.answerCbQuery();
 return ctx.editMessageText(`✏️ تعديل: ${textKeys.find(x=>x[0]===key)?.[1]||key}\n\n**النص الحالي:**\n${textValue(key)}\n\nأرسل النص الجديد برسالة، أو /cancel للإلغاء.`,{parse_mode:'Markdown',...Markup.inlineKeyboard([[Markup.button.callback('⬅️ رجوع للنصوص','p:texts')]])});
});
bot.command('cancel',async ctx=>{
 if(isOwner(ctx)&&ctx.chat.type==='private'&&loginProcess){loginProcess.kill('SIGTERM');loginProcess=null;loginPanel=null;try{await ctx.deleteMessage();}catch{}return ctx.reply('تم إلغاء تسجيل الحساب.',accountPanel());}
 const p=pending.get(ctx.from.id);pending.delete(ctx.from.id);
 if(p?.messageId){try{return ctx.telegram.editMessageText(p.chatId,p.messageId,undefined,'✏️ تعديل نصوص البوت',textPanel());}catch{}}
 return ctx.reply('تم إلغاء العملية.',textPanel());
});
bot.on('document',async ctx=>{
 if(!isOwner(ctx)||ctx.chat.type!=='private')return;
 const doc=ctx.message.document; const original=(doc.file_name||'').toLowerCase();
 if(!original.endsWith('.session'))return ctx.reply('أرسل ملف جلسة Gogram بامتداد .session فقط.');
 try{
  const link=await ctx.telegram.getFileLink(doc.file_id); const response=await fetch(link.href);
  if(!response.ok)throw new Error('تعذر تنزيل ملف الجلسة.');
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length<20||bytes.length>1024*1024)throw new Error('حجم ملف الجلسة غير صالح.');
  const dir=path.join(ROOT,'accounts');fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const target=path.join(dir,`uploaded-${Date.now()}.session`);fs.writeFileSync(target,bytes,{mode:0o600,flag:'wx'});
  await ctx.reply('استلمت ملف الجلسة. سأعيد تشغيل محرك الصوت لتحميل الحساب.');
  if(engine){engine.kill('SIGTERM');engine=null;setTimeout(startEngine,1200);}else startEngine();
 }catch(e){await ctx.reply('فشل استيراد الحساب: '+e.message);}
});
bot.on('text',async ctx=>{
 if(isOwner(ctx)&&ctx.chat.type==='private'&&loginProcess){const secret=ctx.message.text;if(secret==='/cancel'){loginProcess.kill('SIGTERM');loginProcess=null;loginPanel=null;try{await ctx.deleteMessage();}catch{}return ctx.reply('تم إلغاء تسجيل الحساب.',accountPanel());}try{loginProcess.stdin.write(secret+'\n');}catch{return ctx.reply('تعذر إرسال خطوة تسجيل الدخول.');}try{await ctx.deleteMessage();}catch{}return;}
 const p=pending.get(ctx.from.id);if(p&&isOwner(ctx)&&ctx.chat.type==='private'){
  if(ctx.message.text==='/cancel'){pending.delete(ctx.from.id);return ctx.reply('تم الإلغاء.',textPanel());}
  if(p.kind==='text'){
   setText(p.key,ctx.message.text);pending.delete(ctx.from.id);
   try{await ctx.telegram.editMessageText(p.chatId,p.messageId,undefined,`✅ تم حفظ النص.\n\n**النص الجديد:**\n${ctx.message.text}`,{parse_mode:'Markdown',...Markup.inlineKeyboard([[Markup.button.callback('⬅️ الرجوع إلى النصوص','p:texts')]])});}catch{}
   return;
  }
 }
 remember(ctx);if(ctx.chat.type==='private')return;
 const s=ctx.message.text.trim();let m=s.match(/^(?:يوت|yt)\s+(.+)$/i);if(m)return search(ctx,m[1],'search');m=s.match(/^تشغيل\s+(.+)$/);if(m)return search(ctx,m[1],'play');
 if(['وقف','ايقاف','تخطي','سكب'].includes(s)){
  if(!isOwner(ctx)&&!await isGroupAdmin(ctx))return ctx.reply('هذا الأمر للمشرفين ومالك المجموعة فقط.');
  const chat=String(ctx.chat.id);if(!active.has(chat))return ctx.reply('ماكو تشغيل حالياً.');
  const id=active.get(chat);if(s==='وقف'||s==='ايقاف'){run("UPDATE queue SET status='stopped' WHERE id=?",id);suppressNext.add(chat);}else run("UPDATE queue SET status='skipped' WHERE id=?",id);
  sendEngine({action:s==='وقف'||s==='ايقاف'?'stop':'skip',chat});return ctx.reply(s==='تخطي'||s==='سكب'?textValue('skipped'):textValue('stopped'));
 }
});
bot.action(/^s:(.+):(\d+)$/,async ctx=>{
 const r=results.get(ctx.match[1]);
 const v=r?.videos?.[Number(ctx.match[2])];
 if(!v)return ctx.answerCbQuery('انتهت صلاحية النتائج. أعد البحث.');
 if(r.owner!==ctx.from.id)return ctx.answerCbQuery('هذه النتائج ليست لطلبك.');
 await ctx.answerCbQuery('تم اختيار الأغنية');
 results.delete(ctx.match[1]);
 if(r.mode==='search'){
  await ctx.editMessageText(`⏳ جاري تجهيز الملف الصوتي:\n${v.title}\n${RIGHTS}`);
  const target=path.join(os.tmpdir(),`alniba-${ctx.chat.id}-${Date.now()}.m4a`);
  try{
   await youtubedl(v.url,{format:'bestaudio[ext=m4a]',output:target,noPlaylist:true,quiet:true,noWarnings:true});
   if(!fs.existsSync(target)||fs.statSync(target).size<1024)throw new Error('لم يتم إنشاء ملف صوتي صالح.');
   await ctx.telegram.sendAudio(ctx.chat.id,{source:target},{title:v.title,performer:'ميوزك النيبة',caption:RIGHTS});
   await ctx.telegram.editMessageText(ctx.chat.id,ctx.callbackQuery.message.message_id,undefined,`✅ تم إرسال الملف الصوتي\n🎵 ${v.title}\n${RIGHTS}`);
  }catch(e){
   await ctx.telegram.editMessageText(ctx.chat.id,ctx.callbackQuery.message.message_id,undefined,`تعذر تجهيز الملف الصوتي: ${String(e.message||e).slice(0,250)}\n${RIGHTS}`);
  }finally{try{if(fs.existsSync(target))fs.unlinkSync(target);}catch{}}
  return;
 }
 run("INSERT INTO queue(chat_id,title,url,requester,status) VALUES(?,?,?,?, 'queued')",r.chat,v.title,v.url,ctx.from.id);
 await ctx.editMessageText(`✅ ${textValue('queued')}\n\n🎵 ${v.title}\n${RIGHTS}\n\n⏳ تمت إضافتها للطابور.`,Markup.inlineKeyboard([[Markup.button.callback('تحديث الحالة','q:status')]]));
 nextSong(r.chat);
});
bot.action('q:status',async ctx=>{await ctx.answerCbQuery(active.has(String(ctx.chat.id))?'هناك أغنية قيد التشغيل.':'لا توجد أغنية قيد التشغيل.');});
bot.catch(e=>console.error('BOT ERROR',e));
startEngine();bot.launch().then(()=>console.log('ميوزك النيبة started')).catch(e=>{console.error(e);process.exit(1)});
process.once('SIGINT',()=>{bot.stop('SIGINT');if(engine)engine.kill('SIGTERM');});process.once('SIGTERM',()=>{bot.stop('SIGTERM');if(engine)engine.kill('SIGTERM');});
