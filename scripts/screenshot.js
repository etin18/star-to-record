/**
 * 用 Playwright 開 App、灌入虛構資料、走完主要流程並截圖，同時收集 console 錯誤。
 * 先 `python3 scripts/serve.py 8790`，再
 *   PW_CORE=<playwright-core 路徑> node scripts/screenshot.js
 * 資料全是虛構的（團A、成員甲、賣家小明），repo 是公開的。
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require(process.env.PW_CORE);

const OUT = path.join(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:8790';

function findChromium() {
  if (process.env.PW_CHROME) return process.env.PW_CHROME;
  const base = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  const dirs = fs.readdirSync(base).filter((d) => d.startsWith('chromium'))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const d of dirs) for (const rel of ['chrome-headless-shell-mac-arm64/chrome-headless-shell', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
    const full = path.join(base, d, rel); if (fs.existsSync(full)) return full;
  }
}

const today = new Date();
const iso = (offset) => { const d = new Date(today); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
const nextMonth = (() => { const d = new Date(today.getFullYear(), today.getMonth() + 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();

const SEED = {
  groups: [{ id: 'gA', name: '團A' }, { id: 'gB', name: '團B' }],
  members: [
    { id: 'm1', groupId: 'gA', name: '成員甲' }, { id: 'm2', groupId: 'gA', name: '成員乙' }, { id: 'm3', groupId: 'gA', name: '成員丙' },
    { id: 'm4', groupId: 'gB', name: '成員丁' }, { id: 'm5', groupId: 'gB', name: '成員戊' }
  ],
  releases: [{ id: 'r1', groupId: 'gA', name: '回歸A' }, { id: 'r2', groupId: 'gA', name: '回歸B' }, { id: 'r3', groupId: 'gB', name: '預售專輯' }],
  accounts: [{ id: 'a1', name: '銀行甲' }, { id: 'a2', name: '銀行乙' }],
  parties: [{ id: 'p1', name: '賣家小明', platform: 'X' }, { id: 'p2', name: '買家小美', platform: 'Threads' }, { id: 'p3', name: '代購阿花', platform: 'IG' }],
  options: [
    { id: 'c1', kind: 'channel', name: '店家A' }, { id: 'c2', kind: 'channel', name: '平台B' },
    ...['賣貨便', '交貨便', '面交', '宅配'].map((n, i) => ({ id: 's' + i, kind: 'ship', name: n })),
    ...['演唱會', '周邊', '交通', '住宿', '餐飲', '其他'].map((n, i) => ({ id: 'x' + i, kind: 'expcat', name: n }))
  ],
  buys: [
    { id: 'b1', date: iso(-3), partyId: 'p1', partyName: '賣家小明', payMethod: '匯款', accountId: 'a1', paidDate: '', currency: 'TWD', arrival: '未到' },
    { id: 'b2', date: iso(-20), partyId: 'p3', partyName: '代購阿花', payMethod: '匯款', accountId: 'a1', paidDate: iso(-19), currency: 'TWD', arrival: '未到' },
    { id: 'b3', date: iso(-10), partyId: 'p1', partyName: '賣家小明', payMethod: '刷卡', accountId: 'a2', paidDate: iso(-10), currency: 'KRW', paidTwd: 0, pending: true, arrival: '未到', expectedMonth: nextMonth },
    { id: 'b4', date: iso(-30), partyId: 'p1', partyName: '賣家小明', payMethod: '貨付', paidDate: iso(-25), currency: 'TWD', arrival: '已到', arrivedDate: iso(-25) }
  ],
  buyItems: [
    { id: 'i1', buyId: 'b1', groupId: 'gA', releaseId: 'r1', memberIds: 'm1', channelId: 'c1', name: '簽售卡 1.0', price: 150, qty: 1, flags: '' },
    { id: 'i2', buyId: 'b1', groupId: 'gA', releaseId: 'r1', memberIds: 'm2', channelId: 'c1', name: '簽售卡 1.0', price: 100, qty: 1, flags: '多帶' },
    { id: 'i3', buyId: 'b2', groupId: 'gA', releaseId: 'r1', memberIds: '', isSet: true, channelId: 'c2', name: '預售特典', price: 880, qty: 1, flags: '' },
    { id: 'i4', buyId: 'b3', groupId: 'gB', releaseId: 'r3', memberIds: 'm4,m5', channelId: 'c2', name: '預售專輯', price: 31000, qty: 2, flags: '' },
    { id: 'i5', buyId: 'b4', groupId: 'gA', releaseId: 'r2', memberIds: 'm3', channelId: 'c1', name: '特典卡', price: 120, qty: 2, flags: '重複' },
    { id: 'i6', buyId: 'b4', groupId: 'gA', releaseId: 'r2', memberIds: '', channelId: 'c1', name: '空專', price: 80, qty: 1, flags: '' }
  ],
  buyFees: [
    { id: 'f1', buyId: 'b1', kind: '運費', amount: 38, paid: true },
    { id: 'f2', buyId: 'b2', kind: '後補款', amount: 80, paid: false, note: '國際運費' }
  ],
  sells: [
    { id: 's1', date: iso(-4), partyId: 'p2', partyName: '買家小美', content: '成員甲專卡 ×3', groupId: 'gA', amount: 120, payMethod: '匯款', accountId: 'a2', paidDate: '', shipMethod: '賣貨便', shipStatus: '未寄' },
    { id: 's2', date: iso(-6), partyId: 'p2', partyName: '買家小美', content: '空專', groupId: 'gA', amount: 90, payMethod: '匯款', accountId: 'a2', paidDate: iso(-5), shipMethod: '面交', shipStatus: '未寄' }
  ],
  expenses: [{ id: 'e1', date: iso(-2), category: '演唱會', content: '門票', amount: 3800, accountId: 'a1', groupId: 'gB' }],
  trinkets: [{ id: 't1', date: iso(-1), content: '扭蛋（虛構）', amount: 100, payMethod: '現金', accountId: '', note: '' }]
};

// 匯率不連真的網路：固定 1 台幣＝40 韓元，結果才穩定
const RATE_JSON = JSON.stringify({ date: '2026-11-01', twd: { krw: 40, jpy: 5, usd: 0.03 } });
const stubRates = (c) => c.route(/currency-api/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: RATE_JSON }));

const errors = [];
const checks = [];
const check = (name, ok) => { checks.push([name, ok]); console.log(ok ? '  ✓' : '  ✗', name); };

(async () => {
  const browser = await chromium.launch({ executablePath: findChromium(), headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await stubRates(ctx);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.addInitScript((seed) => {
    if (!localStorage.getItem('sl.data')) localStorage.setItem('sl.data', JSON.stringify(seed));
  }, SEED);
  await page.goto(BASE);
  await page.waitForSelector('#view .card, #view .empty');
  const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png') });
  const text = () => page.evaluate(() => document.body.innerText);

  /* ----- 首頁 ----- */
  await page.waitForFunction(() => document.body.innerText.includes('約 $1,550'));   // 匯率抓到後重畫
  await shot('01-首頁');
  let t = await text();
  const dueText = () => page.evaluate(() => (document.querySelector('#view .card.due') || {}).innerText || '');
  check('首頁最上面只有兩個數字：待付 $368（還沒付 288 含運費＋整單二補 80）、待收 $120', await page.evaluate(() => document.querySelector('#view .card').classList.contains('due')) && (await dueText()).replace(/\s+/g, ' ').trim() === '待付 $368 待收 $120');
  check('首頁有「還沒付」', t.includes('還沒付'));
  check('首頁有「預購中」（預計下下個月到貨的那張）', /^預購中\s/m.test(t) && t.includes('預計 ' + nextMonth + ' 到貨'));
  check('首頁有整單二補提醒（試算表裡的舊名稱「後補款」自動換成新名字）', t.includes('整單二補還沒付') && !t.includes('後補款'));
  check('首頁有買家還沒匯款、還沒寄', t.includes('買家還沒匯款') && t.includes('還沒寄'));
  check('首頁有待確認（外幣實付台幣沒填）', t.includes('待確認'));
  await page.click('[data-todo-fold="待確認"]');
  check('點「待確認」標題可以收合，只剩標題和數字', await page.evaluate(() => { const h = document.querySelector('[data-todo-fold="待確認"]'); const c = h.parentElement; return c.classList.contains('folded') && c.querySelectorAll('.item').length === 0 && h.textContent.includes('1'); }));
  await page.reload();
  await page.waitForSelector('#view .card');
  check('收合狀態會記住，其他組不受影響', await page.evaluate(() => document.querySelector('[data-todo-fold="待確認"]').parentElement.classList.contains('folded') && !document.querySelector('[data-todo-fold="還沒付"]').parentElement.classList.contains('folded')));
  await page.click('[data-todo-fold="待確認"]');
  check('再點一次就展開', await page.evaluate(() => document.querySelector('[data-todo-fold="待確認"]').parentElement.querySelectorAll('.item').length === 1));
  check('首頁「還沒付」那一列含一起付的運費（250＋38），跟待付對得起來', /簽售卡 1\.0[\s\S]{0,60}\$288/.test(t));
  check('首頁的韓元單沒填實付台幣：用匯率估成「約 $1,550」，不會把 ₩62,000 當台幣', t.includes('約 $1,550') && !t.includes('$62,000'));

  /* ----- 點進買單詳細，標示已付款 ----- */
  await page.click('[data-act="buy"][data-id="b1"]');
  await page.waitForSelector('.sheet [data-quick="paid"]');
  await shot('02-買單詳細');
  await page.click('[data-quick="paid"]');
  await page.click('.sheet [data-close]');
  t = await text();
  check('標示已付款後「還沒付」那組消失', !/^還沒付\s/m.test(t));
  check('付款後待付只剩整單二補 $80', (await dueText()).includes('待付 $80') || (await dueText()).replace(/\s+/g, ' ').includes('待付 $80'));

  /* ----- 記買單：從頭填一張 ----- */
  await page.click('[data-tab="add"]');
  await page.waitForSelector('[data-who]');
  await shot('03-記買單');
  check('最上面是「買了什麼」，賣家、付款、進度收成一行、成員也收起來', await page.evaluate(() => document.querySelector('#view [data-path]').dataset.path === 'items.0.name' && !document.querySelector('#view [data-pcombo]') && !document.querySelector('#view [data-stage]') && !document.querySelector('#view [data-member]') && /還沒填賣家 · 貨付 · 下單/.test(document.querySelector('[data-who]').textContent)));
  await page.click('[data-who]');
  // 賣家：打字搜尋
  await page.click('[data-pcombo="buy.partyId"]');
  check('點進賣家欄會列出所有對象', (await page.locator('.cb-opt').count()) === 3);
  await page.keyboard.type('阿');
  await shot('03b-搜尋賣家');
  check('打「阿」只剩代購阿花（另有一個「＋ 新增」）', (await page.locator('.cb-opt:not(.cb-new)').count()) === 1 && (await page.textContent('.cb-opt:not(.cb-new)')).includes('代購阿花'));
  await page.click('.cb-opt:not(.cb-new)');
  check('選了之後欄位顯示代購阿花', (await page.inputValue('[data-pcombo="buy.partyId"]')) === '代購阿花');
  await page.click('[data-pcombo="buy.partyId"]');
  await page.keyboard.type('新賣家甲');
  check('沒有符合的就出現「＋ 新增」', (await page.textContent('.cb-new')).includes('新賣家甲'));
  await page.keyboard.press('Enter');
  check('Enter 當場新增並選起來', (await page.evaluate(() => window.__sl.state.data.parties.length)) === 4 && (await page.inputValue('[data-pcombo="buy.partyId"]')) === '新賣家甲');
  await page.click('[data-pcombo="buy.partyId"]');
  await page.keyboard.type('賣家小');
  await page.click('.cb-opt:not(.cb-new)');
  // 精簡版：較少用的欄位平常收起來
  check('買單預設貨付，通路、多付、運費都在外面', await page.evaluate(() => document.querySelector('#view [data-paycombo="buy"]').value === '貨付:'
    && !!document.querySelector('#view [data-path="items.0.channelId"]') && !!document.querySelector('#view [data-path="items.0.extra"]') && document.querySelector('#view [data-shipfee].on').dataset.shipfee === 'none'));
  await page.click('[data-shipfee="quick"]');
  check('運費點 38，合計就是 38', (await page.textContent('button.btn[data-save]')).includes('38'));
  await page.click('[data-shipfee="other"]');
  await page.fill('[data-path="fees.0.amount"]', '65');
  check('運費點「其他」可以自己打', (await page.textContent('button.btn[data-save]')).includes('65'));
  await page.click('[data-shipfee="none"]');
  check('運費點「沒有」就拿掉', !(await page.textContent('button.btn[data-save]')).includes('65'));
  await page.selectOption('[data-paycombo="buy"]', '匯款:a1');
  check('買單表單平常只有常用欄位（沒有喊單日、幣別、二補、標記、其他費用、備註）', await page.evaluate(() =>
    ['buy.callDate', 'buy.currency', 'items.0.second', 'buy.note'].every((p) => !document.querySelector(`#view [data-path="${p}"]`))
    && !document.querySelector('#view [data-flag]') && !document.querySelector('#view [data-add-fee]')));
  check('通路沿用上一張的值，有值所以照樣顯示', await page.evaluate(() => !!document.querySelector('#view [data-path="items.0.channelId"]')));
  check('進度一排：喊單、已下單、已付款、已到貨，新單停在「已下單」', await page.evaluate(() =>
    [...document.querySelectorAll('#view [data-stage]')].map((b) => b.textContent).join(',') === '喊單,已下單,已付款,已到貨'
    && document.querySelector('#view [data-stage].on').dataset.stage === 'ordered'));
  await page.selectOption('[data-paycombo="buy"]', '匯款:a1');
  await page.click('[data-stage="paid"]');
  check('點「已付款」，付款日自動填今天', await page.evaluate(() => /^付款 /.test(document.querySelector('.stage-dates span').textContent.split(' · ').find((x) => x.startsWith('付款')) || '')));
  check('回歸排在成員上面（先選團，再選那團的人）', await page.evaluate(() => !!(document.querySelector('[data-relcombo="0"]').compareDocumentPosition(document.querySelector('[data-members="0"]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  await page.selectOption('[data-relcombo="0"]', 'r:r3');
  await page.click('[data-members="0"]');
  check('回歸換成別團，成員名單跟著換成那一團', await page.evaluate(() => [...document.querySelectorAll('[data-member]')].map((b) => b.textContent).join() === '成員丁,成員戊'));
  await page.click('[data-members="0"]');
  await page.selectOption('[data-relcombo="0"]', 'r:r1');
  await page.click('[data-members="0"]');
  await page.click('[data-member="0:m1"]');
  await page.click('[data-member="0:m2"]');
  check('品項名稱沒填時，提示會用「成員」當名稱', (await page.getAttribute('[data-path="items.0.name"]', 'placeholder')).includes('成員甲+成員乙'));
  await page.fill('[data-path="items.0.name"]', '簽售卡 2.0');
  await page.fill('[data-path="items.0.price"]', '150');
  check('選兩位成員清單不會自己關，那一行寫出兩位', (await page.textContent('[data-members="0"]')).includes('成員甲+成員乙'));
  await page.click('[data-more]');
  check('按「更多欄位」，通路、多付二補、標記、費用、備註都出來', await page.evaluate(() =>
    ['items.0.channelId', 'items.0.second', 'buy.note', 'buy.currency'].every((p) => !!document.querySelector(`#view [data-path="${p}"]`)) && !!document.querySelector('#view [data-flag]')));
  await page.click('[data-flag="0:多帶"]');
  const label = await page.textContent('button.btn[data-save]');
  check('合計跟著算（兩位成員、數量自動 2 → 300）', label.includes('300'));
  await page.click('[data-add-item]');
  check('新增一行會帶入上一行的回歸', (await page.inputValue('[data-relcombo="1"]')) === 'r:r1');
  await page.click('[data-del-item="1"]');
  // 往回點「喊單」：只有喊單日，下單日、付款日清掉
  await page.click('[data-stage="called"]');
  check('往回點「喊單」，下單日和付款日清掉', await page.evaluate(() => { const b = window.__sl.state.data && document.querySelector('.stage-dates span').textContent; return b.startsWith('喊單 ') && !b.includes('下單 ') && !b.includes('付款'); }));
  await page.click('[data-dates]');
  check('「改日期」打開後可以改喊單日、預計到貨', await page.evaluate(() => !!document.querySelector('#view [data-path="buy.callDate"]') && !!document.querySelector('#view [data-path="buy.expectedMonth"]') && !document.querySelector('#view [data-path="buy.date"]')));
  await page.fill('[data-path="buy.callDate"]', '2026-10-01');
  // 多付、二補：每一張多 30 和 70 → (150+30+70)×2 ＝ 500
  await page.fill('[data-path="items.0.extra"]', '30');
  await page.fill('[data-path="items.0.second"]', '70');
  const sub = await page.textContent('[data-sub="0"]');
  check('小計列出算式 (150＋30＋70)×2 ＝ $500', sub.includes('(150＋30＋70)×2') && sub.includes('$500'));
  await page.click('[data-add-fee]');
  check('費用類別裡有「整單二補」、沒有「後補款」', await page.evaluate(() => { const o = [...document.querySelectorAll('[data-path="fees.0.kind"] option')].map((x) => x.value); return o.includes('整單二補') && !o.includes('後補款'); }));
  await page.fill('[data-path="fees.0.amount"]', '38');
  check('合計含多付、二補和運費（500＋38）', (await page.textContent('button.btn[data-save]')).includes('538'));
  await shot('04-買單填好');
  await page.click('button.btn[data-save]');
  await page.waitForSelector('.toast');
  const saved = await page.evaluate(() => window.__sl.state.data.buys.length);
  check('買單存起來了', saved === 5);
  check('這張單有喊單日、沒有下單日', await page.evaluate(() => window.__sl.state.data.buys.some((b) => b.callDate === '2026-10-01' && b.date === '')));
  check('品項存了多付 30、二補 70', await page.evaluate(() => window.__sl.state.data.buyItems.some((i) => i.extra === 30 && i.second === 70)));

  // 首頁「還沒下單」
  await page.click('[data-tab="home"]');
  check('首頁有「還沒下單」，而且在最近的上面', await page.evaluate(() => { const t = document.body.innerText; return /^還沒下單\s/m.test(t) && t.indexOf('還沒下單') < t.indexOf('最近'); }));
  await page.locator('.item[data-act="buy"]', { hasText: '簽售卡 2.0' }).first().click();
  await page.waitForSelector('[data-quick="ordered"]');
  check('詳細頁的品項列出多付、二補，還有「標示已下單」', (await text()).includes('單價 $150 ＋ 多付 $30 ＋ 二補 $70，× 2') && (await text()).includes('標示已下單'));
  await page.click('[data-quick="ordered"]');
  await page.click('.sheet [data-close]');
  check('標示已下單後，離開「還沒下單」', !/^還沒下單\s/m.test(await text()));

  /* ----- 一起到貨：兩張單一起寄到超商，運費 38 平分 ----- */
  check('首頁「還沒到貨」旁邊有「一起到貨」', await page.locator('[data-ship-open]').count() === 1);
  await page.click('[data-ship-open]');
  await page.waitForSelector('.sheet [data-ship-pick]');
  await page.click('[data-ship-pick="b1"]');
  await page.click('[data-ship-pick="b2"]');
  await page.fill('[data-ship="amount"]', '38');
  check('打運費時每張馬上顯示分多少（19、19）', (await page.textContent('[data-ship-share="b1"]')).includes('19') && (await page.textContent('[data-ship-share="b2"]')).includes('19'));
  check('輸入運費時焦點沒有掉', await page.evaluate(() => document.activeElement && document.activeElement.dataset.ship === 'amount'));
  await shot('22-一起到貨');
  await page.click('[data-ship-go]');
  const shipped = await page.evaluate(() => {
    const d = window.__sl.state.data;
    const fees = d.buyFees.filter((f) => f.shipId);
    return { arrived: ['b1', 'b2'].every((id) => d.buys.find((b) => b.id === id).arrival === '已到'), amounts: fees.map((f) => f.amount), same: new Set(fees.map((f) => f.shipId)).size === 1, b1date: d.buys.find((b) => b.id === 'b1').date };
  });
  check('兩張都標成已到貨，各多一筆 19 的運費、同一個一起寄編號', shipped.arrived && shipped.amounts.join(',') === '19,19' && shipped.same);
  check('一起到貨不會動到原本的下單日', shipped.b1date === SEED.buys[0].date);
  await page.click('[data-tab="history"]');
  await page.locator('.item[data-act="buy"][data-id="b1"]').click();
  await page.waitForSelector('.sheet [data-ship-edit]');
  check('詳細頁有「一起寄」：共 $38、這張分 $19，列出另一張單', (await text()).includes('超商運費共 $38，2 張單平分，這張分 $19') && (await page.locator('.sheet .item[data-act="buy"][data-id="b2"]').count()) === 1);
  await shot('23-一起寄詳細');
  page.once('dialog', (dl) => dl.accept('40'));
  await page.click('[data-ship-edit]');
  check('改運費成 40，兩張重新平分成 20、20', await page.evaluate(() => window.__sl.state.data.buyFees.filter((f) => f.shipId).map((f) => f.amount).join(',') === '20,20'));
  await page.click('[data-quick="edit"]');
  await page.waitForSelector('.sheet [data-save]');
  check('編輯表單裡一起寄的運費不能直接改', (await text()).includes('運費 · 一起寄') && (await page.locator('.sheet .subitem', { hasText: '一起寄' }).locator('input').count()) === 0);
  await page.click('.sheet [data-close]');
  await page.locator('.item[data-act="buy"][data-id="b1"]').click();
  // 其中一張標成已取消：它分到 0，運費改由另一張全付
  await page.click('.sheet .item[data-act="buy"][data-id="b2"]');
  page.once('dialog', (dl) => dl.accept());
  await page.click('[data-quick="cancel"]');
  check('一起寄的其中一張取消：它分到 0，另一張分到全部 40', await page.evaluate(() => { const f = window.__sl.state.data.buyFees.filter((x) => x.shipId); return f.find((x) => x.buyId === 'b1').amount === 40 && f.find((x) => x.buyId === 'b2').amount === 0; }));
  check('取消的那張詳細頁寫「這張取消了，不分運費」', (await text()).includes('這張取消了，不分運費'));
  // 恢復成已到：又變回平分
  await page.click('[data-quick="edit"]');
  check('已取消的單打開編輯，看得到「這張單已取消」', await page.isChecked('.sheet [data-cancel-buy]'));
  await page.uncheck('.sheet [data-cancel-buy]');
  await page.click('.sheet [data-who]');
  check('取消掉勾後，進度回到「已到貨」', await page.evaluate(() => document.querySelector('.sheet [data-stage].on').dataset.stage === 'arrived'));
  await page.click('.sheet [data-save]');
  check('取消的單恢復後，運費又變回 20、20', await page.evaluate(() => window.__sl.state.data.buyFees.filter((f) => f.shipId).map((f) => f.amount).join(',') === '20,20'));
  await page.click('[data-tab="history"]');
  await page.locator('.item[data-act="buy"][data-id="b1"]').click();
  page.once('dialog', (dl) => dl.accept());
  await page.click('[data-ship-undo]');
  check('取消一起寄：兩張的一起寄運費都刪掉，到貨狀態不變', await page.evaluate(() => { const d = window.__sl.state.data; return !d.buyFees.some((f) => f.shipId) && d.buys.find((b) => b.id === 'b2').arrival === '已到'; }));
  await page.click('.sheet [data-close]');

  /* ----- 報表 ----- */
  await page.click('[data-tab="report"]');
  await shot('05-報表');
  await page.click('[data-period="all"]');
  await shot('06-報表-全部');
  t = await text();
  check('報表有依團看與多帶', t.includes('依團看') && t.includes('多帶'));
  await page.click('[data-act="group"][data-id="gA"]');
  await page.waitForSelector('.sheet [data-act="collection"]');
  await shot('07-團A');
  await page.click('[data-act="collection"][data-id="r1"]');
  await page.waitForSelector('table.matrix');
  await shot('08-收集表');
  const matrix = await page.evaluate(() => document.querySelector('table.matrix').innerText);
  check('收集表有通路與成員欄', matrix.includes('店家A') && matrix.includes('成員甲'));
  await page.click('.sheet[data-sheet="collection"] [data-close]');
  await page.click('.sheet[data-sheet="group"] [data-close]');

  /* ----- 明細 ----- */
  await page.click('[data-tab="history"]');
  await shot('09-明細');
  check('明細的小計在篩選和列表中間', await page.evaluate(() => { const c = [...document.querySelectorAll('#hist-results > .card')]; return c.length === 2 && c[0].innerText.includes('本期小計'); }));
  const expectBuy = await page.evaluate(() => Object.values(window.Calc.paidByBuy(window.__sl.state.data)).reduce((a, b) => a + b, 0));
  check('明細小計的買單＝真的付出去的錢（還沒付的不算）', (await page.textContent('#hist-results .card .field .amt')).replace(/[^\d]/g, '') === String(Math.round(expectBuy)));
  await page.selectOption('[data-filter="flag"]', '多帶');
  check('篩「多帶」只剩買單', (await page.locator('.kk.buy').count()) > 0 && (await page.locator('.kk.sell').count()) === 0);
  await page.selectOption('[data-filter="flag"]', '');
  // 搜尋：一個字一個字打，輸入框要一直在、一直有焦點
  await page.click('[data-filter="q"]');
  await page.keyboard.type('簽售');
  check('搜尋可以連續打字，焦點沒有掉', await page.evaluate(() => document.activeElement && document.activeElement.dataset.filter === 'q' && document.activeElement.value === '簽售'));
  check('搜尋「簽售」只剩有簽售的列', (await page.locator('#hist-results .item').count()) > 0 && (await page.locator('#hist-results .item', { hasText: '空專' }).count()) === 0);
  await page.fill('[data-filter="q"]', '');
  check('清空搜尋後列表回來', (await page.locator('#hist-results .item').count()) > 2);
  check('明細每一列都有種類圖示與小字', (await page.locator('.item .av').count()) === (await page.locator('.item .kk').count()));

  /* ----- 賣單、花費 ----- */
  await page.click('[data-tab="add"]');
  await page.click('[data-addkind="sell"]');
  await page.waitForSelector('[data-path="amount"]');
  await page.fill('[data-path="amount"]', '200');
  await shot('10-記賣單');
  await page.click('button.btn[data-save]');
  check('賣單存起來了', (await page.evaluate(() => window.__sl.state.data.sells.length)) === 3);
  check('存完之後賣單表單清空', (await page.inputValue('[data-path="amount"]')) === '');
  await page.click('[data-addkind="expense"]');
  await page.waitForSelector('[data-path="amount"]');
  await page.fill('[data-path="amount"]', '500');
  await shot('11-記花費');
  await page.click('button.btn[data-save]');
  check('花費存起來了', (await page.evaluate(() => window.__sl.state.data.expenses.length)) === 2);

  /* ----- ㄒㄈㄨ：自己亂花的錢，另外算 ----- */
  const spendBefore = await page.evaluate(() => window.Calc.summary(window.__sl.state.data, null).spend);
  await page.click('[data-tab="add"]');
  await page.click('[data-addkind="trinket"]');
  await page.waitForSelector('[data-path="content"]');
  check('記一筆有第四種「ㄒㄈㄨ」，欄位只有日期、內容、金額、付款、照片、備註', await page.evaluate(() => {
    const paths = [...document.querySelectorAll('#view [data-path]')].map((e) => e.dataset.path).sort().join(',');
    return paths === 'amount,content,date,note' && !!document.querySelector('#view [data-paycombo="trinket"]') && !!document.querySelector('#view [data-add-photo]');
  }));
  await page.fill('[data-path="content"]', '捏捏（虛構）');
  await page.fill('[data-path="amount"]', '250');
  await page.selectOption('[data-paycombo="trinket"]', '匯款:a1');
  await shot('24-記ㄒㄈㄨ');
  await page.click('button.btn[data-save]');
  check('ㄒㄈㄨ 存起來了（匯款・銀行甲）', await page.evaluate(() => window.__sl.state.data.trinkets.some((x) => x.amount === 250 && x.payMethod === '匯款' && x.accountId === 'a1')));
  check('ㄒㄈㄨ 不算進追星的花費', (await page.evaluate(() => window.Calc.summary(window.__sl.state.data, null).spend)) === spendBefore);
  await page.click('[data-tab="report"]');
  await page.click('[data-period="all"]');
  check('報表有 ㄒㄈㄨ 自己一格：全部 2 筆 $350', (await text()).replace(/\s+/g, ' ').includes('全部 2 筆 −$350') || /全部 2 筆\s*\$350/.test(await text()));
  await page.click('[data-tab="history"]');
  check('明細有 ㄒㄈㄨ 的列和小計', (await page.locator('.kk.trinket').count()) === 2 && (await page.textContent('#hist-results')).includes('ㄒㄈㄨ'));
  await page.locator('.item[data-act="trinket"]', { hasText: '捏捏' }).click();
  await page.waitForSelector('.sheet [data-path="content"]');
  check('點 ㄒㄈㄨ 那一列可以編輯', (await page.inputValue('.sheet [data-path="content"]')) === '捏捏（虛構）');
  page.once('dialog', (dl) => dl.accept());
  await page.click('.sheet [data-delete]');
  check('ㄒㄈㄨ 可以刪掉', await page.evaluate(() => window.__sl.state.data.trinkets.length === 1));

  /* ----- 照片：加、看大圖、刪、取消、打包、匯入 ----- */
  const makePng = async (color) => page.evaluate(async (c) => {
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 400;
    const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 600, 400); g.fillStyle = '#fff'; g.fillRect(40, 40, 200, 120);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, color);
  const p1 = path.join(OUT, '_p1.png'), p2 = path.join(OUT, '_p2.png');
  fs.writeFileSync(p1, Buffer.from(await makePng('#c46'))); fs.writeFileSync(p2, Buffer.from(await makePng('#48c')));
  const photoCount = () => page.evaluate(async () => (await window.__sl.PhotoDB.all()).length);

  await page.click('[data-tab="add"]');
  await page.click('[data-addkind="sell"]');
  await page.fill('[data-path="amount"]', '321');
  await page.click('[data-more]');
  await page.setInputFiles('#photo-file', [p1, p2]);
  await page.waitForFunction(() => document.querySelectorAll('.thumbs img[data-thumb]').length === 2 && [...document.querySelectorAll('.thumbs img[data-thumb]')].every((i) => i.naturalWidth > 0));
  check('一次選兩張照片，縮圖都出現', (await photoCount()) === 2);
  await shot('19-加照片');
  await page.click('[data-del-photo]');
  check('按 ✕ 移除新加的照片，馬上從本機刪掉', (await photoCount()) === 1);
  await page.click('button.btn[data-save]');
  check('存起來之後這張賣單帶著 1 張照片', await page.evaluate(() => window.__sl.state.data.sells.some((s) => s.amount === 321 && s.photoIds.split(',').length === 1)));

  // 明細 → 詳細 → 大圖
  await page.click('[data-tab="history"]');
  check('明細那一列標出「照片 1」', (await text()).includes('照片 1'));
  await page.locator('.item[data-act="sell"]', { hasText: '照片 1' }).first().click();
  await page.waitForSelector('.sheet .thumb img');
  await page.click('.sheet .thumb');
  await page.waitForFunction(() => { const i = document.querySelector('.viewer-img img'); return i && i.naturalWidth > 0; });
  await shot('20-看大圖');
  check('點縮圖開大圖檢視器', true);
  await page.click('.sheet[data-sheet="pv"] [data-close]');

  // 編輯時加一張再取消，照片不能留在手機裡
  await page.click('[data-quick="edit"]');
  const before = await photoCount();
  await page.setInputFiles('#photo-file', [p2]);
  await page.waitForFunction(() => document.querySelectorAll('.sheet .thumbs img[data-thumb]').length === 2);
  await page.click('.sheet [data-close]');
  await page.waitForTimeout(200);
  check('編輯到一半取消，這次新加的照片會一起清掉', (await photoCount()) === before);

  // 刪掉原本的照片：要按「存起來」才真的刪
  await page.locator('.item[data-act="sell"]', { hasText: '照片 1' }).first().click();
  await page.click('[data-quick="edit"]');
  await page.click('.sheet [data-del-photo]');
  await page.click('.sheet [data-close]');
  await page.waitForTimeout(150);
  check('移除原本的照片後取消，照片還在', (await photoCount()) === before);

  // 設定頁：統計、匯出
  await page.click('#btn-gear');
  await page.waitForSelector('[data-export]');
  await page.waitForFunction(() => document.body.innerText.includes('共 1 張'));
  await shot('21-設定-照片與資料');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-export]')]);
  const zipPath = path.join(OUT, '_backup.zip');
  await dl.saveAs(zipPath);
  const zipBytes = fs.readFileSync(zipPath);
  const zipText = zipBytes.toString('latin1');
  check('匯出的是 zip，裡面有照片、data.json、manifest.json', zipBytes.slice(0, 2).toString() === 'PK' && zipText.includes('data.json') && zipText.includes('manifest.json') && /photos\/[0-9a-f-]+\.jpg/.test(zipText));
  check('檔名是 STAR-TO-RECORD_備份_日期.zip', /^STAR-TO-RECORD_備份_\d{4}-\d{2}-\d{2}\.zip$/.test(dl.suggestedFilename()));
  const sellsBefore = await page.evaluate(() => window.__sl.state.data.sells.length);

  // 全新的瀏覽器（沒有任何資料）匯入同一個 zip
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await stubRates(ctx2);
  const page2 = await ctx2.newPage();
  page2.on('pageerror', (e) => errors.push('[匯入頁] ' + String(e)));
  await page2.goto(BASE);
  await page2.waitForSelector('#view .card');
  await page2.click('#btn-gear');
  await page2.setInputFiles('#import-file', zipPath);
  await page2.waitForSelector('.toast');
  const got = await page2.evaluate(async () => ({ sells: window.__sl.state.data.sells.length, buys: window.__sl.state.data.buys.length, photos: (await window.__sl.PhotoDB.all()).length, outbox: window.__sl.state.outbox.length }));
  check('新手機匯入後，紀錄和照片都回來', got.sells === sellsBefore && got.buys === 5 && got.photos === 1);
  // 再匯入一次：合併，不重複
  await page2.setInputFiles('#import-file', zipPath);
  await page2.waitForTimeout(600);
  const again = await page2.evaluate(async () => ({ sells: window.__sl.state.data.sells.length, photos: (await window.__sl.PhotoDB.all()).length }));
  check('重複匯入不會多出紀錄', again.sells === sellsBefore && again.photos === 1);
  await page2.click('.sheet [data-close]');
  await page2.click('[data-tab="history"]');
  await page2.locator('.item[data-act="sell"]', { hasText: '照片 1' }).first().click();
  await page2.waitForFunction(() => { const i = document.querySelector('.sheet .thumb img'); return i && i.naturalWidth > 0; });
  check('匯入後的賣單縮圖看得到', true);
  await ctx2.close();

  // 刪掉整張單，照片一起清掉
  await page.click('.sheet [data-close]');
  await page.click('[data-tab="history"]');
  await page.locator('.item[data-act="sell"]', { hasText: '照片 1' }).first().click();
  await page.click('[data-quick="edit"]');
  page.once('dialog', (d) => d.accept());
  await page.click('.sheet [data-delete]');
  await page.waitForTimeout(250);
  check('刪掉整張單，照片也一起清掉', (await photoCount()) === 0);
  fs.rmSync(p1, { force: true }); fs.rmSync(p2, { force: true }); fs.rmSync(zipPath, { force: true });

  /* ----- 舊的貨付單（到貨日空白、付款日不詳）打開再存，日期不會變成今天 ----- */
  await page.evaluate(() => {
    const sl = window.__sl;
    sl.putBuy({ id: 'old1', date: '', payMethod: '貨付', paidDate: '日期不詳', currency: 'TWD', arrival: '已到', arrivedDate: '' },
      [{ id: 'oi1', groupId: 'gA', name: '舊貨付', price: 300, qty: 1 }], []);
    sl.openForm('buy', sl.state.data.buys.find((b) => b.id === 'old1'));
  });
  await page.click('.sheet [data-save]');
  check('舊貨付單存檔後，付款日還是日期不詳、到貨日還是空白', await page.evaluate(() => { const b = window.__sl.state.data.buys.find((x) => x.id === 'old1'); return b.paidDate === '日期不詳' && b.arrivedDate === ''; }));
  await page.evaluate(() => { window.__sl.state.data.buys = window.__sl.state.data.buys.filter((b) => b.id !== 'old1'); window.__sl.state.data.buyItems = window.__sl.state.data.buyItems.filter((i) => i.buyId !== 'old1'); window.__sl.render(); });

  /* ----- 一起寄的單被刪掉：運費總額不變，改由剩下的單分 ----- */
  await page.click('[data-tab="home"]');
  await page.click('[data-ship-open]');
  const cands = await page.$$eval('.sheet [data-ship-pick]', (els) => els.map((e) => e.dataset.shipPick));
  for (const id of cands.slice(0, 3)) await page.click(`[data-ship-pick="${id}"]`);
  await page.fill('[data-ship="amount"]', '38');
  await page.click('[data-ship-go]');
  const before3 = await page.evaluate(() => window.__sl.state.data.buyFees.filter((f) => f.shipId).map((f) => f.amount).sort().join(','));
  const victim = cands[cands.length > 2 ? 2 : 1];
  await page.click('[data-tab="history"]');
  await page.locator(`.item[data-act="buy"][data-id="${victim}"]`).click();
  await page.click('[data-quick="edit"]');
  page.once('dialog', (dl) => dl.accept());
  await page.click('.sheet [data-delete]');
  const after = await page.evaluate(() => window.__sl.state.data.buyFees.filter((f) => f.shipId).map((f) => f.amount).sort().join(','));
  check(`刪掉一起寄的其中一張（${cands.length >= 3 ? '14,12,12' : '19,19'} → 剩下的平分 38）`, (cands.length >= 3 ? before3 === '12,12,14' && after === '19,19' : before3 === '19,19' && after === '38'));

  /* ----- 設定、主題 ----- */
  await page.click('#btn-gear');
  await page.waitForSelector('.sheet [data-theme-pick]');
  check('設定頁寫出估算用的匯率（1 台幣 ≈ 40 韓元）', (await text()).includes('1 台幣 ≈ 40 韓元'));
  check('設定頁的「對象」預設收合', (await page.locator('[data-act="edit-simple"][data-kind="parties"]').count()) === 0);
  await page.click('[data-collapse="parties"]');
  check('點標題可以展開', (await page.locator('[data-act="edit-simple"][data-kind="parties"]').count()) === 4);
  await page.click('[data-collapse="parties"]');
  await shot('12-設定');
  await page.click('[data-theme-pick="dark"]');
  await shot('13-設定-深色');
  await page.click('[data-theme-pick="glow"]');
  await shot('14-設定-粉紫');
  const tone = await page.evaluate(() => document.documentElement.dataset.tone);
  check('粉紫主題是玻璃（photo）', await page.evaluate(() => document.documentElement.dataset.theme) === 'photo' && tone === 'dark');
  await page.click('.sheet [data-close]');
  await shot('15-首頁-粉紫');

  /* ----- 自訂背景：用程式畫一張亮的照片餵進去，字色應該換成深色 ----- */
  const bright = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 800;
    const g = c.getContext('2d'); g.fillStyle = '#f6f0c8'; g.fillRect(0, 0, 400, 800);
    g.fillStyle = '#9fd3ff'; g.fillRect(0, 400, 400, 400);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  fs.writeFileSync(path.join(OUT, '_bright.png'), Buffer.from(bright));
  await page.click('#btn-gear');
  await page.click('[data-theme-pick="custom"]');
  await page.setInputFiles('#bg-file', path.join(OUT, '_bright.png'));
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--bg-img').startsWith('url('));
  await shot('16-設定-自訂背景');
  check('亮照片也是深色玻璃＋白字', await page.evaluate(() => document.documentElement.dataset.glass === 'deep' && document.documentElement.dataset.tone === 'dark'));
  check('字色是白色', await page.evaluate(() => getComputedStyle(document.body).color === 'rgb(255, 255, 255)'));
  await page.fill('[data-slider="dim"]', '80');
  await page.dispatchEvent('[data-slider="dim"]', 'input');
  check('壓暗拉到 80% 也一樣', await page.evaluate(() => document.documentElement.dataset.glass === 'deep' && document.documentElement.style.getPropertyValue('--dim') === '0.8'));
  await page.click('.sheet [data-close]');
  await shot('17-首頁-自訂背景');

  /* ----- 遮住金額 ----- */
  await page.click('[data-tab="home"]');
  await page.click('#btn-eye');
  t = await text();
  check('遮住金額後出現 $•••', t.includes('$•••'));
  await shot('18-遮住金額');

  /* ----- 舊版留下的重複選項（每台裝置各建一組），還有存成編號的寄送方式 ----- */
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await stubRates(ctx3);
  const page3 = await ctx3.newPage();
  page3.on('pageerror', (e) => errors.push('[整理頁] ' + String(e)));
  const dupSeed = JSON.parse(JSON.stringify(SEED));
  dupSeed.options = [
    ...['賣貨便', '交貨便', '面交', '宅配'].map((n, i) => ({ id: 'old-a' + i, kind: 'ship', name: n, createdAt: '2026-10-08T11:11:01.098Z' })),
    ...['賣貨便', '交貨便', '面交', '宅配'].map((n, i) => ({ id: 'old-b' + i, kind: 'ship', name: n, createdAt: '2026-10-08T11:24:17.317Z' })),
    ...['演唱會', '周邊'].map((n, i) => ({ id: 'old-c' + i, kind: 'expcat', name: n, createdAt: '2026-10-08T11:11:01.098Z' })),
    ...['演唱會', '周邊'].map((n, i) => ({ id: 'old-d' + i, kind: 'expcat', name: n, createdAt: '2026-10-13T11:22:36.772Z' })),
    { id: 'c1', kind: 'channel', name: '店家A', createdAt: '2026-10-08T11:00:00.000Z' },
    { id: 'c1dup', kind: 'channel', name: '店家A', createdAt: '2026-10-09T11:00:00.000Z' },
    { id: 'c2', kind: 'channel', name: '平台B', createdAt: '2026-10-08T11:00:00.000Z' }
  ];
  dupSeed.buyItems[0].channelId = 'c1dup';                 // 品項的通路指到後建的那個
  dupSeed.sells[0].shipMethod = 'old-b0';                  // 賣單存的是編號
  await page3.addInitScript((sd) => { if (!localStorage.getItem('sl.data')) localStorage.setItem('sl.data', JSON.stringify(sd)); }, dupSeed);
  await page3.goto(BASE);
  await page3.waitForSelector('#view .card');
  const tidy = await page3.evaluate(() => {
    const d = window.__sl.state.data;
    return { ship: d.options.filter((o) => o.kind === 'ship').map((o) => o.id).join(','), expcat: d.options.filter((o) => o.kind === 'expcat').length,
      channel: d.options.filter((o) => o.kind === 'channel').map((o) => o.id).join(','), item: d.buyItems.find((i) => i.id === 'i1').channelId, sell: d.sells.find((x) => x.id === 's1').shipMethod,
      removes: window.__sl.state.outbox.filter((x) => x.action === 'remove' && x.entity === 'options').length };
  });
  check('重複的寄送方式只留最早建的那組（4 個）', tidy.ship === 'old-a0,old-a1,old-a2,old-a3');
  check('重複的花費類別、通路也合併', tidy.expcat === 2 && tidy.channel === 'c1,c2');
  check('品項的通路從被刪的那個改指到留下的', tidy.item === 'c1');
  check('賣單的寄送方式從編號換回名字', tidy.sell === '賣貨便');
  check('被刪的選項排進待送出，會從試算表刪掉（4＋2＋1＝7 筆）', tidy.removes === 7);
  check('首頁顯示「賣貨便」，不是編號', (await page3.evaluate(() => document.body.innerText)).includes('· 賣貨便') && !(await page3.evaluate(() => document.body.innerText)).includes('old-b0'));
  await page3.reload();
  await page3.waitForSelector('#view .card');
  check('重新打開不會再刪或再加', await page3.evaluate(() => window.__sl.state.data.options.length === 8 && window.__sl.state.outbox.filter((x) => x.action === 'remove').length === 7));
  // 記一張新賣單、選寄送方式：存名字
  await page3.click('[data-tab="add"]');
  await page3.click('[data-addkind="sell"]');
  await page3.fill('[data-path="amount"]', '150');
  await page3.click('[data-who]');
  await page3.selectOption('[data-path="shipMethod"]', { label: '面交' });
  await page3.click('button.btn[data-save]');
  check('新賣單的寄送方式存的是名字「面交」', await page3.evaluate(() => window.__sl.state.data.sells.some((s) => s.amount === 150 && s.shipMethod === '面交')));
  await ctx3.close();

  /* ----- 後端還是 v4（沒有 ㄒㄈㄨ 分頁）：先不給記，同步也不會把手機上的 ㄒㄈㄨ 清掉 ----- */
  const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await stubRates(ctx4);
  const fakeApi = 'https://example.invalid/exec';
  const listV4 = Object.assign({ ok: true, apiVersion: 'v4' }, ...['groups', 'members', 'releases', 'accounts', 'parties', 'options', 'buys', 'buyItems', 'buyFees', 'sells', 'expenses'].map((k) => ({ [k]: SEED[k] || [] })));
  await ctx4.route(fakeApi, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(listV4) }));
  const page4 = await ctx4.newPage();
  page4.on('pageerror', (e) => errors.push('[舊後端頁] ' + String(e)));
  await page4.addInitScript(([sd, api]) => { if (!localStorage.getItem('sl.data')) { localStorage.setItem('sl.data', JSON.stringify(sd)); localStorage.setItem('sl.api', api); } }, [SEED, fakeApi]);
  await page4.goto(BASE);
  await page4.waitForFunction(() => window.__sl.state.sync.backend === 'v4');
  check('舊後端同步後，手機上的 ㄒㄈㄨ 沒有被清掉', await page4.evaluate(() => window.__sl.state.data.trinkets.length === 1));
  await page4.click('[data-tab="add"]');
  await page4.click('[data-addkind="trinket"]');
  check('舊後端時 ㄒㄈㄨ 表單提醒要先更新、沒有存的按鈕', (await page4.evaluate(() => document.body.innerText)).includes('後端還沒更新') && (await page4.locator('#view button.btn[data-save]').count()) === 0);
  await ctx4.close();

  /* ----- 台幣單被勾了待確認（從舊表格匯入的）：要看得懂原因、也要能取消 ----- */
  const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await stubRates(ctx5);
  const page5 = await ctx5.newPage();
  page5.on('pageerror', (e) => errors.push('[待確認頁] ' + String(e)));
  const seed5 = Object.assign({}, SEED, { buys: SEED.buys.concat({ id: 'b9', date: '', callDate: iso(-2), partyId: 'p1', partyName: '賣家小明', payMethod: '貨付', currency: 'TWD', arrival: '未到' }).map((b) => (b.id === 'b4' ? Object.assign({}, b, { pending: true }) : b)) });
  await page5.addInitScript((sd) => { if (!localStorage.getItem('sl.data')) localStorage.setItem('sl.data', JSON.stringify(sd)); }, seed5);
  await page5.goto(BASE);
  await page5.waitForSelector('[data-todo-fold="待確認"]');
  check('首頁待處理的順序：還沒寄、還沒到貨、還沒下單、待確認', await page5.evaluate(() => { const o = [...document.querySelectorAll('[data-todo-fold]')].map((h) => h.dataset.todoFold).filter((x) => ['還沒寄', '還沒到貨', '還沒下單', '待確認'].includes(x)); return o.join() === '還沒寄,還沒到貨,還沒下單,待確認'; }));
  const pend5 = () => page5.evaluate(() => { const h = document.querySelector('[data-todo-fold="待確認"]'); return h ? h.parentElement.innerText : ''; });
  check('台幣單的待確認寫「金額或日期待確認」，外幣單才寫實付台幣還沒填', (await pend5()).includes('金額或日期待確認') && (await pend5()).includes('實付台幣還沒填 · 韓元單') && !(await pend5()).includes('台幣單'));
  const row5 = page5.locator('.card.todo', { has: page5.locator('[data-todo-fold="待確認"]') }).locator('.item', { hasText: '金額或日期待確認' });
  await row5.click();
  await page5.click('[data-quick="edit"]');
  check('台幣單有勾待確認時，編輯頁看得到勾選框', (await page5.locator('[data-path="buy.pending"]').count()) === 1);
  await page5.reload();
  await page5.waitForSelector('[data-todo-fold="待確認"]');
  await row5.click();
  await page5.waitForSelector('[data-quick="confirmed"]');
  await page5.screenshot({ path: path.join(OUT, '待確認-確認無誤.png') });
  await page5.click('[data-quick="confirmed"]');
  check('按「確認無誤」後就不在待確認，外幣單還在', await page5.evaluate(() => !window.__sl.state.data.buys.find((b) => b.id === 'b4').pending) && !(await pend5()).includes('金額或日期待確認') && (await pend5()).includes('實付台幣還沒填'));
  await ctx5.close();

  /* ----- 賣單：留 20 走賣貨便、進度、日期 ----- */
  const ctx6 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await stubRates(ctx6);
  const page6 = await ctx6.newPage();
  page6.on('pageerror', (e) => errors.push('[賣單頁] ' + String(e)));
  const seed6 = Object.assign({}, SEED, { groups: [SEED.groups[0]], sells: [] });
  await page6.addInitScript((sd) => { if (!localStorage.getItem('sl.data')) localStorage.setItem('sl.data', JSON.stringify(sd)); }, seed6);
  await page6.goto(BASE);
  const sell6 = () => page6.evaluate(() => window.__sl.state.data.sells[0]);
  const calc6 = () => page6.evaluate(() => ({ due: window.Calc.receivable(window.__sl.state.data), flow: (window.Calc.accountFlows(window.__sl.state.data, null).a1 || {}).in || 0, income: window.Calc.summary(window.__sl.state.data, null).income }));
  await page6.click('[data-tab="add"]');
  await page6.click('[data-addkind="sell"]');
  await page6.click('[data-members="s"]');
  await page6.click('[data-smember="m1"]');
  await page6.click('[data-members="s"]');
  await page6.click('[data-who]');
  check('只有一個團時不用選團，成員收成一行；寄送預設賣貨便', await page6.evaluate(() => !document.querySelector('#view [data-path="groupId"]') && document.querySelector('[data-members="s"]').textContent.includes('成員甲') && !document.querySelector('#view [data-smember]') && document.querySelector('#view [data-path="shipMethod"]').value === '賣貨便'));
  await page6.fill('[data-path="content"]', '人形吊飾（虛構）');
  await page6.fill('[data-path="amount"]', '387');
  await page6.selectOption('[data-paycombo="sell"]', '匯款:a1');
  await page6.click('[data-cod="quick"]');
  check('金額 387 留 20 → 匯款應收 367、取貨時收 20', /匯款應收\s*\$367[\s\S]*取貨時收\s*\$20/.test(await page6.textContent('[data-codsum]')));
  await page6.fill('[data-path="amount"]', '400');
  check('改金額時匯款應收馬上跟著變', (await page6.textContent('[data-codsum]')).includes('$380'));
  await page6.fill('[data-path="amount"]', '387');
  await page6.click('[data-who]');
  await page6.click('[data-stage="paid"]');
  await page6.click('[data-dates]');
  await page6.fill('[data-path="paidDate"]', iso(-3));
  await page6.screenshot({ path: path.join(OUT, '25-記賣單-留20.png'), fullPage: true });
  await page6.click('button.btn[data-save]');
  let s6 = await sell6(); let c6 = await calc6();
  check('存起來：金額 387、留 20、收款日是自己改的那天', s6.amount === 387 && s6.codAmount === 20 && s6.paidDate === iso(-3));
  check('還沒取貨：帳戶只進 367，待收 20', c6.flow === 367 && c6.income === 367 && c6.due.total === 20 && c6.due.pickup === 20);
  await page6.click('[data-tab="home"]');
  await page6.locator('.item[data-act="sell"]').first().click();
  check('賣單詳細頁標題是賣了什麼', (await page6.textContent('.sheet-top h2')).includes('人形吊飾'));
  await page6.click('[data-quick="shipped"]');
  await page6.evaluate((d) => { const s = window.__sl.state.data.sells[0]; window.__sl.put('sells', Object.assign({}, s, { shippedDate: d })); window.__sl.render(); }, iso(-3));
  const group6 = (name) => page6.evaluate((n) => { const h = document.querySelector(`#view [data-todo-fold="${n}"]`); return h ? h.parentElement.innerText.replace(/\s+/g, ' ') : ''; }, name);
  check('按已寄出後，從「還沒寄」移到「還沒取貨」，寫已 3 天、取貨時收 $20', !(await group6('還沒寄')) && /人形吊飾.*已 3 天.*\$20/.test(await group6('還沒取貨')));
  await page6.screenshot({ path: path.join(OUT, '30-首頁-還沒取貨.png') });
  await page6.click('[data-quick="picked"]');
  s6 = await sell6(); c6 = await calc6();
  check('按已取貨後，離開「還沒取貨」', !(await group6('還沒取貨')));
  check('標示寄出、取貨會自動記寄件日、取件日，20 進同一個帳戶、待收歸零', !!s6.shippedDate && !!s6.pickedDate && s6.paidDate === iso(-3) && c6.flow === 387 && c6.due.total === 0);
  await page6.click('[data-quick="edit"]');
  await page6.click('.sheet [data-stage="open"]');
  await page6.click('.sheet [data-who]');
  await page6.selectOption('.sheet [data-paycombo="sell"]', '取貨付款:');
  check('取貨付款沒有「已收款」這一步，也沒有留在賣貨便收', await page6.evaluate(() => [...document.querySelectorAll('.sheet [data-stage]')].map((b) => b.textContent).join(',') === '還沒寄,已寄出,已取貨' && !document.querySelector('.sheet [data-cod]')));
  await page6.click('.sheet [data-stage="picked"]');
  await page6.click('.sheet button.btn[data-save]');
  s6 = await sell6(); c6 = await calc6();
  check('改成取貨付款：留的金額清掉，整筆在取件日收到', s6.codAmount === '' && s6.paidDate === s6.pickedDate && c6.income === 387);
  await page6.screenshot({ path: path.join(OUT, '26-明細後.png') });
  // 截圖用：買單填到一半、成員打開；賣單和買單的詳細頁
  await page6.click('[data-tab="add"]');
  await page6.click('[data-addkind="buy"]');
  await page6.fill('[data-path="items.0.name"]', '一卡一專');
  await page6.fill('[data-path="items.0.price"]', '330');
  await page6.fill('[data-path="items.0.extra"]', '30');
  await page6.click('[data-members="0"]');
  await page6.click('[data-member="0:m1"]');
  await page6.click('[data-shipfee="quick"]');
  await page6.setViewportSize({ width: 390, height: 1000 });
  await page6.screenshot({ path: path.join(OUT, '27-記買單-新版.png') });
  await page6.click('button.btn[data-save]');
  await page6.click('[data-tab="home"]');
  await page6.locator('.item[data-act="buy"]', { hasText: '一卡一專' }).first().click();
  check('買單詳細頁標題是品項＋成員，品項在最上面、賣家在下面', await page6.evaluate(() => { const x = document.querySelector('.sheet').innerText; return document.querySelector('.sheet-top h2').textContent === '一卡一專 · 成員甲' && x.indexOf('品項') < x.indexOf('賣家'); }));
  await page6.screenshot({ path: path.join(OUT, '28-買單詳細-新版.png') });
  await page6.click('.sheet [data-close]');
  await page6.locator('.item[data-act="sell"]').first().click();
  await page6.screenshot({ path: path.join(OUT, '29-賣單詳細-新版.png') });
  await ctx6.close();

  console.log('\nconsole 錯誤：', errors.length ? '\n' + errors.join('\n') : '無');
  const failed = checks.filter((c) => !c[1]);
  console.log(`${checks.length - failed.length}/${checks.length} 項通過`);
  fs.rmSync(path.join(OUT, '_bright.png'), { force: true });
  await browser.close();
  process.exit(failed.length || errors.length ? 1 : 0);
})();
