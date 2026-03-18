// Multi-part TLDs — defined once, reused in both popup scope and injected page scope
const MULTI_TLDS_LIST = [
  'co.uk','co.rs','gov.rs','edu.rs','org.rs','ac.rs','in.rs',
'co.au','com.au','net.au','edu.au','gov.au','org.au','asn.au','id.au',
'co.nz','net.nz','org.nz','govt.nz','ac.nz','school.nz','geek.nz',
'co.za','gov.za','edu.za','org.za','net.za','ac.za',
'co.in','net.in','org.in','gov.in','ac.in','edu.in','res.in',
'co.jp','ne.jp','or.jp','go.jp','ac.jp','ed.jp',
'co.kr','go.kr','or.kr','ac.kr','ne.kr',
'co.il','gov.il','ac.il','org.il','net.il','k12.il',
'com.br','net.br','org.br','gov.br','edu.br',
'com.mx','gob.mx','edu.mx','org.mx','net.mx',
'com.ar','gob.ar','edu.ar','org.ar','net.ar',
'com.tr','gov.tr','edu.tr','org.tr','net.tr',
'com.sg','gov.sg','edu.sg','org.sg','net.sg',
'com.hk','gov.hk','edu.hk','org.hk','net.hk','idv.hk',
'com.tw','gov.tw','edu.tw','org.tw','net.tw',
'com.ua','gov.ua','edu.ua','org.ua','net.ua',
'com.pk','gov.pk','edu.pk','org.pk','net.pk',
'com.ng','gov.ng','edu.ng','org.ng','net.ng',
'com.eg','gov.eg','edu.eg','org.eg','net.eg',
'com.sa','gov.sa','edu.sa','org.sa','net.sa',
'com.my','gov.my','edu.my','org.my','net.my',
'com.ph','gov.ph','edu.ph','org.ph','net.ph',
];
const MULTI_TLDS = new Set(MULTI_TLDS_LIST);

function getRootDomain(hostname) {
  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;
  const twoPartTld = parts.slice(-2).join('.');
  if (MULTI_TLDS.has(twoPartTld)) return parts.slice(-3).join('.');
  return twoPartTld;
}

// Display domain name when popup opens
let currentDomain = '';

async function displayDomain() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab.url);
    currentDomain = getRootDomain(url.hostname);
    document.getElementById('domainName').textContent = `Domain: "${currentDomain}"`;
    document.getElementById('outputDomain').textContent = currentDomain;
  } catch (error) {
    document.getElementById('domainName').textContent = 'Unable to detect domain';
    document.getElementById('outputDomain').textContent = '?';
  }
}

async function computeHash(password, domain) {
  const combined = password + domain;
  const encoder = new TextEncoder();
  const data = encoder.encode(combined);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex.slice(0, 11) + 'B.2';
}

// Live preview
document.getElementById('previewInput').addEventListener('input', async (e) => {
  const val = e.target.value;
  const output = document.getElementById('outputPassword');
  const copyBtn = document.getElementById('copyBtn');
  if (!val) {
    output.textContent = 'enter password above';
    output.classList.add('placeholder');
    copyBtn.disabled = true;
    return;
  }
  output.classList.remove('placeholder');
  output.textContent = '…';
  copyBtn.disabled = true;
  if (currentDomain) {
    const hashed = await computeHash(val, currentDomain);
    output.textContent = hashed;
    copyBtn.disabled = false;
  }
});

// Toggle password visibility
document.getElementById('toggleVisibility').addEventListener('click', () => {
  const input = document.getElementById('previewInput');
  input.type = input.type === 'password' ? 'text' : 'password';
});

// Copy button
document.getElementById('copyBtn').addEventListener('click', () => {
  const text = document.getElementById('outputPassword').textContent;
  if (!text || text === 'enter password above') return;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('copyBtn');
    btn.textContent = '✓ Copied';
    btn.classList.add('copied');
    setTimeout(() => {
      btn.textContent = 'Copy';
      btn.classList.remove('copied');
    }, 2000);
  });
});

// Call it when popup loads
displayDomain();

// Help button functionality
document.getElementById('helpBtn').addEventListener('click', () => {
  document.getElementById('mainView').style.display = 'none';
  document.getElementById('helpView').style.display = 'block';
});

document.getElementById('backBtn').addEventListener('click', () => {
  document.getElementById('mainView').style.display = 'block';
  document.getElementById('helpView').style.display = 'none';
});

document.getElementById('hashBtn').addEventListener('click', async () => {
  const btn = document.getElementById('hashBtn');
  const status = document.getElementById('status');

  btn.disabled = true;
  status.textContent = 'Processing...';
  status.className = 'info';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    // Pass the TLD list into the injected function via args to avoid duplication
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: hashPasswordInPage,
      args: [MULTI_TLDS_LIST],
    });
    status.textContent = 'Password hashed successfully!';
    status.className = 'success';
  } catch (error) {
    status.textContent = 'Error: ' + error.message;
    status.className = 'error';
  } finally {
    btn.disabled = false;
  }
});

async function hashPasswordInPage(multiTldsList) {
  let passwordField = document.activeElement;

  if (!passwordField || passwordField.type !== 'password') {
    const passwordFields = document.querySelectorAll('input[type="password"]');
    if (passwordFields.length === 0) {
      alert('No password field found on this page!');
      return;
    }
    passwordField = passwordFields[passwordFields.length - 1];
  }

  const originalPassword = passwordField.value;
  if (!originalPassword) {
    alert('Password field is empty!');
    return;
  }

  // Build Set from the passed-in list — no duplication needed
  const tlds = new Set(multiTldsList);
  const h = window.location.hostname;
  const p = h.split('.');
  const t = p.slice(-2).join('.');
  const domain = p.length <= 2 ? h : tlds.has(t) ? p.slice(-3).join('.') : t;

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

  passwordField.style.backgroundColor = '#d4edda';
  setTimeout(() => { passwordField.style.backgroundColor = ''; }, 1000);
}
