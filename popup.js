// Display domain name when popup opens
let currentDomain = '';

async function displayDomain() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab.url);
    currentDomain = url.hostname;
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

async function hashPasswordInPage() {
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

  const domain = window.location.hostname;;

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
