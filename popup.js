// Display domain name when popup opens
let currentDomain = '';

// Typed domain wins; otherwise use the current tab's domain
function getDomain() {
  const typed = document.getElementById('domainInput').value.trim().toLowerCase();
  return typed || currentDomain;
}

function showDomain() {
  const domain = getDomain();
  document.getElementById('domainName').textContent = domain ? `Domain: "${domain}"` : 'Unable to detect domain';
  document.getElementById('outputDomain').textContent = domain || '?';
}

async function displayDomain() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab.url);
    currentDomain = url.hostname;
  } catch (error) {
    currentDomain = '';
  }
  showDomain();
  updatePreview();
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
async function updatePreview() {
  const val = document.getElementById('previewInput').value;
  const domain = getDomain();
  const output = document.getElementById('outputPassword');
  const copyBtn = document.getElementById('copyBtn');
  const hashBtn = document.getElementById('hashBtn');
  if (!val) {
    output.textContent = 'enter password above';
    output.classList.add('placeholder');
    copyBtn.disabled = hashBtn.disabled = true;
    return;
  }
  output.classList.remove('placeholder');
  output.textContent = '…';
  copyBtn.disabled = hashBtn.disabled = true;
  if (domain) {
    const hashed = await computeHash(val, domain);
    // Skip stale results if the inputs changed while hashing
    if (val !== document.getElementById('previewInput').value || domain !== getDomain()) return;
    output.textContent = hashed;
    copyBtn.disabled = hashBtn.disabled = false;
  }
}

document.getElementById('previewInput').addEventListener('input', updatePreview);
document.getElementById('domainInput').addEventListener('input', () => {
  showDomain();
  updatePreview();
});

// Toggle password visibility
document.getElementById('toggleVisibility').addEventListener('click', () => {
  const input = document.getElementById('previewInput');
  input.type = input.type === 'password' ? 'text' : 'password';
});

// Copy button
document.getElementById('copyBtn').addEventListener('click', () => {
  const text = document.getElementById('outputPassword').textContent;
  if (!text || text === 'enter password above' || text === '…') return;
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

// Hash the hash: move the hashed output into the password field and hash it again
document.getElementById('hashBtn').addEventListener('click', () => {
  const output = document.getElementById('outputPassword');
  document.getElementById('previewInput').value = output.textContent;
  updatePreview();
});