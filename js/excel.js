import { datesInMonth, validDate, KEYS, LABELS, REGIMES, STARRED_ATTENDANCE_DATE, STARRED_ATTENDANCE_RULE, TYPHOON_KEYS, TYPHOON_LABELS, TYPHOON_RULE, typhoonValues, typhoonDateLabel, RATE_RULE } from './rules.js?v=94bb13a165c1';

const text = v => String(v ?? '').trim();
const NAME = ['姓名','員工姓名','員工'];
const ID = ['員工編號','工號','員編'];
const DATE = ['日期','出勤日期'];
const SHIFT = ['班別','班次'];
const ANNUAL_ALIASES = {'休息日':'休','家庭照顧':'家庭照顧假','特':'特休','喪':'喪假'};
export function readWorkbook(XLSX, data) {
  if (data.byteLength > 20 * 1024 * 1024) throw new Error('檔案超過 20MB，請先另存所需班表工作表。');
  const bytes = new Uint8Array(data);
  if (bytes[0]!==0x50 || bytes[1]!==0x4b) throw new Error('不是有效的 .xlsx 檔案，請以 Excel 另存為 .xlsx。');
  return XLSX.read(data, {type:'array', cellDates:true, cellFormula:true});
}
export function dateValue(value, month, XLSX, date1904=false) {
  if (value instanceof Date) return value.toISOString().slice(0,10);
  if (typeof value==='number' && value>10000) {
    const p=XLSX.SSF.parse_date_code(value,{date1904});
    if (!p) return null;
    return `${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`;
  }
  const s=text(value);
  let m=s.match(/^(\d{3,4})[年/.-](\d{1,2})[月/.-](\d{1,2})日?$/);
  if (m) {
    const y=Number(m[1])+(m[1].length===3 ? 1911:0);
    return `${y}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  }
  m=s.match(/^(\d{1,2})[月/.-](\d{1,2})日?$/);
  if (m) return `${month.slice(0,4)}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})日?$/);
  return m ? `${month}-${m[1].padStart(2,'0')}` : null;
}
function sheetRows(XLSX, workbook, sheetName) {
  const ws=workbook.Sheets[sheetName];
  if (!ws || !ws['!ref']) throw new Error('工作表不存在或為空白。');
  const range=XLSX.utils.decode_range(ws['!ref']);
  if (range.e.r>10000 || range.e.c>366) throw new Error('工作表超過 10,001 列或 367 欄，請另存班表範圍後再匯入。');
  return {ws,rows:XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null,range:0,blankrows:true})};
}
function findAnnualRosterBlocks(rows,ws) {
  const compact = value => text(value).replace(/\s+/g,'');
  const upper=rows.findIndex(row=>compact(row[0])==='月日' && text(row[2]).includes('AB班值勤表'));
  if(upper<0)return null;
  const lower=rows.findIndex((row,r)=>r>upper && compact(row[0])==='月日' && compact(rows[r+3]?.[0])==='三班制');
  const merges=ws['!merges'] || [];
  const legend=merges.find(({s,e})=>s.r>=upper+6 && s.r<lower && s.c===0 && e.c>=3 && /\d{1,2}:\d{2}\s*[~～–-]\s*\d{1,2}:\d{2}/.test(text(rows[s.r][0])));
  const group=merges.find(({s,e})=>s.r===lower+3 && s.c===0 && e.c===0 && e.r>s.r);
  if(lower<0 || !legend || !group || group.e.r>=rows.length)throw new Error('竹南新版班表缺少 AB 班圖例或三班制分區，請核對工作表。');
  if(compact(rows[upper+3][0])!=='站長' || !['','總務'].includes(compact(rows[upper+4][0])) || compact(rows[upper+5][0])) {
    throw new Error('竹南新版班表的站長／總務列與原版不符，請核對排除範圍。');
  }
  return [[upper,legend.s.r-1,'regular','AB 班'],[lower,group.e.r,'threeShift','三班制']].map(([titleRow,endRow,regime,label])=>{
    const r=titleRow+2, nameCol=1;
    const title=text(rows[titleRow][2]).match(/(\d{3,4})年\s*(\d{1,2})月/);
    if(!title || compact(rows[r]?.[0])!=='姓名')throw new Error(`${label}缺少年月或姓名表頭，請核對。`);
    const month=`${Number(title[1])+(title[1].length===3?1911:0)}-${title[2].padStart(2,'0')}`;
    const columns=rows[r].map((v,c)=>({c,day:text(v)})).filter(x=>x.c>nameCol && /^\d{1,2}$/.test(x.day))
      .map(({c,day})=>({c,date:`${month}-${day.padStart(2,'0')}`}));
    return {id:String(r),layout:'wide',r,titleRow,startRow:r+1,endRow,nameCol,idCol:-1,month,columns,regime,annual:true,
      label:`${label}｜${month}｜第 ${r+2}–${endRow+1} 列`,blockCount:2};
  });
}
// Validate the complete, order-independent group without shipping a list of names.
const deputyGroup='e392ba6b0a9e698f7bfc38d08ba21013c2485ae83d663742af4ec851aede86c6';
const checkedDeputies=new WeakMap();
const compactName=value=>text(value).replace(/\s+/g,'');
function deputyHeader(rows) {
  if(rows.some(row=>text(row[2]).includes('AB班值勤表')))return -1;
  return rows.findIndex((row,r)=>compactName(row[0])==='月日' &&
    compactName(rows[r+1]?.[0])==='姓名' && !text(rows[r+1]?.[1]));
}
function deputyRange(rows,ws,header) {
  const stations=rows.flatMap((row,i)=>i>header && compactName(row[0])==='竹南站'?[i]:[]);
  const first=stations[0];
  const group=ws['!merges']?.find(({s,e})=>s.r===first && s.c===0 && e.c===0);
  if(stations.length!==1 || !group || group.e.r!==first+2 || group.e.r>=rows.length)
    throw new Error('副站長班表需有唯一的「竹南站」三人合併區，請核對站別及範圍。');
  const names=rows.slice(first,first+3).map(row=>compactName(row[1]));
  if(names.includes('') || new Set(names).size!==3)throw new Error('竹南站副站長姓名缺漏或重複。');
  return {first,key:JSON.stringify(names.sort())};
}
export async function verifyDeputySheets(XLSX,workbook) {
  for(const name of workbook.SheetNames) {
    const ws=workbook.Sheets[name];
    if(!ws?.['!ref'])continue;
    const range=XLSX.utils.decode_range(ws['!ref']);
    if(range.e.r>10000 || range.e.c>366)continue;
    let candidate=false;
    for(let i=1;i<=range.e.r;i++){
      if(compactName(ws['A'+i]?.v)==='月日' && compactName(ws['A'+(i+1)]?.v)==='姓名'){candidate=true;break;}
    }
    if(!candidate)continue;
    const {rows}=sheetRows(XLSX,workbook,name);
    const header=deputyHeader(rows);
    if(header<0)continue;
    const {key}=deputyRange(rows,ws,header);
    if(!globalThis.crypto?.subtle)throw new Error('副站長名單核對需要 HTTPS 或本機 localhost 網址。');
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
    const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(hex!==deputyGroup)throw new Error('竹南站副站長與指定的三人名單不符，請核對姓名。');
    checkedDeputies.set(ws,key);
  }
}
function findRosterBlocks(rows,ws) {
  const annual=findAnnualRosterBlocks(rows,ws);
  if(annual)return annual;
  const titleRow=deputyHeader(rows);
  if(titleRow>=0){
    const {first,key}=deputyRange(rows,ws,titleRow);
    if(checkedDeputies.get(ws)!==key)throw new Error('請重新匯入並核對竹南站副站長名單。');
    const title=compactName(rows[titleRow][2]).match(/(\d{3,4})年(\d{1,2})月/);
    if(!title)throw new Error('副站長班表缺少年月。');
    const month=`${Number(title[1])+(title[1].length===3?1911:0)}-${title[2].padStart(2,'0')}`;
    const r=titleRow+1;
    const columns=rows[r].flatMap((v,c)=>c>=2 && text(v)?[{c,date:month+'-'+text(v).replace(/日$/,'').padStart(2,'0')}]:[]);
    return [{id:String(r),layout:'wide',deputy:true,r,titleRow,startRow:first,endRow:first+2,
      nameCol:1,idCol:-1,month,columns,regime:'threeShift',blockCount:1,
      label:`竹南站副站長｜指定三人｜第 ${first+1}–${first+3} 列`}];
  }
  const blocks=[];
  for (let r=2;r<rows.length;r++) {
    const nameCol=rows[r-1].findIndex(v=>text(v)==='星期');
    const title=rows[r-2].map(text).join(' ').match(/(\d{3,4})年\s*(\d{1,2})月/);
    if (nameCol<0 || !title || text(rows[r][nameCol])) continue;
    const month=`${Number(title[1])+(title[1].length===3?1911:0)}-${title[2].padStart(2,'0')}`;
    if (!validDate(month+'-01')) continue;
    const columns=rows[r].map((v,c)=>({c,day:text(v)})).filter(x=>/^\d{1,2}$/.test(x.day) && x.c>nameCol);
    if (columns.length<28) continue;
    blocks.push({id:String(r),layout:'wide',r,titleRow:r-2,startRow:r+1,nameCol,idCol:-1,month,
      columns:columns.map(x=>({c:x.c,date:`${month}-${x.day.padStart(2,'0')}`}))});
  }
  return blocks.map((block,i)=>{
    let endRow=(blocks[i+1]?.titleRow ?? rows.length)-1;
    const footer=(ws['!merges'] || []).filter(m=>m.s.r>block.r && m.s.r<=endRow && m.s.c<=block.nameCol && m.e.c>=block.columns[1].c && /\d{1,2}:\d{2}\s*[~～–-]\s*\d{1,2}:\d{2}|班別.*圖例/.test(text(rows[m.s.r][m.s.c]))).sort((a,b)=>a.s.r-b.s.r)[0];
    if(footer)endRow=footer.s.r-1;
    while(endRow>block.r && !rows[endRow].some(v=>text(v)))endRow--;
    return {...block,endRow,regime:i===1?'regular':'threeShift',label:`第 ${i+1} 區｜${block.month}｜第 ${block.startRow+1}–${endRow+1} 列`,blockCount:blocks.length};
  });
}
export function rosterBlocks(XLSX,workbook,sheetName) {
  const {ws,rows}=sheetRows(XLSX,workbook,sheetName);
  return findRosterBlocks(rows,ws);
}
function nameHeaders(XLSX, rows, month, date1904) {
  const candidates=[];
  for (let r=0;r<Math.min(rows.length,30);r++) {
    const labels=rows[r].map(text), nameCol=labels.findIndex(v=>NAME.includes(v));
    if (nameCol<0) continue;
    const idCol=labels.findIndex(v=>ID.includes(v)), dateCol=labels.findIndex(v=>DATE.includes(v)), shiftCol=labels.findIndex(v=>SHIFT.includes(v));
    if (dateCol>=0 && shiftCol>=0) { candidates.push({layout:'long',r,nameCol,idCol,dateCol,shiftCol}); continue; }
    for (let dr=r;dr<=Math.min(r+2,rows.length-1);dr++) {
      const columns=rows[dr].map((v,c)=>({c,date:dateValue(v,month,XLSX,date1904)})).filter(x=>x.c!==nameCol && x.c!==idCol && x.date);
      if (columns.length>=2) { candidates.push({layout:'wide',r:dr,nameCol,idCol,columns}); break; }
    }
  }
  return candidates;
}
export function hasRosterLayout(XLSX,workbook,sheetName) {
  if (!workbook.Sheets[sheetName]?.['!ref']) return false;
  const {ws,rows}=sheetRows(XLSX,workbook,sheetName);
  return nameHeaders(XLSX,rows,'2000-01',!!workbook.Workbook?.WBProps?.date1904).length>0 || findRosterBlocks(rows,ws).length>0;
}
export function rosterMonth(XLSX,workbook,sheetName) {
  const {ws,rows}=sheetRows(XLSX,workbook,sheetName), months=new Set();
  const add=value=>{if(validDate(value+'-01'))months.add(value);};
  for(const block of findRosterBlocks(rows,ws))add(block.month);
  const header=rows.findIndex(r=>r.some(v=>NAME.includes(text(v))));
  const title=[sheetName,...rows.slice(0,header<0?3:header).flat()].join(' ');
  for(const match of title.matchAll(/(\d{3,4})年\s*(\d{1,2})月/g))add(`${Number(match[1])+(match[1].length===3?1911:0)}-${match[2].padStart(2,'0')}`);
  if(header>=0) {
    const dateCol=rows[header].findIndex(v=>DATE.includes(text(v)));
    const values=dateCol>=0?rows.slice(header+1).map(r=>r[dateCol]):rows.slice(header,header+3).flatMap(r=>r.filter((_,c)=>![...NAME,...ID].includes(text(rows[header][c]))));
    for(const v of values) {
      if(!(v instanceof Date) && !(typeof v==='number' && v>10000) && !/^\d{3,4}[年/.-]\d{1,2}[月/.-]\d{1,2}日?$/.test(text(v)))continue;
      const date=dateValue(v,'2000-01',XLSX,!!workbook.Workbook?.WBProps?.date1904);
      if(validDate(date || ''))add(date.slice(0,7));
    }
  }
  if(months.size>1)throw new Error('班表出現不同年月，請核對工作表與日期，不能自動選用其中一個月份。');
  return [...months][0] || '';
}
export function parseSheet(XLSX, workbook, sheetName, month, blockId='', {regime='threeShift',excludeLeading=0}={}) {
  if(!Object.hasOwn(REGIMES,regime))throw new Error('請選擇有效班制。');
  datesInMonth(month);
  const {ws,rows}=sheetRows(XLSX,workbook,sheetName);
  const issues=[];
  const date1904=!!workbook.Workbook?.WBProps?.date1904;
  const candidates=nameHeaders(XLSX,rows,month,date1904);
  const detected=findRosterBlocks(rows,ws);
  const blocks=candidates.length && !detected[0]?.annual && !detected[0]?.deputy ? [] : detected;
  if(blocks.length && !blockId)throw new Error('請選擇班表區段，並確認適用班制。');
  const schema=blocks.length ? blocks.find(b=>b.id===blockId) : candidates[0];
  if (blocks.length && !schema)throw new Error('所選班表區段無效，請重新選擇。');
  if (!blocks.length && candidates.length!==1) throw new Error(candidates.length ? '找到多組姓名表頭，請將每組另存工作表，避免混算。' : '找不到明確表頭。支援姓名表頭，或「年月／星期／完整日期」的分區班表；可先下載範本。');
  if(blocks.length) {
    if(schema.month!==month)throw new Error(`區段標示 ${schema.month}，與選定 ${month} 不符。`);
    const expected=datesInMonth(month);
    if(schema.columns.length!==expected.length || schema.columns.some((col,i)=>col.date!==expected[i] || col.c!==schema.nameCol+i+1))throw new Error('區段日期欄必須完整、依序且連續，請核對缺日／重複欄。');
    if([schema.titleRow,schema.r-1,schema.r].some(r=>rows[r].some((_,c)=>ws[XLSX.utils.encode_cell({r,c})]?.f)))throw new Error('區段表頭包含公式，請另存為值後核對。');
    if(!schema.deputy && schema.columns.some(col=>text(rows[schema.r-1][col.c])!=='日一二三四五六'[new Date(col.date+'T00:00:00Z').getUTCDay()]))throw new Error('星期列與結算年月日期不符，請核對班表版本。');
    if(schema.deputy && (regime!=='threeShift' || ws['A'+(schema.startRow+1)]?.f))throw new Error('請核對副站長三班制與站別。');
  }
  const titleText=[sheetName,...rows.slice(schema.titleRow ?? 0,schema.r).flat().filter(v=>typeof v==='string')].join(' ');
  for (const m of titleText.matchAll(/(\d{3,4})年\s*(\d{1,2})月/g)) {
    const detected=`${Number(m[1])+(m[1].length===3?1911:0)}-${m[2].padStart(2,'0')}`;
    if (detected!==month) throw new Error(`表頭／工作表標示 ${detected}，與選定 ${month} 不符。`);
  }
  const cell=(r,c)=>ws[XLSX.utils.encode_cell({r,c})];
  const ref=(r,c)=>`${sheetName}!${XLSX.utils.encode_cell({r,c})}`;
  function safe(r,c) {
    const v=cell(r,c);
    if (v?.f || v?.t==='e') { issues.push(`${ref(r,c)} 含公式／錯誤值，未採用快取結果，請另存為值後核對。`); return null; }
    const merged=(ws['!merges'] || []).find(m=>r>=m.s.r && r<=m.e.r && c>=m.s.c && c<=m.e.c && (m.s.r!==m.e.r || m.s.c!==m.e.c));
    if (merged && r>schema.r) { issues.push(`${ref(r,c)} 位於合併資料儲存格，請拆分並填妥，不自動填值。`); return null; }
    return rows[r]?.[c];
  }
  if (schema.layout==='wide') {
    const seen=new Set();
    for (const col of schema.columns) {
      if (!validDate(col.date) || !col.date.startsWith(month)) throw new Error(`日期欄 ${col.date} 無效或不屬於 ${month}。請核對月份。`);
      if (seen.has(col.date)) throw new Error(`日期欄 ${col.date} 重複，請先修正。`);
      if (cell(schema.r,col.c)?.f) throw new Error('日期表頭包含公式，請另存為值後核對。');
      seen.add(col.date);
    }
  }
  const people=new Map(), excluded=[];
  const regularSection=schema.annual?'上方 AB 班':'下方';
  if(excludeLeading) {
    if(regime!=='regular' || schema.layout!=='wide' || schema.endRow-schema.r<=excludeLeading)throw new Error(`${regularSection}區段不足以辨識前三位與替班人員，請核對版型。`);
    const leading=rows.slice(schema.r+1,schema.r+1+excludeLeading).map(r=>text(r[schema.nameCol]));
    if(leading.some(n=>!n || n==='段替班') || new Set(leading).size!==excludeLeading)throw new Error(`${regularSection}前三位姓名缺漏或重複，無法確認站長／總務排除範圍。`);
  }
  let externalSupport = false;
  for (let r=schema.startRow ?? schema.r+1;r<=(schema.endRow ?? rows.length-1);r++) {
    if (!rows[r].some(v=>v!==null && text(v)!=='')) continue;
    const rawName=safe(r,schema.nameCol), name=schema.deputy?compactName(rawName):text(rawName);
    if(schema.deputy && (!name || typeof rawName!=='string'))throw new Error('副站長姓名須為文字，請核對第 '+(r+1)+' 列。');
    if (regime==='regular' && schema.layout==='wide' && name==='段替班') externalSupport = true;
    if (externalSupport) {
      excluded.push({name:name || `外部支援（第 ${r+1} 列，未具名）`,source:ref(r,schema.nameCol),reason:'段替班區及其後：外部支援'});
      continue;
    }
    if (!name || typeof rawName!=='string' || NAME.includes(name)) { issues.push(`第 ${r+1} 列姓名缺漏／不明，該列未納入，請核對是否為員工。`); continue; }
    if (/^(合計|總計|備註|說明)/.test(name)) { issues.push(`第 ${r+1} 列「${name}」可能是備註或合計，未納入，請人工核對。`); continue; }
    if(r<=schema.r+excludeLeading) {
      excluded.push({name,source:ref(r,schema.nameCol),reason:`${regularSection}${r===schema.r+1?'第1位：站長':'第2–3位：總務'}`});
      continue;
    }
    const id=schema.idCol>=0 ? text(safe(r,schema.idCol)) : '';
    const key=id ? `id:${id}` : `name:${name}`;
    if (!people.has(key)) people.set(key,{name,id,regime,records:[]});
    const p=people.get(key);
    if (p.name!==name) issues.push(`員工編號 ${id} 對應不同姓名，請核對。`);
    if (schema.layout==='wide' && p.records.length) issues.push(`員工「${name}」有重複橫排資料；同名者請補上不同員工編號。`);
    if (schema.layout==='wide') for (const col of schema.columns) {
      const symbol=text(safe(r,col.c));
      const record={date:col.date,symbol,source:ref(r,col.c)};
      if(schema.annual) {
        const token=symbol.replace(/[ \t]*\r?\n[ \t]*/g,'');
        const shiftCode=Object.hasOwn(ANNUAL_ALIASES,token)?ANNUAL_ALIASES[token]:token;
        if(shiftCode!==symbol)record.shiftCode=shiftCode;
      }
      p.records.push(record);
    }
    else {
      const date=dateValue(safe(r,schema.dateCol),month,XLSX,date1904);
      if (!date || !validDate(date) || !date.startsWith(month)) { issues.push(`${ref(r,schema.dateCol)} 日期不明或非 ${month}，該列未納入。`); continue; }
      p.records.push({date,symbol:text(safe(r,schema.shiftCol)),source:ref(r,schema.shiftCol)});
    }
  }
  if (!people.size) throw new Error('找不到員工資料，請核對工作表及姓名欄。');
  return {employees:[...people.values()],excluded,issues,sheetName,month,layout:schema.layout,headerRow:schema.r+1,
    selection:schema.label || '全工作表',blockCount:blocks.length,
    dateCount:schema.columns?.length ?? new Set([...people.values()].flatMap(p=>p.records.map(r=>r.date))).size};
}
export function parseRoster(XLSX,workbook,sheetName,month,selection='',regime='threeShift') {
  const blocks=rosterBlocks(XLSX,workbook,sheetName);
  if(!blocks.length)return parseSheet(XLSX,workbook,sheetName,month,'',{regime});
  if(blocks.length>2)throw new Error('目前自動判斷班制只支援已辨識的兩區班表；請另存所需人員為姓名表頭版型後選擇班制。');
  const chosen=selection==='all'?blocks:blocks.filter(b=>b.id===selection);
  if(!chosen.length)throw new Error('請選擇班表區段。');
  const parts=chosen.map(b=>parseSheet(XLSX,workbook,sheetName,month,b.id,{regime:b.regime,excludeLeading:b.regime==='regular'?3:0}));
  const employees=parts.flatMap(p=>p.employees),issues=parts.flatMap(p=>p.issues);
  const seen=new Set();
  for(const p of employees) {
    const key=p.id?`id:${p.id}`:`name:${p.name}`;
    if(seen.has(key))throw new Error('不同區段有重複員工身分，請核對姓名／員編與班制，避免重複計算。');
    seen.add(key);
  }
  return {...parts[0],employees,issues,excluded:parts.flatMap(p=>p.excluded),headerRows:parts.map(p=>p.headerRow),selection:parts.map(p=>p.selection).join('；')};
}
export function combineEmployees(current, previous) {
  const key=p=>p.id ? `id:${p.id}` : `name:${p.name}`;
  return current.map(p=> {
    const old=previous.find(q=>key(q)===key(p) && q.name===p.name && (q.regime ?? 'threeShift')===(p.regime ?? 'threeShift'));
    return {...p,records:[...(old?.records || []),...p.records]};
  });
}
export function reportWorkbook(XLSX, report, metadata={}) {
  const wb=XLSX.utils.book_new();
  const append=(name,rows)=> {
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws['!cols']=rows[0].map((_,i)=>({wch:i===0 ? 18 : 20}));
    ws['!autofilter']={ref:ws['!ref']};
    XLSX.utils.book_append_sheet(wb,ws,name);
  };
  append('統計總表', [['結算年月','姓名','員工編號','班制','需核對事項',...LABELS,'國定 0–8H 合計','總計費時數'],
    ...report.employees.map(p=>[report.month,p.name,p.id,REGIMES[p.regime],p.confirmed?'':'需核對／暫計',...KEYS.map(k=>p.totals[k]),p.totals.holiday08Combined,p.totals.total]),
    [report.month,'全體合計','','',report.confirmed?'':'需核對／暫計',...KEYS.map(k=>report.totals[k]),report.totals.holiday08Combined,report.totals.total]]);
  append('每日明細', [['姓名','員工編號','班制','日期','原班別','國定本日',...LABELS,'當日合計','計算依據','轉移來源 → 目標','資料位置','異常','11/28 出勤／例休特例'],
    ...report.employees.flatMap(p=>p.detail.map(r=>[p.name,p.id,REGIMES[p.regime],r.date,r.symbol,r.isHoliday?'是':'否',...KEYS.map(k=>r.hours[k]),KEYS.reduce((n,k)=>n+r.hours[k],0),r.note,r.transfer,r.source || '',r.issues.join('；'),r.isSpecialAttendance?'使用者確認日期；算法及疑義見計算依據／異常':'']))]);
  append('待核對事項',[['姓名','日期','問題'],...report.issues.map(m=>['全體','',m]),...report.employees.flatMap(p=>p.issues.map(i=>[p.name,i.date,i.message]))]);
  append('計算設定',[['項目','內容'],['規則版本',report.ruleVersion],['倍率分類',RATE_RULE],['用途','依提供規則內部試算，非核定薪資；只計時數'],['國定本日',report.holidays.join('、')],['已設定國定日期月份',report.confirmedMonths.join('、')],...(STARRED_ATTENDANCE_DATE.startsWith(report.month)?[['11/28 出勤／例休特例',STARRED_ATTENDANCE_RULE]]:[]),...Object.entries(metadata).map(([k,v])=>[k,String(v)])]);
  if(report.excluded?.length)append('排除人員',[['姓名','資料位置','排除原因'],...report.excluded.map(p=>[p.name,p.source,p.reason])]);
  if(report.typhoonDates?.length) {
    XLSX.utils.sheet_add_aoa(wb.Sheets['計算設定'],[['颱風出勤日期',report.typhoonDates.map(typhoonDateLabel).join('、')],['颱風出勤規則',TYPHOON_RULE],['總計範圍','天災大班挪移目標列一般休息日，來源日按平日／假日列最後天災表；三班例休併當日0–8H，休息日單欄不重複計入。']],{origin:-1});
    append('颱風假出勤',[['結算年月','姓名','員工編號',...report.typhoonDates.map(d=>`${typhoonDateLabel(d)} 原班別`),...TYPHOON_LABELS,'颱風出勤合計','需核對事項','逐日依據／資料位置'],
      ...report.employees.map(p=>[report.month,p.name,p.id,...report.typhoonDates.map(d=>p.detail.find(r=>r.date===d)?.symbol || '空白'),...typhoonValues(p.typhoonTotals),p.typhoonTotals.total,p.confirmed?'':'需核對／暫計',p.detail.filter(r=>r.isTyphoonDate).map(r=>`${typhoonDateLabel(r.date)}：${typhoonValues(r.typhoonHours).join('；')}H；${r.note}；${r.source || '無來源位置'}${r.issues.length?'；'+r.issues.join('；'):''}`).join('\n')]),
      [report.month,'全體合計','',...report.typhoonDates.map(()=>''),...typhoonValues(report.typhoonTotals),report.typhoonTotals.total,report.confirmed?'':'需核對／暫計','獨立計算，不併入一般總計或國定時數']]);
  }
  return wb;
}
