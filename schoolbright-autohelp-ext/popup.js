(() => {
  const dot = document.getElementById('statusDot');
  const txt = document.getElementById('statusText');
  const toggle = document.getElementById('toggleEnabled');
  const spdBtns = [...document.querySelectorAll('.spd-btn')];

  let onSchoolBright = false;
  let enabled = true;

  function renderStatus() {
    dot.className = 'dot';
    if (!enabled) {
      dot.classList.add('paused');
      txt.textContent = 'หยุดทำงานชั่วคราว';
    } else if (onSchoolBright) {
      dot.classList.add('on');
      txt.textContent = 'พร้อมใช้งานบนหน้านี้';
    } else {
      txt.textContent = 'เปิดหน้า School Bright เพื่อใช้งาน';
    }
  }

  function renderSpeed(ms) {
    spdBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.ms) === ms));
  }

  chrome.storage.local.get({ enabled: true, delayMs: 150 }, res => {
    enabled = res.enabled !== false;
    toggle.checked = enabled;
    renderSpeed(Number(res.delayMs) || 150);
    renderStatus();
  });

  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs && tabs[0];
    const url = (tab && tab.url) || '';
    onSchoolBright = /^https?:\/\/[^/]*schoolbright\.co(\/|$)/i.test(url);
    if (onSchoolBright && tab && tab.id && chrome.scripting) {
      chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ['content.js']
      }).catch(() => {});
    }
    renderStatus();
  });

  toggle.addEventListener('change', () => {
    enabled = toggle.checked;
    chrome.storage.local.set({ enabled });
    renderStatus();
  });

  spdBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const ms = Number(btn.dataset.ms) || 150;
      chrome.storage.local.set({ delayMs: ms });
      renderSpeed(ms);
    });
  });

  const qrBtn = document.getElementById('toggleQrBtn');
  const qrPanel = document.getElementById('qrPanel');
  if (qrBtn && qrPanel) {
    qrBtn.addEventListener('click', () => {
      const open = qrPanel.classList.toggle('open');
      qrBtn.textContent = open ? 'ซ่อน QR เลี้ยงขนม ▴' : 'เลี้ยงขนมผู้พัฒนา ▾';
    });
  }
})();
