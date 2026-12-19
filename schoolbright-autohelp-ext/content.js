(() => {
  if (window.__sbExcelPasteOn) return;
  window.__sbExcelPasteOn = true;

  const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  let running = false, stopFlag = false;
  let enabled = true, delayMs = 150;
  let barDismissed = false, qrDismissed = false;
  let onGradebook = false;

  const isTop = window === window.top;

  function hasGradebookTable() {
    return !!document.querySelector('tbody input[data-nav-row][data-nav-col], input[data-testid^="cell-"]');
  }

  function removeQrCard(markDismissed) {
    const card = document.getElementById('sbQrCard');
    if (card) card.remove();
    if (markDismissed) qrDismissed = true;
  }

  function showQrCard(countMsg) {
    removeQrCard(false);
    const qrUrl = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
      ? chrome.runtime.getURL('promptpay-qr.jpg') : '';
    if (!qrUrl) return;
    const card = document.createElement('div');
    card.id = 'sbQrCard';
    card.style.cssText = 'position:fixed;bottom:68px;right:20px;z-index:2147483647;width:248px;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:14px 16px 15px;box-shadow:0 16px 40px rgba(15,23,42,.22);font:500 13px/1.45 -apple-system,BlinkMacSystemFont,Sarabun,sans-serif;color:#1E293B;text-align:center';
    card.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
        '<b style="font-size:13.5px;color:#EA580C">' + (countMsg || 'เลี้ยงขนมผู้พัฒนา') + '</b>' +
        '<button type="button" id="sbQrClose" aria-label="ปิด" style="border:0;background:transparent;color:#64748B;font:700 18px/1 inherit;cursor:pointer;padding:0 4px">&times;</button>' +
      '</div>' +
      '<p style="margin:0 0 10px;font-size:12px;color:#475569">ใช้ฟรีครับ ถ้าช่วยประหยัดเวลาได้ อยากเลี้ยงขนมเป็นกำลังใจสแกน QR ได้เลยครับ</p>' +
      '<img src="' + qrUrl + '" alt="PromptPay QR" style="width:186px;height:auto;border-radius:10px;border:1px solid #E2E8F0;display:block;margin:0 auto">';
    document.body.appendChild(card);
    card.querySelector('#sbQrClose').onclick = () => removeQrCard(true);
  }

  function ensureBar() {
    let el = document.getElementById('sbPasteToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sbPasteToast';
      el.style.cssText = 'position:fixed;bottom:18px;right:20px;z-index:2147483647;display:flex;align-items:center;gap:9px;padding:9px 14px;border-radius:10px;color:#fff;font:600 13.5px/1.35 -apple-system,BlinkMacSystemFont,Sarabun,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.22);transition:opacity .2s,background-color .2s';
      document.body.appendChild(el);
    }
    return el;
  }

  function hideBar() {
    const el = document.getElementById('sbPasteToast');
    if (el) el.style.display = 'none';
    removeQrCard(false);
  }

  function renderBar({ msg, bg, dot, canStop, showDonate, closable }) {
    const el = ensureBar();
    el.style.display = 'flex';
    el.style.opacity = '1';
    el.style.background = bg || '#15803D';

    let html = '';
    if (dot) html += '<span style="width:8px;height:8px;border-radius:50%;background:' + dot + ';flex-shrink:0;box-shadow:0 0 0 3px rgba(255,255,255,.22)"></span>';
    html += '<span id="sbBarMsg"></span>';
    if (canStop) {
      html += '<button type="button" id="sbStopBtn" style="border:0;background:#DC2626;color:#fff;font:700 12.5px/1 inherit;padding:6px 11px;border-radius:7px;cursor:pointer">หยุด (Esc)</button>';
    } else if (showDonate) {
      html += '<button type="button" id="sbDonateBtn" style="border:0;background:#fff;color:#15803D;font:700 12.5px/1 inherit;padding:5px 10px;border-radius:7px;cursor:pointer">เลี้ยงขนมผู้พัฒนา</button>';
    }
    if (closable) {
      html += '<button type="button" id="sbBarClose" aria-label="ปิด" style="border:0;background:transparent;color:rgba(255,255,255,.85);font:700 17px/1 inherit;cursor:pointer;padding:0 2px;margin-left:2px">&times;</button>';
    }
    el.innerHTML = html;
    el.querySelector('#sbBarMsg').textContent = msg;

    const sb = el.querySelector('#sbStopBtn');
    if (sb) sb.onclick = () => { stopFlag = true; };
    const db = el.querySelector('#sbDonateBtn');
    if (db) db.onclick = () => {
      if (document.getElementById('sbQrCard')) removeQrCard(true);
      else showQrCard('เลี้ยงขนมผู้พัฒนา');
    };
    const cb = el.querySelector('#sbBarClose');
    if (cb) cb.onclick = () => {
      barDismissed = true;
      el.style.display = 'none';
      removeQrCard(true);
    };
  }

  function showReadyBar() {
    if (!isTop || barDismissed || running) return;
    if (!onGradebook) { hideBar(); return; }
    if (!enabled) {
      renderBar({ msg: 'หยุดใช้งานวางคะแนนชั่วคราว', bg: '#475569', dot: '#FBBF24', closable: true });
      return;
    }
    renderBar({ msg: 'พร้อมวางคะแนนจาก Excel (Ctrl+V)', bg: '#15803D', dot: '#86EFAC', closable: true });
  }

  // Watch Next.js SPA navigation so the green bar appears automatically on gradebook pages only
  function syncGradebookState() {
    const found = hasGradebookTable();
    if (found !== onGradebook) {
      onGradebook = found;
      if (onGradebook) barDismissed = false;
      showReadyBar();
    }
  }
  if (isTop) {
    let checkTimer = null;
    const obs = new MutationObserver(() => {
      if (checkTimer) return;
      checkTimer = setTimeout(() => { checkTimer = null; syncGradebookState(); }, 250);
    });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ enabled: true, delayMs: 150 }, res => {
      enabled = res.enabled !== false;
      delayMs = Number(res.delayMs) || 150;
      onGradebook = hasGradebookTable();
      showReadyBar();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.enabled) {
        enabled = changes.enabled.newValue !== false;
        if (!enabled && running) stopFlag = true;
        barDismissed = false;
        onGradebook = hasGradebookTable();
        showReadyBar();
      }
      if (changes.delayMs) delayMs = Number(changes.delayMs) || 150;
    });
  } else {
    onGradebook = hasGradebookTable();
    showReadyBar();
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (running) stopFlag = true;
      removeQrCard(true);
    }
  }, true);

  function rowInputs(tr) {
    return [...tr.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]):not([readonly]):not([role="combobox"])')]
      .filter(el => el.offsetParent !== null);
  }
  function cellAtCol(tr, colIdx, useNavCol) {
    if (useNavCol) {
      const el = tr.querySelector('input[data-nav-col="' + colIdx + '"]:not([disabled]):not([readonly])');
      return (el && el.offsetParent !== null) ? el : null;
    }
    const ins = rowInputs(tr);
    return ins[colIdx] || null;
  }
  function rowHasActiveCell(tr, startCol, useNavCol) {
    if (useNavCol) {
      return !!tr.querySelector('input[data-nav-col="' + startCol + '"]:not([disabled]):not([readonly])');
    }
    return rowInputs(tr).length > startCol;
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
    // Do not intercept paste in max-score header row (data-nav-row="-1") or search/combobox inputs
    if (target.dataset.navRow === '-1' || target.getAttribute('role') === 'combobox') return;

    const raw = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    if (!raw.includes('\n') && !raw.includes('\t')) return;

    const tr0 = target.closest('tr, [role="row"]');
    const tbl = target.closest('tbody, [role="rowgroup"]') || target.closest('table, [role="table"]');
    if (!tr0 || !tbl) return;

    const useNavCol = target.hasAttribute('data-nav-col') && target.dataset.navCol !== '';
    const startCol = useNavCol ? Number(target.dataset.navCol) : rowInputs(tr0).indexOf(target);
    if (Number.isNaN(startCol) || startCol < 0) return;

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
        vals.forEach((v, i) => {
          if (v === '' || v === '-') return;
          const el = cellAtCol(tr, startCol + i, useNavCol);
          if (el) plan.push({ el, val: v });
        });
      }
    } else {
      let rIdx = startRowIdx;
      for (const cols of grid) {
        const isBlank = cols.every(v => v === '' || v === '-');
        while (rIdx < allTrs.length) {
          const tr = allTrs[rIdx];
          if (rowHasActiveCell(tr, startCol, useNavCol)) {
            if (!isBlank) {
              cols.forEach((v, i) => {
                if (v === '' || v === '-') return;
                const el = cellAtCol(tr, startCol + i, useNavCol);
                if (el) plan.push({ el, val: v });
              });
            }
            rIdx++;
            break;
          }
          rIdx++;
          if (isBlank) break;
        }
      }
    }

    if (!plan.length) {
      renderBar({ msg: 'ไม่พบช่องที่จะกรอก', bg: '#B45309', closable: true });
      return;
    }
    if (running) return;
    running = true; stopFlag = false;
    removeQrCard(false);

    let done = 0;
    for (let i = 0; i < plan.length; i++) {
      if (stopFlag) break;
      plan[i].el.scrollIntoView({ block: 'nearest' });
      setVal(plan[i].el, plan[i].val);
      done++;
      renderBar({
        msg: 'กำลังวางคะแนน ' + done + ' / ' + plan.length + ' ช่อง…',
        bg: '#EA580C',
        canStop: true,
        closable: false
      });
      if (i < plan.length - 1) await new Promise(r => setTimeout(r, delayMs));
    }

    running = false;
    if (stopFlag) {
      renderBar({
        msg: 'หยุดแล้ว (วางไปแล้ว ' + done + ' / ' + plan.length + ' ช่อง)',
        bg: '#B45309',
        closable: true
      });
    } else {
      renderBar({
        msg: 'วางคะแนนครบ ' + done + ' ช่องแล้ว!',
        bg: '#15803D',
        dot: '#86EFAC',
        showDonate: true,
        closable: true
      });
      if (done >= 5 && !qrDismissed) {
        showQrCard('วางครบ ' + done + ' ช่องแล้ว! เลี้ยงขนมได้นะ');
      }
    }
  }, true);
})();
