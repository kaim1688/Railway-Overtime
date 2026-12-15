export const RULE_VERSION = '使用者規則草稿 v1.15（2026-12-15）/ 橘貓小站 3.1.3';
export const TYPHOON_DATES = ['2026-10-23','2026-10-24'];
export const TYPHOON_KEYS = ['typhoon08','typhoonOver','typhoonRest02','typhoonRest38','typhoonRest912','typhoonHoliday08','typhoonHolidayOver'];
export const TYPHOON_LABELS = ['天災出勤0–8H（1倍）','天災出勤9H以後（2倍）','天災休息日出勤2／6／3H（1.34／1.67／2.67倍）','天災出勤（假日）0–8H（1倍）','天災出勤（假日）9H以後（2倍）'];
export const TYPHOON_RULE = '使用者依總務2026/11/05更新：10/23（天災平日）與10/24（天災假日）分欄；已知長班天災8H（1倍）＋3H（2倍），常日8小時班8H，三班例／休8H併入當日0–8H。天災大班往前挪到最近普通日班，取消其1.2H改一般休息日2／6／3H；常日$8小時班往前挪到最近普通8小時班，0H改一般休息日2／6H。來源天災日仍計8＋3H或8H。保留天災休息日單欄，但已挪至一般表者不重複計入。公休0H不轉移、常日例休0H；缺資料、重複、占用、跨月及補休衝突待核對。';
export const typhoonDateLabel = date => date + (date==='2026-10-23'?'（天災平日）':date==='2026-10-24'?'（天災假日）':'');
export const typhoonValues = h => [h.typhoon08,h.typhoonOver,[h.typhoonRest02,h.typhoonRest38,h.typhoonRest912].join(' / '),h.typhoonHoliday08,h.typhoonHolidayOver];
const zeroTyphoon = () => Object.fromEntries(TYPHOON_KEYS.map(k=>[k,0]));
export function sumTyphoonHours(items) {
  const h=zeroTyphoon();
  for(const item of items)for(const k of TYPHOON_KEYS)h[k]+=item[k];
  return {...h,total:TYPHOON_KEYS.reduce((n,k)=>n+h[k],0)};
}
export const STARRED_ATTENDANCE_DATE = '2026-11-28';
export const STARRED_ATTENDANCE_RULE = '2026/11/28 使用者確認：三班制 *日／*夜、常日班帶 * 替日班計國定出勤 8／2／1H；帶 * 的已知 8 小時班計國定出勤 8H，不另加普通延時，三班制例／休計國定例／休8H；常日例休及其他未出勤0H，不觸發公休轉移。';
export { DEFAULT_HOLIDAYS } from './holidays.js?v=9ff3e0e6345c';
export const REGIMES = {threeShift:'三班制', regular:'常日班替班'};
export const RELIEF_SHIFTS = ['日轍','日剪','日售','日運','日調','日號','日售領','夜轍','夜剪','夜售','夜運','夜調'];
export const EIGHT_HOUR_SHIFTS = ['常剪','常日剪','常日售','晚常剪','晚常售','A售','B售','晚A售','早B售','A剪','B剪','晚A剪','早B剪','S','晚S','晚AS','早BS'];
const HOLIDAY_NAMES = {'國慶日':'10-10','光復節':'10-25','行憲日':'12-25','行憲紀念日':'12-25'};
function regularKind(symbol) {
  const starred=symbol.startsWith('*'), base=starred?symbol.slice(1):symbol;
  if(symbol.startsWith('$') && EIGHT_HOUR_SHIFTS.includes(symbol.slice(1)))return 'restShort';
  if(RELIEF_SHIFTS.includes(base))return starred?'holidayLong':'relief';
  if(EIGHT_HOUR_SHIFTS.includes(base))return starred?'holidayShort':'eightHour';
  if(['例','例假','休','周休','週休'].includes(symbol))return 'rest';
  if(Object.hasOwn(HOLIDAY_NAMES,symbol))return 'holidayOff';
  const shared=Object.hasOwn(SYMBOLS,symbol)?SYMBOLS[symbol]:undefined;
  return ['noWork','leave','off'].includes(shared)?shared:undefined;
}
export const KEYS = ['ordinary', 'ordinary34', 'rest02', 'rest38', 'rest912', 'holiday08', 'holiday910', 'holiday1112', 'holidayRest'];
export const LABELS = ['延時工資 0–2H', '延時工資 3–4H', '休息日 0–2H', '休息日 3–8H', '休息日 9–12H', '國定出勤 0–8H', '國定 9–10H', '國定 11–12H', '國定例／休 0–8H'];
export const HOUR_RATES = [1.34,1.67,1.34,1.67,2.67,1,1.34,1.67,1];
export const RATE_RULE = '倍率依使用者提供之總務說明，僅標示分類、不計金額：'+LABELS.map((label,i)=>`${label}：${HOUR_RATES[i]}倍`).join('；');
export const SYMBOLS = Object.freeze({ '日':'day', '夜':'night', '$日':'big', '$夜':'big', '*日':'holiday', '*夜':'holiday', '例':'rest', '休':'rest', '公休':'off', '特休':'leave', '國假':'noWork', '國定假日':'noWork', '家':'noWork', '家庭照顧':'noWork', '家照':'noWork', '家照假':'noWork', '家庭照顧假':'noWork', '公假':'noWork', '喪假':'noWork', '身調假':'noWork', '身心調適假':'noWork', '選舉假':'noWork', '颱風假':'noWork', '生理假':'noWork', '補休':'noWork', '國慶日':'holidayOff', '行憲日':'holidayOff', '行憲紀念日':'holidayOff' });
const zero = () => Object.fromEntries(KEYS.map(k => [k, 0]));
const round = n => Math.round(n * 10) / 10;
export function hoursFor(type) {
  const h = zero();
  if (type === 'ordinary') h.ordinary = 1.2;
  if (type === 'relief') Object.assign(h,{ordinary:2,ordinary34:1});
  if (type === 'holidayShort') h.holiday08 = 8;
  if (type === 'restShort') Object.assign(h,{rest02:2,rest38:6});
  if (type === 'big') Object.assign(h, { rest02:2, rest38:6, rest912:3 });
  if (type === 'holiday') Object.assign(h, { holiday08:8, holiday910:2, holiday1112:1 });
  if (type === 'holidayRest') h.holidayRest = 8;
  return h;
}
export function sumHours(items) {
  const h = zero();
  for (const item of items) for (const k of KEYS) h[k] = round(h[k] + item[k]);
  return { ...h, holiday08Combined: round(h.holiday08 + h.holidayRest), total: round(KEYS.reduce((n,k)=>n+h[k],0)) };
}
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
export function datesInMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(month) || !validDate(month+'-01')) throw new Error('請選擇有效結算年月。');
  const [y,m] = month.split('-').map(Number);
  return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
}
export function previousMonth(month) {
  datesInMonth(month);
  const d = new Date(month+'-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth()-1);
  return d.toISOString().slice(0,7);
}
const before = date => new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
export function calculate({ month, employees, holidays, confirmedMonths = [], inputIssues = [] }) {
  const days = datesInMonth(month), prev = previousMonth(month);
  if (!Array.isArray(holidays) || holidays.some(d=>!validDate(d))) throw new Error('國定日期必須是有效的 YYYY-MM-DD。');
  if (new Set(holidays).size !== holidays.length) throw new Error('國定日期重複，請核對。');
  const holidaySet = new Set(holidays), reviewed = new Set(confirmedMonths);
  const globalIssues = [...inputIssues];
  if (!reviewed.has(month)) globalIssues.push('本月國定本日清單尚未人工確認，全部時數暫停計入。');
  const results = employees.map(employee => {
    const regime=employee.regime ?? 'threeShift';
    if(!Object.hasOwn(REGIMES,regime))throw new Error('員工班制無效，請核對。');
    const regular=regime==='regular';
    const issues = [], byDate = new Map(), transfers = [];
    const warn = (row, message) => {
      row.issues.push(message); issues.push({ date:row.date, message });
    };
    for (const record of employee.records) {
      if (!validDate(record.date) || ![month,prev].includes(record.date.slice(0,7))) {
        issues.push({date:record.date || '',message:'日期無效或不在本月／前月範圍。'}); continue;
      }
      if (byDate.has(record.date)) {
        const existing = byDate.get(record.date); existing.duplicate = true;
        warn(existing,'同一員工同一天有重複資料，不選用其中一筆。'); continue;
      }
      byDate.set(record.date,{...record, symbol:String(record.symbol ?? '').trim(), hours:zero(), typhoonHours:zeroTyphoon(), issues:[], note:'', transfer:''});
    }
    for (const date of days) if (!byDate.has(date)) byDate.set(date,{date,symbol:'',hours:zero(),typhoonHours:zeroTyphoon(),issues:[],note:'',transfer:''});
    const rows = [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
    for (const row of rows) {
      const code=row.shiftCode ?? row.symbol;
      row.kind = regular ? regularKind(code) : (Object.hasOwn(SYMBOLS,code) ? SYMBOLS[code] : undefined);
      const compLeave = /^補休(?:\((\d{1,2})\/(\d{1,2})\)|（(\d{1,2})\/(\d{1,2})）)$/.exec(code);
      if (compLeave && validDate(`2000-${(compLeave[1] || compLeave[3]).padStart(2,'0')}-${(compLeave[2] || compLeave[4]).padStart(2,'0')}`)) row.kind='noWork';
      if (regular && compLeave) {
        const target = `${row.date.slice(0,4)}-${(compLeave[1] || compLeave[3]).padStart(2,'0')}-${(compLeave[2] || compLeave[4]).padStart(2,'0')}`;
        if (validDate(target)) row.compensationTarget = target;
      }
      row.isHoliday = holidaySet.has(row.date) && row.date!==STARRED_ATTENDANCE_DATE;
      row.isTyphoonDate = TYPHOON_DATES.includes(row.date);
      row.isTyphoonHoliday = row.date==='2026-10-24';
      row.isSpecialAttendance = row.date===STARRED_ATTENDANCE_DATE && (code.startsWith('*') || (!regular && row.kind==='rest'));
    }
    // An explicit January move takes precedence over searching December.
    const origin=byDate.get('2027-01-01');
    if(month==='2027-01' && reviewed.has(month) && origin.isHoliday && !origin.duplicate
        && (['rest','off'].includes(origin.kind) || (!regular && origin.kind==='big'))) {
      const stars=days.slice(1,3).map(date=>byDate.get(date)).filter(r=>(r.shiftCode ?? r.symbol).startsWith('*'));
      const target=stars[0];
      if(stars.length===1 && !target.duplicate && !target.isHoliday
          && ['holiday','holidayLong','holidayShort'].includes(target.kind)
          && !rows.some(r=>[origin.date,target.date].includes(r.compensationTarget))) {
        origin.movedTo=target.date;
        target.movedFrom=origin.date;
        origin.transfer=target.transfer=`${origin.date} → ${target.date}`;
        transfers.push({source:origin.date,target:target.date,crossMonth:false,type:'newYear'});
      }
    }
    for (const row of rows) {
      if (row.duplicate) continue;
      if (!row.kind) { warn(row,row.symbol ? `無法辨識班別「${row.symbol}」。` : '班別空白／缺少當日資料。'); continue; }
      if (!reviewed.has(row.date.slice(0,7))) { warn(row,'該月國定本日清單未確認。'); continue; }
      const code=row.shiftCode ?? row.symbol;
      if(row.movedTo) {
        const keepRest=!regular && row.kind==='rest';
        if(keepRest) row.hours=hoursFor('holidayRest');
        if(row.kind==='big') row.hours=hoursFor('big');
        const basis=keepRest?'保留國定例／休 8H':row.kind==='big'?'休息日出勤 2／6／3H':'未出勤 0H';
        row.note=`元旦國定出勤挪至 ${row.movedTo}，本日${basis}`;
        continue;
      }
      if(row.movedFrom) {
        const short=row.kind==='holidayShort';
        row.hours=hoursFor(short?'holidayShort':'holiday');
        row.note=`${row.movedFrom} 元旦挪移，國定出勤 ${short?'8H':'8／2／1H'}`;
        continue;
      }
      if(row.isTyphoonDate) {
        if(row.isHoliday)warn(row,'颱風日期與國定日期重疊，請核對設定，不重複計入。');
        else if(!regular && row.kind==='rest') {row.typhoonHours[row.isTyphoonHoliday?'typhoonHoliday08':'typhoon08']=8;row.note='天災例／休：8H（1倍），依日期併入平日或假日0–8H；9H以後0H，另列末表';}
        else if(row.kind==='off')row.note='颱風日期公休：加班 0H，不觸發國定公休轉移';
        else if(['noWork','leave','rest'].includes(row.kind))row.note='颱風日期未出勤：加班 0H';
        else if(regular && rows.some(r=>r.compensationTarget===row.date))warn(row,'颱風出勤另有補休對應，抵銷規則未確認，請人工核對。');
        else if((!regular && row.kind==='big') || (regular && row.kind==='restShort')) {
          row.typhoonMove=true;
          row.typhoonHours[row.isTyphoonHoliday?'typhoonHoliday08':'typhoon08']=8;
          row.typhoonHours[row.isTyphoonHoliday?'typhoonHolidayOver':'typhoonOver']=regular?0:3;
          row.note=`天災大班待挪移；當日天災出勤${regular?'8H（1倍）':'8H（1倍）＋3H（2倍）'}另列末表`;
        }
        else if((!regular && ['day','night','holiday'].includes(row.kind)) || (regular && ['relief','holidayLong','eightHour','holidayShort'].includes(row.kind))) {
          const short=regular && ['eightHour','holidayShort'].includes(row.kind);
          row.typhoonHours[row.isTyphoonHoliday?'typhoonHoliday08':'typhoon08']=8;
          row.typhoonHours[row.isTyphoonHoliday?'typhoonHolidayOver':'typhoonOver']=short?0:3;
          row.note=`天災出勤：${short?'8H（1倍）':'8H（1倍）＋3H（2倍）'}，另列末表；原延時及一般時數取消，不併國定`;
        } else warn(row,'颱風日期班別與出勤規則衝突，請人工核對。');
        continue;
      }
      if(row.isSpecialAttendance) {
        if(!regular && row.kind==='rest') {row.hours=hoursFor('holidayRest');row.note='11/28 三班制例／休特例（使用者確認）：國定例／休 8H';}
        else if(regular && rows.some(r=>r.compensationTarget===row.date))warn(row,'11/28 星號出勤另有補休註記，請人工核對，不自行抵銷。');
        else if((!regular && row.kind==='holiday') || (regular && row.kind==='holidayLong' && code.startsWith('*日'))) {
          row.hours=hoursFor('holiday');row.note='11/28 星號出勤特例（使用者確認）：國定出勤 8／2／1H，不另加普通延時';
        } else if(regular && row.kind==='holidayShort') {
          row.hours=hoursFor('holidayShort');row.note='11/28 星號出勤特例（使用者確認）：8 小時班計國定出勤 8H';
        } else warn(row,'11/28 此星號班別的出勤算法尚未確認，請人工核對。');
        continue;
      }
      if(regular) {
        if(['noWork','leave','rest','off'].includes(row.kind))row.note=row.compensationNote || '常日班未出勤：加班 0H';
        else if(row.kind==='holidayOff') {
          if(row.isHoliday && row.date.slice(5)===HOLIDAY_NAMES[code])row.note=`${code}放假：加班 0H`;
          else warn(row,'節日名稱與實際國定本日不符，請核對。');
        } else if(row.isHoliday) {
          const leaves = rows.filter(r=>r.compensationTarget===row.date);
          // shortcut: 僅自動核對同月補休；跨月結算仍需人工確認。
          if (row.kind==='eightHour' && leaves.length) {
            const leave=leaves[0];
            if (leaves.length===1 && !leave.duplicate && leave.date>row.date && leave.date.slice(0,7)===row.date.slice(0,7)) {
              row.note=`常日班國定 8 小時班未標 *，已於 ${leave.date} 補休：國定加班 0H`;
              leave.compensationNote=`補休 ${row.date} 國定出勤：當日加班 0H；原出勤日國定加班 0H`;
            } else warn(row,'國定補休對應重複、日期順序不符或跨月，請人工核對。');
          }
          else if (['holidayLong','holidayShort'].includes(row.kind) && leaves.length) warn(row,'國定星號出勤另有補休註記，計費方式衝突，請人工核對。');
          else if(row.kind==='holidayLong') {row.hours=hoursFor('holiday');row.note='常日班國定替日／夜班：8／2／1H，不另加普通 3H';}
          else if(row.kind==='holidayShort') {row.hours=hoursFor('holidayShort');row.note='常日班國定 8 小時班：國定出勤 8H';}
          else warn(row,'國定本日工作班別缺少 * 或與 $ 衝突，請核對；不自行套用出勤算法。');
        } else if(['holidayLong','holidayShort'].includes(row.kind))warn(row,'非國定本日出現星號出勤，請核對日期／班別。');
        else if(row.kind==='restShort') {row.hours=hoursFor('restShort');row.note='常日班休息日 8 小時出勤：2／6H';}
        else if(row.kind==='relief') {row.hours=hoursFor('relief');row.note='常日班替日／夜班：延時工資 0–2H：2H、3–4H：1H，合計 3H';}
        else row.note='常日班 8 小時班：加班 0H';
        continue;
      }
      if (row.kind==='noWork') row.note='未出勤：加班 0H（使用者確認）';
      else if (row.kind==='holidayOff') {
        if (row.isHoliday && row.date.slice(5)===HOLIDAY_NAMES[code]) row.note=`${code}未出勤：加班 0H（使用者確認）`;
        else warn(row,`${row.symbol}標記與國定本日清單不符，請核對日期／班別。`);
      } else if (row.isHoliday) {
        if (row.kind === 'holiday') { row.hours = hoursFor('holiday'); row.note='國定本日出勤 8／2／1H'; }
        else if (row.kind === 'rest') { row.hours = hoursFor('holidayRest'); row.note='國定例／休 8H'; }
        else if (row.kind === 'leave') row.note='國定特休：0H、不扣特休額度';
        else if (row.kind === 'off') row.note='國定公休，待回溯普通日班';
        else warn(row,'國定本日出現普通班／大班，規則未定義，請核對符號。');
      } else {
        if (['day','night'].includes(row.kind)) { row.hours=hoursFor('ordinary'); row.note='普通延長 1.2H'; }
        else if (row.kind==='big') { row.hours=hoursFor('big'); row.note='休息日大班 2／6／3H'; }
        else if (row.kind==='holiday') warn(row,'非國定本日出現星號出勤，請核對日期／班別。');
        else row.note='未出勤：加班 0H';
      }
    }
    // A known off-day stays searchable even when its own transfer needs review.
    for (const row of rows) row.inputUncertain = row.issues.length > 0;
    const occupied = new Set();
    for (const source of rows.filter(r=>!r.issues.length && (r.typhoonMove || (!regular && r.isHoliday && !r.movedTo && r.kind==='off')))) {
      const moving=Boolean(source.typhoonMove);
      let cursor = before(source.date), target;
      while (true) {
        const candidate = byDate.get(cursor);
        if (!candidate) { warn(source,`轉移資料不足：缺 ${cursor} 班表，請補齊本月／前月資料。`); break; }
        if (candidate.inputUncertain) { warn(source,`回溯 ${cursor} 有資料疑義，無法確認最近普通日班。`); break; }
        if ((regular?candidate.kind==='eightHour':candidate.kind==='day') && !candidate.isHoliday && !candidate.isTyphoonDate && !candidate.isSpecialAttendance) {
          if (occupied.has(cursor)) warn(source,`轉移衝突：最近普通日班 ${cursor} 已被占用，不改選更早日。`);
          else target=candidate;
          break;
        }
        cursor=before(cursor);
      }
      if (!target) continue;
      occupied.add(target.date);
      const crossMonth = source.date.slice(0,7)!==target.date.slice(0,7);
      const label = `${source.date} → ${target.date}`;
      source.transfer=label;
      transfers.push({source:source.date,target:target.date,crossMonth,...(moving?{type:'typhoonRest'}:{})});
      if (crossMonth) {
        warn(source,`跨月歸屬待總務確認：候選 ${label}；${moving?'天災大班挪移': '取消 1.2H、改計 8／2／1H'} 尚未入帳。`);
        source.note+=moving?'；大班跨月候選，目標尚未入帳':'；跨月候選，不計入本月';
      } else if(moving) {
        target.hours=hoursFor(regular?'restShort':'big');target.transfer=label;
        target.note=`天災大班挪移：${label}；取消原${regular?'0':'1.2'}H，改列一般休息日${regular?'2／6':'2／6／3'}H；原班別「${target.symbol}」保留`;
        source.note+=`；大班已挪移至 ${target.date}，列上方一般休息日，天災休息日欄不重複計入`;
      } else {
        target.hours=hoursFor('holiday'); target.transfer=label;
        target.note='國定轉移：取消普通 1.2H，改計 8／2／1H';
        source.note='已轉移至普通日班；來源日不另計';
      }
    }
    const detail = rows.filter(r=>r.date.startsWith(month));
    const totals = sumHours(detail.map(r=>r.hours));
    const confirmed = !issues.length && !globalIssues.length;
    return {name:employee.name, id:employee.id || '', regime, detail, issues, transfers, totals, typhoonTotals:sumTyphoonHours(detail.map(r=>r.typhoonHours)), confirmed};
  });
  if (!results.length) globalIssues.push('沒有可計算的員工。');
  return {month, holidays, confirmedMonths, ruleVersion:RULE_VERSION, employees:results, issues:globalIssues,
    confirmed:results.length>0 && !globalIssues.length && results.every(r=>r.confirmed), totals:sumHours(results.map(r=>r.totals)),
    typhoonDates:TYPHOON_DATES.filter(d=>d.startsWith(month)),typhoonTotals:sumTyphoonHours(results.map(r=>r.typhoonTotals))};
}

