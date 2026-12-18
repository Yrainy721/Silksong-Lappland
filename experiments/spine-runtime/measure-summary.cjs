'use strict';
// One session with a balanced ordering. Neither probes nor experimental
// failures are eligible. Compare wall-clock markers, not in-game framerate.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const [session,out]=process.argv.slice(2);
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').trim();
const json=f=>JSON.parse(read(f));
const dirs=fs.readdirSync(session,{withFileTypes:true}).filter(e=>e.isDirectory()&&/^\d\d-[ABCD]$/.test(e.name)).map(e=>e.name).sort();
const all=dirs.map((name,i)=>{
 const at=f=>p.join(session,name,f);
 const row=json(at('timing.json')),log=read(at('BepInEx.log'));
 assert.equal(row.sequence,i+1);assert.equal(row.case,name.at(-1));
 assert(!/Lappland Live Test|Shared pages inactive|Keeping the installed|Cannot draw|^\[(Error|Fatal)\s*:\s*(Stitchwork|Lappland)/m.test(log));
 assert(log.includes("navigation on)")&&log.includes("'Menu_Title' loaded")&&log.includes("Lettering and seated actor: base"));
 assert(log.includes("Loading [Lappland Motion Live "+row.version+"]"));
 assert.equal(+row.registered,{A:5512,B:5512,C:3397,D:606}[row.case]);
 if(row.case==='D')assert(log.includes("Shared page bindings 4014 ")&&log.includes('Shared page load 13 / 2791 sprites'));
 assert(row.navSec>0&&row.navSec>=row.menuSec);
 assert(/Shutting down Steam API\.|Input System module state changed to: Shutdown\./.test(read(at('Unity.log'))));
 assert(Number.isFinite(+row.bootMs) && +row.bootMs>0);
 return {...row,bootMs:+row.bootMs,registered:+row.registered,wait:row.navSec-row.menuSec,rigMs:Number((log.match(/Rig stream (\d+) ms/)||[])[1]||0),pagesMs:Number((log.match(/Shared page load .*?in (\d+) ms/)||[])[1]||0)};
});
const seq=all.map(r=>r.case).join('');assert.equal(seq,'ABDCBCADCDBADACB');
for(let i=0;i<4;i++){
 assert.equal(new Set(seq.slice(i*4,(i+1)*4)).size,4);
 assert.equal(new Set(Array.from(seq).filter((_,k)=>k%4===i)).size,4);
}
assert.equal(new Set(all.map(r=>r.power)).size,1);
const sha=k=>new Set(all.filter(r=>k.includes(r.case)).map(r=>r.dll));
assert.equal(sha('AB').size,1);assert.equal(sha('CD').size,1);assert.notEqual([...sha('AB')][0],[...sha('CD')][0]);
const before=json(p.join(session,'before.json')),after=json(p.join(session,'after.json'));assert.deepEqual(before,after);
const name={A:'v0.6.5 双皮肤，仅启用原皮',B:'v0.6.5 只保留原皮',C:'v0.6.6 原皮，精简贴图',D:'v0.6.6 原皮，精简贴图并合并图集'};
const sorted=xs=>xs.slice().sort((a,b)=>a-b);
const med=xs=>{assert(xs.length && xs.every(Number.isFinite));let a=sorted(xs);return (a[(a.length-1)>>1]+a[a.length>>1])/2;};
const fixed=n=>n.toFixed(2);
let groups={};
for(const key of 'ABCD'){
 const rows=all.filter(r=>r.case===key);
 const times=rows.map(r=>r.navSec);
 const val=k=>med(rows.map(r=>r[k]));
 groups[key]={name:name[key],times,min:Math.min(...times),max:Math.max(...times),menu:val('menuSec'),nav:val('navSec'),wait:val('wait'),mem:val('mainMB'),priv:val('privateMB'),boot:val('bootMs'),rig:val('rigMs'),atlas:val('pagesMs')};
}
const {A,B,C,D}=groups;
const sec=A.nav-D.nav,pct=100*sec/A.nav;
const data={sequence:seq,old:[...sha('AB')][0],current:[...sha('CD')][0],groups,sec,pct,mem:A.mem-D.mem,rows:all};
console.log(JSON.stringify({groups,sec,pct,mem:A.mem-D.mem}));
if(out){
 assert(fs.statSync(out).isDirectory());
 const tab=Array.from('ABCD',k=>{let g=groups[k];return '| '+k+' · '+g.name+' | '+g.times.map(fixed).join(' | ')+' | **'+fixed(g.nav)+'** | '+Math.round(g.mem)+' |';}).join('\n');
 const report=[
 '# 拉普兰德 v0.6.6 原皮版启动实测',
 '',
 '从启动游戏进程到标题界面接受导航，旧版中位数为 '+fixed(A.nav)+' 秒，新版为 '+fixed(D.nav)+' 秒。两者中位数相差约 '+fixed(sec)+' 秒（'+pct.toFixed(1)+'%）。',
 '',
 '| 组合 | 第 1 轮（秒） | 第 2 轮 | 第 3 轮 | 第 4 轮 | 中位数（秒） | 进程工作集（MiB） |',
 '|---|---:|---:|---:|---:|---:|---:|',tab,'',
 '单独移走未启用的典雅厄兆，A、B 两组相差 '+fixed(Math.abs(A.nav-B.nav))+' 秒。更新实时骨骼并移除已接管的重复贴图后，B 到 C 节省 '+fixed(B.nav-C.nav)+' 秒。把其余已核实的常用图片合并读取，C 到 D 再节省 '+fixed(C.nav-D.nav)+' 秒。','',
 '## 等待发生在哪里','',
 '| 组合 | 进程启动至标题场景（秒） | 标题场景至可导航（秒） | 骨架读取（毫秒） | 图集加载（毫秒） |',
 '|---|---:|---:|---:|---:|',
 ...Array.from('ABCD',k=>{let g=groups[k];return '| '+k+' | '+fixed(g.menu)+' | '+fixed(g.wait)+' | '+(g.rig||'未单列')+' | '+(g.atlas||'无')+' |';}), '',
 '每列单独取四次实测的中位数，分段相加可能与总耗时略有出入。工作集为菜单可导航约 1 秒时采样的整个进程占用，包含游戏本体。','',
 '## 测试条件','',
 '- 本机安静模式，游戏 1.1.33404、BepInEx 5.4.23.4、Stitchwork 0.9.2。四轮顺序为 ABDC、BCAD、CDBA、DACB，每个组合各在四种顺序位置出现一次。',
 '- 同一份隔离游戏目录使用 Unity batchmode 和实际渲染，保留标题、失心蕾丝插件与原皮。计时禁用 QA 探针。从创建进程前计到日志中 Menu_Title 首次 navigation on，轮询间隔约 0.1 秒。每次回到同一套初始目录和启用选择。',
 '- 这是重复启动，不含 Steam 冷启动、首次解压、进入存档、传送或战斗。没有清空 Windows 文件缓存，不据此预测其他电脑的时间。',
 '- 预跑与功能检查未计入四轮。逐图精简版 C 第一次单独预跑为 49.45 秒，随后同版复跑为 25.42 秒。首次读取的波动可能大于版本差距。早期图集实验曾出现加载顺序及 HUD 偏色问题，修复后重验并锁定本表版本。',
 '- '+before.length+' 个存档及版本副本在全部计时前后哈希一致。计时数据中不含存档内容。','',
 '## 动作覆盖和边界','',
 '本次交付仅含原皮。72 根骨骼驱动 472 条动作轨道、2,791 个基础帧位。另有 2,791 个旧图地址共用 1,473 张图，装入 13 页。两项 2,791 的计数口径不同。剩余 606 张特殊场景等剪辑贴图、50 张独立层及对应 UI 由 Stitchwork 保留。','',
 '108 组动作衔接在隔离标题场景回放，覆盖 30、60、120 帧及左右朝向。72 组疾跑反向只翻转一次。使用实际动画片段和模拟速度，未对实战按键序列作复现保证。收割者 900 次刀光采样的可见距离最大为 1 像素，不能用作命中判定。','',
 '同目录的「启动用时明细.csv」含每次的原始读数。'
 ].join('\n')+'\n';
 fs.writeFileSync(p.join(out,'启动对照与验证.md'),report);
 const csv=['轮次,顺序,组合,版本,标题场景秒,可操作秒,进程工作集MiB,进程专用内存MiB,Stitchwork动作图数,启动时间,插件SHA256',...all.map((r,i)=>[1+Math.floor(i/4),1+i%4,r.case,r.version,r.menuSec,r.navSec,r.mainMB,r.privateMB,r.registered,r.start,r.dll].join(','))];
 fs.writeFileSync(p.join(out,'启动用时明细.csv'),'\ufeff'+csv.join('\r\n')+'\r\n');
 fs.writeFileSync(p.join(out,'启动计时.json'),JSON.stringify(data,null,2));
}
