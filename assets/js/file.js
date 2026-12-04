/* WUKONG303 - Interaksi dan validasi frontend
 * Catatan: file ini hanya mengatur antarmuka. Login, registrasi, QRIS,
 * deposit, withdraw, dan riwayat nyata tetap harus diproses oleh backend PHP.
 */
(() => {
  'use strict';
  if (window.__WUKONG303_UI_READY__) return;
  window.__WUKONG303_UI_READY__ = true;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const byId = id => document.getElementById(id);

  function showMessage(container, message, type = 'info') {
    if (!container) return;
    let node = $('.wukong-js-message', container);
    if (!node) {
      node = document.createElement('div');
      node.className = 'wukong-js-message';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      node.style.cssText = 'margin-top:12px;padding:10px 12px;border-radius:8px;font-size:13px;line-height:1.5;';
      container.appendChild(node);
    }
    node.textContent = message;
    node.style.background = type === 'error' ? '#642b2b' : type === 'success' ? '#145b35' : '#263c2e';
    node.style.color = '#fff';
    node.style.border = '1px solid ' + (type === 'error' ? '#d87575' : type === 'success' ? '#5cb982' : '#66836f');
  }

  function setError(id, message) {
    const node = byId(id);
    if (node) node.textContent = message || '';
  }

  function clearErrors(form) {
    $$('[id$="Error"], .field-error, .error', form).forEach(node => {
      node.textContent = '';
    });
  }

  function setFieldError(form, fieldId, message) {
    const field = byId(fieldId);
    const error = byId(fieldId + 'Error') ||
      (field && field.closest('.form-group, .field, label')?.querySelector('.error, .field-error'));
    if (error) error.textContent = message;
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.addEventListener('input', () => {
        field.removeAttribute('aria-invalid');
        if (error) error.textContent = '';
      }, { once: true });
    }
  }

  // Drawer/hamburger dipakai oleh index, login, daftar, dan halaman member.
  function initMenus() {
    const toggle = byId('hamburgerBtn') || byId('menuToggle');
    const sidebar = byId('sidebar') || byId('sideDrawer');
    const overlay = byId('overlay') || byId('drawerBackdrop');
    const close = byId('closeMenu');
    if (!toggle || !sidebar || toggle.dataset.wukongBound) return;
    toggle.dataset.wukongBound = '1';

    const openClass = sidebar.id === 'sideDrawer' ? 'open' : 'active';
    const setOpen = open => {
      sidebar.classList.toggle(openClass, open);
      if (overlay) {
        const overlayClass = overlay.id === 'drawerBackdrop' ? 'open' : 'active';
        overlay.classList.toggle(overlayClass, open);
      }
      sidebar.setAttribute('aria-hidden', String(!open));
      toggle.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains(openClass)));
    close?.addEventListener('click', () => setOpen(false));
    overlay?.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') setOpen(false);
    });
    // Klik tautan di drawer menutup menu, kecuali tautan biasa yang menuju halaman.
    sidebar.addEventListener('click', event => {
      if (event.target.closest('a')) setOpen(false);
    });
  }

  // Carousel banner untuk halaman index dan halaman member.
  function initCarousels() {
    const configs = [
      { root: byId('promoBanner'), slide: '.banner-image', dot: '.banner-dot', prev: '.prev', next: '.next', active: 'is-active' },
      { root: byId('heroBanner'), slide: '.banner-slide', dot: '.banner-indicators button', active: 'active' }
    ];
    configs.forEach(config => {
      const root = config.root;
      if (!root || root.dataset.wukongCarousel) return;
      const slides = $$(config.slide, root);
      const dots = $$(config.dot, root);
      if (slides.length < 2) return;
      root.dataset.wukongCarousel = '1';
      let index = Math.max(0, slides.findIndex(item => item.classList.contains(config.active)));
      let timer;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const render = next => {
        index = (next + slides.length) % slides.length;
        slides.forEach((item, i) => item.classList.toggle(config.active, i === index));
        dots.forEach((item, i) => item.classList.toggle('active', i === index));
      };
      const restart = () => {
        clearInterval(timer);
        if (!reduced) timer = setInterval(() => render(index + 1), 5000);
      };
      dots.forEach((dot, i) => dot.addEventListener('click', () => { render(i); restart(); }));
      $(config.prev, root)?.addEventListener('click', () => { render(index - 1); restart(); });
      $(config.next, root)?.addEventListener('click', () => { render(index + 1); restart(); });
      let startX = 0, startY = 0;
      root.addEventListener('touchstart', event => {
        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;
      }, { passive: true });
      root.addEventListener('touchend', event => {
        const dx = event.changedTouches[0].clientX - startX;
        const dy = event.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) render(index + (dx < 0 ? 1 : -1));
        restart();
      }, { passive: true });
      render(index);
      restart();
    });
  }

  // Validasi login. Form tidak dianggap berhasil login tanpa respons backend.
  function initLogin() {
    const form = byId('loginForm');
    if (!form || form.dataset.wukongBound) return;
    form.dataset.wukongBound = '1';
    form.addEventListener('submit', async event => {
      event.preventDefault();
      clearErrors(form);
      const username = $('#username', form)?.value.trim() || '';
      const password = $('#password', form)?.value || '';
      let valid = true;
      if (!username) { setFieldError(form, 'username', 'Username atau email wajib diisi.'); valid = false; }
      if (!password) { setFieldError(form, 'password', 'Password wajib diisi.'); valid = false; }
      if (!valid) return;

      const endpoint = form.dataset.endpoint || form.getAttribute('action');
      if (!endpoint || endpoint === '#') {
        showMessage(form, 'Input valid. Login belum dijalankan karena endpoint autentikasi PHP belum dipasang.', 'info');
        return;
      }
      await submitToBackend(form, endpoint);
    });
  }

  // Validasi pendaftaran sesuai field yang ada di Daftar.html.
  function initRegister() {
    const form = byId('registerForm');
    if (!form || form.dataset.wukongBound) return;
    form.dataset.wukongBound = '1';
    form.addEventListener('submit', async event => {
      event.preventDefault();
      clearErrors(form);
      const value = id => byId(id)?.value.trim() || '';
      const username = value('username');
      const password = byId('password')?.value || '';
      const confirm = byId('confirmPassword')?.value || '';
      const email = value('email');
      const phone = value('phone');
      const fullname = value('fullname');
      const bank = value('bank');
      const accountNumber = value('accountNumber');
      const ewalletId = value('ewalletId');
      const accountName = value('accountName');
      const validationCode = value('validationCode');
      const agree = !!byId('agree')?.checked;
      let valid = true;
      const fail = (id, msg) => { setFieldError(form, id, msg); valid = false; };

      if (!/^[A-Za-z0-9_]{4,12}$/.test(username)) fail('username', 'Username harus 4–12 karakter tanpa spasi (huruf, angka, atau _).');
      if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/.test(password)) fail('password', 'Password minimal 8 karakter dan mengandung huruf serta angka.');
      if (password !== confirm) fail('confirmPassword', 'Konfirmasi password tidak cocok.');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('email', 'Format email tidak valid.');
      if (!/^(?:\+62|0)[0-9]{8,13}$/.test(phone.replace(/[\s-]/g, ''))) fail('phone', 'Nomor HP harus diawali +62 atau 0 dan berisi angka yang valid.');
      if (!fullname) fail('fullname', 'Nama lengkap wajib diisi.');
      if (!bank) fail('bank', 'Pilih bank atau metode pembayaran.');
      if (!accountNumber && !ewalletId) {
        setFieldError(form, 'accountNumber', 'Isi nomor rekening atau ID E-Wallet.');
        setFieldError(form, 'ewalletId', 'Isi salah satu identitas pembayaran.');
        valid = false;
      }
      if (accountName.length < 2) fail('accountName', 'Nama pemilik rekening wajib diisi.');
      if (!validationCode) fail('validationCode', 'Kode validasi wajib diisi.');
      if (!agree) {
        setError('agreeError', 'Anda harus menyetujui syarat dan ketentuan.');
        valid = false;
      }
      if (!valid) return;

      const endpoint = form.dataset.endpoint || form.getAttribute('action');
      if (!endpoint || endpoint === '#') {
        showMessage(form, 'Semua kolom lolos validasi. Data belum disimpan karena endpoint registrasi PHP belum dipasang.', 'info');
        return;
      }
      await submitToBackend(form, endpoint);
    });
  }

  async function submitToBackend(form, endpoint) {
    const submit = $('button[type="submit"], input[type="submit"]', form);
    if (submit) { submit.disabled = true; submit.dataset.oldText = submit.textContent; submit.textContent = 'Memproses...'; }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' },
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        showMessage(form, data.message || 'Permintaan belum berhasil diproses oleh server.', 'error');
        return;
      }
      showMessage(form, data.message || 'Permintaan berhasil diproses server.', 'success');
      if (data.redirect) window.location.assign(data.redirect);
      else if (form.id === 'registerForm') form.reset();
    } catch (error) {
      showMessage(form, 'Tidak dapat menghubungi server. Periksa endpoint PHP dan koneksi internet.', 'error');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = submit.dataset.oldText || 'Kirim'; }
    }
  }

  // Halaman transaksi member: navigasi halaman dan tab transaksi.
  const pageIds = ['page-home', 'page-game', 'page-bonus', 'page-promosi', 'page-transaksi'];
  function activatePage(pageId, updateHistory = false) {
    const target = pageIds.includes(pageId) ? pageId : 'page-home';
    $$('.page-view').forEach(page => page.classList.toggle('is-active', page.id === target));
    $$('.bottom-nav a[href^="#page-"]').forEach(link => {
      const active = link.getAttribute('href') === '#' + target;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (updateHistory && location.hash !== '#' + target) history.pushState({ page: target }, '', '#' + target);
    return target;
  }

  function switchTransaction(name) {
    const ids = { deposit: 'sectionDeposit', withdraw: 'sectionWithdraw', status: 'sectionStatus' };
    const selected = ids[name] ? name : 'deposit';
    const page = byId('page-transaksi');
    if (page) page.classList.toggle('withdraw-mode', selected === 'withdraw');
    Object.entries(ids).forEach(([key, id]) => {
      byId(id)?.classList.toggle('active', key === selected);
      const tab = byId('tab' + key[0].toUpperCase() + key.slice(1));
      if (tab) {
        tab.classList.toggle('active', key === selected);
        tab.setAttribute('aria-selected', String(key === selected));
      }
    });
    if (selected === 'status') renderTransactions();
  }
  window.wukongSwitchTransaction = switchTransaction;

  function initPageNavigation() {
    if (!byId('page-home')) return;
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#page-"]');
      if (!link) return;
      const id = link.getAttribute('href').slice(1);
      if (!pageIds.includes(id)) return;
      event.preventDefault();
      activatePage(id, true);
      if (id === 'page-transaksi') switchTransaction(link.dataset.transactionTab || 'deposit');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener('popstate', () => {
      const id = activatePage(location.hash.slice(1));
      if (id === 'page-transaksi') switchTransaction('deposit');
    });
    const initial = activatePage(location.hash.slice(1));
    if (initial === 'page-transaksi') switchTransaction('deposit');
  }

  function renderTransactions() {
    const list = byId('transactionList');
    const filter = byId('transactionFilter');
    if (!list || !filter) return;
    // Tidak membuat transaksi contoh/palsu. Data harus diisi dari backend.
    list.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 4;
    cell.className = 'empty-row';
    cell.textContent = 'Riwayat transaksi akan tampil setelah data dimuat dari server.';
    row.appendChild(cell);
    list.appendChild(row);
  }
  window.wukongFilterTransactions = renderTransactions;

  function initTransactionForms() {
    const root = byId('page-transaksi');
    if (!root) return;
    const depositForm = byId('depositForm');
    const withdrawForm = byId('withdrawForm');
    const amount = byId('depositAmount');
    const qris = byId('qrisContainer');

    // QRIS selalu disembunyikan saat halaman pertama kali dibuka.
    if (qris) qris.hidden = true;
    const bankSection = byId('depositBankSection');
    if (bankSection) bankSection.hidden = false;

    // Tombol nominal hanya mengisi input; QRIS tidak muncul sebelum submit.
    $$('.preset-amount', root).forEach(button => {
      button.addEventListener('click', () => {
        if (!amount) return;
        amount.value = (button.textContent || '').replace(/[^\d]/g, '');
        amount.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });

    const password = byId('withdrawPassword');
    const passwordToggle = byId('toggleWithdrawPassword');
    passwordToggle?.addEventListener('click', () => {
      if (!password) return;
      const show = password.type === 'password';
      password.type = show ? 'text' : 'password';
      passwordToggle.setAttribute('aria-pressed', String(show));
      passwordToggle.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
      passwordToggle.textContent = show ? '◎' : '◉';
    });
    byId('withdrawStatusLink')?.addEventListener('click', () => {
      activatePage('page-transaksi', true);
      switchTransaction('status');
    });

    depositForm?.addEventListener('submit', async event => {
      event.preventDefault();
      if (qris) qris.hidden = true;
      const amountValue = Number(amount?.value);
      if (!Number.isFinite(amountValue) || amountValue < 25000 || amountValue > 50000000) {
        showMessage(depositForm, 'Nominal deposit harus antara Rp25.000 dan Rp50.000.000.', 'error');
        amount?.focus();
        return;
      }
      const endpoint = depositForm.dataset.endpoint || depositForm.getAttribute('action');
      if (!endpoint || endpoint === '#') {
        showMessage(depositForm, 'Nominal valid. QRIS belum ditampilkan karena API/backend pembayaran belum dihubungkan. QRIS harus berasal dari server pembayaran, bukan gambar statis.', 'info');
        return;
      }
      await requestPayment(depositForm, endpoint, qris);
    });

    withdrawForm?.addEventListener('submit', async event => {
      event.preventDefault();
      const amountValue = Number(byId('withdrawAmount')?.value);
      const pass = password?.value || '';
      if (!Number.isFinite(amountValue) || amountValue < 25000 || amountValue > 50000000) {
        showMessage(withdrawForm, 'Jumlah penarikan harus antara Rp25.000 dan Rp50.000.000.', 'error');
        byId('withdrawAmount')?.focus();
        return;
      }
      if (!pass) {
        showMessage(withdrawForm, 'Kata sandi wajib diisi.', 'error');
        password?.focus();
        return;
      }
      const endpoint = withdrawForm.dataset.endpoint || withdrawForm.getAttribute('action');
      if (!endpoint || endpoint === '#') {
        showMessage(withdrawForm, 'Data valid. Penarikan belum dikirim karena endpoint withdraw PHP belum dipasang.', 'info');
        return;
      }
      await submitToBackend(withdrawForm, endpoint);
    });

    byId('transactionFilter')?.addEventListener('change', renderTransactions);
    renderTransactions();
  }

  async function requestPayment(form, endpoint, qris) {
    const submit = $('button[type="submit"]', form);
    if (submit) { submit.disabled = true; submit.dataset.oldText = submit.textContent; submit.textContent = 'Membuat pembayaran...'; }
    try {
      const response = await fetch(endpoint, {
        method: 'POST', body: new FormData(form),
        headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' },
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok || data.success !== true) {
        showMessage(form, data.message || 'Server belum berhasil membuat pembayaran.', 'error');
        return;
      }
      // Tampilkan kode QR hanya jika dikembalikan oleh gateway/server.
      if (qris && data.qr_code) {
        qris.hidden = false;
        const image = $('img', qris);
        if (image) image.src = data.qr_code;
      } else if (qris && data.payment_url) {
        qris.hidden = false;
        qris.replaceChildren();
        const link = document.createElement('a');
        link.href = data.payment_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Buka halaman pembayaran';
        qris.appendChild(link);
      }
      showMessage(form, data.message || 'Instruksi pembayaran diterima dari server.', 'success');
    } catch {
      showMessage(form, 'Gagal menghubungi server pembayaran. QRIS tidak dapat ditampilkan.', 'error');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = submit.dataset.oldText || 'Deposit'; }
    }
  }

  function initBalanceToggle() {
    const button = byId('toggleBalance');
    const balance = byId('balanceAmount');
    if (!button || !balance || button.dataset.wukongBound) return;
    button.dataset.wukongBound = '1';
    const original = balance.textContent;
    let visible = true;
    button.addEventListener('click', () => {
      visible = !visible;
      balance.textContent = visible ? original : '••••••••';
      const side = byId('sidebarBalanceAmount');
      if (side) side.textContent = visible ? original : '••••••••';
      button.setAttribute('aria-label', visible ? 'Sembunyikan saldo' : 'Tampilkan saldo');
    });
  }

  function initHorizontalTracks() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $$('.track-window').forEach(area => {
      if (area.dataset.wukongTrack || reduceMotion) return;
      area.dataset.wukongTrack = '1';
      let paused = false, dragging = false, startX = 0, startScroll = 0, last = 0, resume;
      const track = $('.track', area);
      const halfWidth = () => track ? track.scrollWidth / 2 : 0;
      const pause = () => {
        paused = true;
        clearTimeout(resume);
        resume = setTimeout(() => { if (!dragging) paused = false; }, 1600);
      };
      area.addEventListener('pointerdown', event => {
        pause();
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        dragging = true; startX = event.clientX; startScroll = area.scrollLeft;
        area.setPointerCapture?.(event.pointerId);
      });
      area.addEventListener('pointermove', event => {
        if (dragging) area.scrollLeft = startScroll - (event.clientX - startX);
      });
      const stop = () => { if (dragging) { dragging = false; pause(); } };
      area.addEventListener('pointerup', stop);
      area.addEventListener('pointercancel', stop);
      area.addEventListener('wheel', pause, { passive: true });
      area.addEventListener('touchstart', pause, { passive: true });
      area.addEventListener('touchend', pause, { passive: true });
      const animate = time => {
        if (!last) last = time;
        const delta = Math.min(time - last, 40); last = time;
        if (!paused && !dragging && halfWidth() > 0) {
          area.scrollLeft += delta * 0.018;
          if (area.scrollLeft >= halfWidth()) area.scrollLeft -= halfWidth();
        }
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    });
  }

  function initIndexRouting() {
    // Di beranda publik, menu/fitur menuju login; tombol Daftar tetap ke Daftar.html.
    if (byId('page-home')) return; // halaman member memakai navigasi internal
    if (!byId('hamburgerBtn') || !byId('sidebar')) return;
    document.addEventListener('click', event => {
      const target = event.target.closest('a, .category, .provider-card, .game-card');
      if (!target || target.closest('#sidebar') || target.closest('#live-chat')) return;
      const href = (target.getAttribute('href') || '').toLowerCase();
      const label = (target.textContent || '').trim().toLowerCase();
      if (href.includes('daftar.html') || label.includes('daftar')) return;
      if (target.matches('a[href^="#"]') || target.matches('.category, .provider-card, .game-card')) {
        event.preventDefault();
        window.location.href = 'login.html';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMenus();
    initCarousels();
    initLogin();
    initRegister();
    initPageNavigation();
    initTransactionForms();
    initBalanceToggle();
    initHorizontalTracks();
    initIndexRouting();
  });
})();
