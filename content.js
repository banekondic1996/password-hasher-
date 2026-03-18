(() => {
    const BTN_CLASS = 'pw-hasher-btn';

    function injectStyles() {
        if (document.getElementById('pw-hasher-styles')) return;
        const style = document.createElement('style');
        style.id = 'pw-hasher-styles';
        style.textContent = `
        .${BTN_CLASS} {
            position: fixed !important;
            padding: 0 10px !important;
            background: #d2ae10 !important;
            color: #fff !important;
            border: none !important;
            border-radius: 6px !important;
            cursor: pointer !important;
            font-size: 12px !important;
            font-weight: bold !important;
            font-family: Arial, sans-serif !important;
            white-space: nowrap !important;
            box-shadow: 0 1px 3px rgba(0,0,0,0.2) !important;
            transition: filter 0.1s, opacity 0.15s !important;
            z-index: 2147483647 !important;
            line-height: 1 !important;
            opacity: 0.4 !important;
            pointer-events: auto !important;
            user-select: none !important;
        }
        .${BTN_CLASS}:hover {
            filter: brightness(1.15) !important;
            opacity: 1 !important;
        }
        .${BTN_CLASS}:active {
            filter: brightness(0.85) !important;
        }
        .${BTN_CLASS}.dragging {
            opacity: 0.85 !important;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3) !important;
            transition: none !important;
        }
        .${BTN_CLASS}.hashed {
            background: #28a745 !important;
            opacity: 1 !important;
        }
        `;
        document.head.appendChild(style);
    }

    async function hashPassword(passwordField, btn) {
        const originalPassword = passwordField.value;
        if (!originalPassword) {
            btn.textContent = 'Empty!';
            setTimeout(() => { btn.textContent = '🔐 Hash'; btn.classList.remove('hashed'); }, 1500);
            return;
        }

        const domain = window.location.hostname;
        const combined = originalPassword + domain;
        const encoder = new TextEncoder();
        const data = encoder.encode(combined);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        const hashedPassword = hashHex.slice(0, 11) + 'B.2';

        passwordField.value = hashedPassword;
        passwordField.dispatchEvent(new Event('input', { bubbles: true }));
        passwordField.dispatchEvent(new Event('change', { bubbles: true }));

        btn.textContent = '✓ Done';
        btn.classList.add('hashed');
        passwordField.style.transition = 'background 0.3s';
        passwordField.style.backgroundColor = '#d4edda';
        setTimeout(() => {
            passwordField.style.backgroundColor = '';
            btn.textContent = '🔐 Hash';
            btn.classList.remove('hashed');
        }, 2000);
    }

    function positionBtn(field, btn) {
        if (btn._wasDragged) return;
        const rect = field.getBoundingClientRect();
        const btnHeight = Math.max(22, rect.height * 0.75);
        btn.style.top = (rect.top + (rect.height - btnHeight) / 2) + 'px';
        btn.style.left = (rect.right + 6) + 'px';
        btn.style.height = btnHeight + 'px';
    }

    function makeDraggable(btn, field) {
        let startX, startY, startLeft, startTop;
        let dragMoved = false;

        function onMouseDown(e) {
            if (e.button !== 0) return;
            startX = e.clientX;
            startY = e.clientY;
            const rect = btn.getBoundingClientRect();
            startLeft = rect.left;
            startTop = rect.top;
            dragMoved = false;
            btn.classList.add('dragging');
            e.preventDefault();
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        }

        function onMouseMove(e) {
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (!dragMoved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
            dragMoved = true;
            btn._wasDragged = true;
            let newLeft = startLeft + dx;
            let newTop = startTop + dy;
            newLeft = Math.max(0, Math.min(window.innerWidth - btn.offsetWidth, newLeft));
            newTop = Math.max(0, Math.min(window.innerHeight - btn.offsetHeight, newTop));
            btn.style.left = newLeft + 'px';
            btn.style.top = newTop + 'px';
        }

        function onMouseUp() {
            btn.classList.remove('dragging');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            if (!dragMoved) {
                hashPassword(field, btn);
            }
        }

        btn.addEventListener('mousedown', onMouseDown);
    }

    function isUrlMatch() {
        return window.location.href.includes('challenge/pwd');
    }

    function isFieldVisible(field) {
        if (isUrlMatch()) return true;
        const rect = field.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        let el = field;
        while (el && el !== document.documentElement) {
            const s = window.getComputedStyle(el);
            if (s.display === 'none') return false;
            if (s.visibility === 'hidden') return false;
            if (el === field && parseFloat(s.opacity) === 0) return false;
            el = el.parentElement;
        }
        return true;
    }

    const fieldState = new WeakMap();

    function checkAndToggle(field) {
        const state = fieldState.get(field);
        if (!state) return;
        const visible = isFieldVisible(field);
        if (visible && !state.btnVisible) {
            state.btnVisible = true;
            state.btn.style.display = '';
            // rAF ensures the field has its final painted rect before positioning
            requestAnimationFrame(() => positionBtn(field, state.btn));
        } else if (!visible && state.btnVisible) {
            state.btnVisible = false;
            state.btn.style.display = 'none';
        }
    }

    function attachToField(field) {
        if (fieldState.has(field)) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = BTN_CLASS;
        btn.textContent = '🔐 Hash';
        btn.title = 'Hash this password';
        btn._wasDragged = false;
        btn.style.display = 'none';
        document.body.appendChild(btn);

        makeDraggable(btn, field);

        window.addEventListener('scroll', () => { if (isFieldVisible(field)) positionBtn(field, btn); }, { passive: true });
        window.addEventListener('resize', () => { btn._wasDragged = false; if (isFieldVisible(field)) positionBtn(field, btn); }, { passive: true });

        const ro = new ResizeObserver(() => checkAndToggle(field));
        ro.observe(field);

        const attrObs = new MutationObserver(() => checkAndToggle(field));
        let el = field;
        for (let i = 0; i < 8 && el && el !== document.documentElement; i++) {
            attrObs.observe(el, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'aria-hidden'] });
            el = el.parentElement;
        }

        fieldState.set(field, { btn, ro, attrObs, btnVisible: false });

        checkAndToggle(field);
        [50, 150, 300, 600, 1000].forEach(ms =>
        setTimeout(() => checkAndToggle(field), ms)
        );
    }

    function scanFields() {
        const allFields = Array.from(document.querySelectorAll('input[type="password"]'));

        // On Google challenge/pwd, multiple hidden password fields exist in DOM —
        // only attach to the last one (the real visible one) to avoid duplicate buttons
        const fields = isUrlMatch()
        ? allFields.slice(-1)
        : allFields;

        fields.forEach(field => {
            if (fieldState.has(field)) {
                checkAndToggle(field);
            } else {
                attachToField(field);
            }
        });
    }

    function init() {
        injectStyles();
        scanFields();

        const domObs = new MutationObserver(scanFields);
        domObs.observe(document.body, { childList: true, subtree: true });

        // Re-scan when Google SPA navigates to challenge/pwd without a page reload
        let lastUrl = location.href;
        new MutationObserver(() => {
            if (location.href !== lastUrl) {
                lastUrl = location.href;
                setTimeout(scanFields, 100);
            }
        }).observe(document, { subtree: true, childList: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
