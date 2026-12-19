(() => {
  if (window.__sbExcelPasteOn) return;
  window.__sbExcelPasteOn = true;

  const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  let running = false, stopFlag = false;
  let enabled = true, delayMs = 150;

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ enabled: true, delayMs: 150 }, res => {
      enabled = res.enabled !== false;
      delayMs = Number(res.delayMs) || 150;
      if (enabled && window === window.top) {
        toast('พร้อมวางคะแนนจาก Excel — คลิกช่องแรกแล้วกด Ctrl+V / Cmd+V', '#15803D');
      }
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.enabled) {
        enabled = changes.enabled.newValue !== false;
        if (!enabled && running) stopFlag = true;
        if (window === window.top) {
          toast(enabled ? 'เปิดใช้งานวางคะแนนจาก Excel แล้ว' : 'หยุดใช้งานวางคะแนนชั่วคราว', enabled ? '#15803D' : '#64748B');
        }
      }
      if (changes.delayMs) delayMs = Number(changes.delayMs.newValue) || 150;
    });
  } else if (window === window.top) {
    toast('พร้อมวางคะแนนจาก Excel — คลิกช่องแรกแล้วกด Ctrl+V / Cmd+V', '#15803D');
  }

  function showQrCard() {
    let card = document.getElementById('sbQrCard');
    if (card) { card.remove(); return; }
    const qrUrl = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
      ? chrome.runtime.getURL('promptpay-qr.jpg') : '';
    if (!qrUrl) return;
    card = document.createElement('div');
    card.id = 'sbQrCard';
    card.style.cssText = 'position:fixed;bottom:70px;right:20px;z-index:2147483647;width:252px;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:14px 16px 16px;box-shadow:0 16px 40px rgba(15,23,42,.22);font:500 13px/1.45 -apple-system,BlinkMacSystemFont,Sarabun,sans-serif;color:#1E293B;text-align:center';
    card.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
        '<b style="font-size:13.5px;color:#EA580C">เลี้ยงขนมผู้พัฒนา</b>' +
        '<button type="button" id="sbQrClose" aria-label="ปิด" style="border:0;background:transparent;color:#64748B;font:700 18px/1 inherit;cursor:pointer;padding:0 4px">&times;</button>' +
      '</div>' +
      '<p style="margin:0 0 10px;font-size:12px;color:#475569">ใช้ฟรีครับ ถ้าช่วยประหยัดเวลาได้ อยากเลี้ยงขนมเป็นกำลังใจสแกน QR ได้เลยครับ</p>' +
      '<img src="' + qrUrl + '" alt="PromptPay QR" style="width:196px;height:auto;border-radius:10px;border:1px solid #E2E8F0;display:block;margin:0 auto">';
    document.body.appendChild(card);
    card.querySelector('#sbQrClose').onclick = () => card.remove();
  }

  function toast(msg, bg, canStop, showDonate) {
    let el = document.getElementById('sbPasteToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sbPasteToast';
      el.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483647;display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:10px;color:#fff;font:600 14px/1.4 -apple-system,BlinkMacSystemFont,Sarabun,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.22);transition:opacity .25s';
      document.body.appendChild(el);
    }
    el.style.background = bg || '#EA580C';
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
    let btnHtml = '';
    if (canStop) btnHtml = '<button type="button" id="sbStopBtn" style="border:0;background:#DC2626;color:#fff;font:700 13px/1 inherit;padding:6px 12px;border-radius:7px;cursor:pointer">หยุด (Esc)</button>';
    else if (showDonate) btnHtml = '<button type="button" id="sbDonateBtn" style="border:0;background:#fff;color:#15803D;font:700 12.5px/1 inherit;padding:6px 11px;border-radius:7px;cursor:pointer">เลี้ยงขนมผู้พัฒนา</button>';
    el.innerHTML = '<span></span>' + btnHtml;
    el.firstChild.textContent = msg;
    const sb = el.querySelector('#sbStopBtn');
    if (sb) sb.onclick = () => { stopFlag = true; };
    const db = el.querySelector('#sbDonateBtn');
    if (db) db.onclick = () => { clearTimeout(el._t); showQrCard(); };
    clearTimeout(el._t);
    if (!canStop) el._t = setTimeout(() => { el.style.opacity = '0'; el.style.pointerEvents = 'none'; }, showDonate ? 6500 : 3500);
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (running) stopFlag = true;
      const card = document.getElementById('sbQrCard');
      if (card) card.remove();
    }
  }, true);

  function rowInputs(tr) {
    return [...tr.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]):not([readonly])')]
      .filter(el => el.offsetParent !== null);
  }
  function rowSid(tr) {
    const cells = [...tr.querySelectorAll('td, [role="cell"]')];
    for (const c of cells.slice(0, 4)) {
      const m = (c.textContent || '').trim().match(/^\d{4,10}$/);
      if (m) return m[0];
    }
    const m = (tr.textContent || '').match(/\b(\d{5,10})\b/);
    return m ? m[1] : '';
  }
  function setVal(el, val) {
    el.focus();
    nativeSet.call(el, String(val));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    el.blur();
    const prev = el.style.backgroundColor;
    el.style.transition = 'background-color .25s';
    el.style.backgroundColor = '#DCFCE7';
    setTimeout(() => { el.style.backgroundColor = prev; }, 900);
  }

  document.addEventListener('paste', async e => {
    if (!enabled) return;
    const target = e.target;
    if (!target || target.tagName !== 'INPUT') return;
    const raw = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    if (!raw.includes('\n') && !raw.includes('\t')) return;

    const tr0 = target.closest('tr, [role="row"]');
    const tbl = target.closest('table, tbody, [role="table"], [role="rowgroup"]');
    if (!tr0 || !tbl) return;

    const ins0 = rowInputs(tr0);
    const startCol = ins0.indexOf(target);
    if (startCol < 0) return;

    e.preventDefault();
    const rawLines = raw.replace(/\r/g, '').split('\n');
    while (rawLines.length && rawLines[rawLines.length - 1] === '') rawLines.pop();
    const grid = rawLines.map(l => l.split('\t').map(s => s.trim()));

    const allTrs = [...tbl.querySelectorAll('tr, [role="row"]')].filter(tr => tr.querySelector('td, [role="cell"]'));
    const startRowIdx = allTrs.indexOf(tr0);
    if (startRowIdx < 0) return;

    const hasSid = grid.some(c => (c.length >= 2 && /^\d{4,10}$/.test(c[0])) || (c.length >= 3 && /^\d{1,2}$/.test(c[0]) && /^\d{4,10}$/.test(c[1])));
    const plan = [];

    if (hasSid) {
      const bySid = new Map();
      allTrs.forEach(tr => { const s = rowSid(tr); if (s) bySid.set(s, tr); });
      for (const cols of grid) {
        let sid = '', vals = [];
        if (cols.length >= 2 && /^\d{4,10}$/.test(cols[0])) { sid = cols[0]; vals = cols.slice(1); }
        else if (cols.length >= 3 && /^\d{1,2}$/.test(cols[0]) && /^\d{4,10}$/.test(cols[1])) { sid = cols[1]; vals = cols.slice(2); }
        const tr = bySid.get(sid);
        if (!tr) continue;
        const ins = rowInputs(tr);
        vals.forEach((v, i) => { if (ins[startCol + i] && v !== '' && v !== '-') plan.push({ el: ins[startCol + i], val: v }); });
      }
    } else {
      let rIdx = startRowIdx;
      for (const cols of grid) {
        const isBlank = cols.every(v => v === '' || v === '-');
        while (rIdx < allTrs.length) {
          const ins = rowInputs(allTrs[rIdx]);
          if (ins.length > startCol) {
            if (!isBlank) cols.forEach((v, i) => { if (ins[startCol + i] && v !== '' && v !== '-') plan.push({ el: ins[startCol + i], val: v }); });
            rIdx++;
            break;
          }
          rIdx++;
          if (isBlank) break;
        }
      }
    }

    if (!plan.length) { toast('ไม่พบช่องที่จะกรอก', '#B45309'); return; }
    if (running) return;
    running = true; stopFlag = false;
    let done = 0;
    for (let i = 0; i < plan.length; i++) {
      if (stopFlag) break;
      plan[i].el.scrollIntoView({ block: 'nearest' });
      setVal(plan[i].el, plan[i].val);
      done++;
      toast('กำลังวางคะแนน ' + done + ' / ' + plan.length + ' ช่อง…', '#EA580C', true);
      if (i < plan.length - 1) await new Promise(r => setTimeout(r, delayMs));
    }
    running = false;
    toast(
      stopFlag ? ('หยุดแล้ว (วางไปแล้ว ' + done + ' / ' + plan.length + ' ช่อง)') : ('วางคะแนนครบ ' + done + ' ช่องแล้ว!'),
      stopFlag ? '#B45309' : '#15803D',
      false,
      !stopFlag && done >= 10
    );
  }, true);
})();
