/* ==========================================
   Nova AI Chatbot — Frontend Client
   Calls backend API at /chat
   ========================================== */

// ---- DOM Elements ----
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const welcomeScreen = document.getElementById('welcomeScreen');
const sidebar = document.getElementById('sidebar');
const menuBtn = document.getElementById('menuBtn');
const sidebarClose = document.getElementById('sidebarClose');
const newChatBtn = document.getElementById('newChatBtn');
const clearBtn = document.getElementById('clearBtn');
const chatHistory = document.getElementById('chatHistory');
const suggestionChips = document.querySelectorAll('.suggestion-chip');
const themeToggle = document.getElementById('themeToggle');
const statusDot = document.getElementById('statusDot');
const modelBadge = document.getElementById('modelBadge');

// ---- State ----
let conversations = JSON.parse(localStorage.getItem('nova_conversations') || '[]');
let currentConvId = null;
let isTyping = false;
const sessionId = Date.now().toString();

// ---- Theme System ----
function initTheme() {
  const saved = localStorage.getItem('nova_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('nova_theme', next);
}

themeToggle.addEventListener('click', toggleTheme);
initTheme();

// ---- Status ----
statusDot.classList.add('connected');
modelBadge.classList.add('active');
modelBadge.textContent = 'Gemini 2.5 Flash';

// ---- API Call ----
async function getAIResponse(userMessage) {
  const response = await fetch('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: userMessage, sessionId })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `Server error (${response.status})`);
  }

  const data = await response.json();
  return data.reply;
}

// ---- Markdown-like formatting ----
function formatResponse(text) {
  let formatted = text
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^## (.+)$/gm, '<h3>$1</h3>')
    .replace(/^[*\-•] (.+)$/gm, '<li>$1</li>')
    .replace(/^\d+\.\s(.+)$/gm, '<li>$1</li>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');

  formatted = formatted.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
  formatted = formatted.replace(/<\/ul>\s*<ul>/g, '');

  return `<p>${formatted}</p>`;
}

// ---- Time Formatting ----
function getTimeString() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ---- Create Message Element ----
function createMessage(text, sender, isError = false) {
  const div = document.createElement('div');
  div.className = `message ${sender}`;

  const avatarLabel = sender === 'bot' ? '✦' : 'U';
  const bubbleClass = isError ? 'message-bubble error-bubble' : 'message-bubble';
  const content = sender === 'bot' ? formatResponse(text) : escapeHTML(text);

  div.innerHTML = `
    <div class="message-avatar">${avatarLabel}</div>
    <div class="message-content">
      <div class="${bubbleClass}">${content}</div>
      <div class="message-time">${getTimeString()}</div>
    </div>
  `;
  return div;
}

// ---- Typing Indicator ----
function showTyping() {
  isTyping = true;
  const div = document.createElement('div');
  div.className = 'message bot';
  div.id = 'typingMsg';
  div.innerHTML = `
    <div class="message-avatar">✦</div>
    <div class="message-content">
      <div class="message-bubble">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    </div>
  `;
  chatMessages.appendChild(div);
  scrollToBottom();
}

function removeTyping() {
  isTyping = false;
  const el = document.getElementById('typingMsg');
  if (el) el.remove();
}

function scrollToBottom() {
  chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });
}

function hideWelcome() {
  if (welcomeScreen) welcomeScreen.style.display = 'none';
}

// ---- Send Message ----
async function sendMessage(text) {
  if (!text || !text.trim() || isTyping) return;

  hideWelcome();

  const userMsg = createMessage(text, 'user');
  chatMessages.appendChild(userMsg);
  scrollToBottom();
  saveMessage(text, 'user');

  messageInput.value = '';
  messageInput.style.height = 'auto';
  updateSendBtn();

  showTyping();

  try {
    const reply = await getAIResponse(text);
    removeTyping();
    const botMsg = createMessage(reply, 'bot');
    chatMessages.appendChild(botMsg);
    scrollToBottom();
    saveMessage(reply, 'bot');
  } catch (err) {
    removeTyping();
    const errorMsg = `⚠️ **API Error:** ${err.message}`;
    const botMsg = createMessage(errorMsg, 'bot', true);
    chatMessages.appendChild(botMsg);
    scrollToBottom();
  }
}

// ---- Escape HTML ----
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---- Conversation Management ----
function createConversation(firstMsg) {
  const conv = {
    id: Date.now().toString(),
    title: firstMsg.slice(0, 40) + (firstMsg.length > 40 ? '...' : ''),
    messages: [],
    created: new Date().toISOString()
  };
  conversations.unshift(conv);
  currentConvId = conv.id;
  saveConversations();
  renderHistory();
  return conv;
}

function saveMessage(text, sender) {
  if (!currentConvId) {
    createConversation(sender === 'user' ? text : 'New Chat');
  }
  const conv = conversations.find(c => c.id === currentConvId);
  if (conv) {
    conv.messages.push({ text, sender, time: getTimeString() });
    saveConversations();
  }
}

function saveConversations() {
  localStorage.setItem('nova_conversations', JSON.stringify(conversations));
}

function loadConversation(id) {
  const conv = conversations.find(c => c.id === id);
  if (!conv) return;

  currentConvId = id;
  hideWelcome();
  chatMessages.querySelectorAll('.message').forEach(m => m.remove());

  conv.messages.forEach(msg => {
    const el = createMessage(msg.text, msg.sender);
    chatMessages.appendChild(el);
  });

  renderHistory();
  scrollToBottom();
}

function renderHistory() {
  chatHistory.querySelectorAll('.history-item').forEach(el => el.remove());

  conversations.forEach(conv => {
    const item = document.createElement('div');
    item.className = `history-item${conv.id === currentConvId ? ' active' : ''}`;
    item.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
      </svg>
      <span>${escapeHTML(conv.title)}</span>
    `;
    item.addEventListener('click', () => loadConversation(conv.id));
    chatHistory.appendChild(item);
  });
}

// ---- Input ----
function updateSendBtn() {
  const hasContent = messageInput.value.trim().length > 0;
  sendBtn.classList.toggle('active', hasContent);
  sendBtn.disabled = !hasContent;
}

function autoResize() {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
}

// ---- Event Listeners ----
sendBtn.addEventListener('click', () => sendMessage(messageInput.value.trim()));

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(messageInput.value.trim());
  }
});

messageInput.addEventListener('input', () => {
  updateSendBtn();
  autoResize();
});

suggestionChips.forEach(chip => {
  chip.addEventListener('click', () => {
    const msg = chip.getAttribute('data-msg');
    messageInput.value = msg;
    sendMessage(msg);
  });
});

menuBtn.addEventListener('click', () => sidebar.classList.toggle('hidden'));
sidebarClose.addEventListener('click', () => sidebar.classList.add('hidden'));

newChatBtn.addEventListener('click', () => {
  currentConvId = null;
  chatMessages.querySelectorAll('.message').forEach(m => m.remove());
  if (welcomeScreen) welcomeScreen.style.display = '';
  renderHistory();
});

clearBtn.addEventListener('click', () => {
  if (!currentConvId) return;
  conversations = conversations.filter(c => c.id !== currentConvId);
  currentConvId = null;
  saveConversations();
  chatMessages.querySelectorAll('.message').forEach(m => m.remove());
  if (welcomeScreen) welcomeScreen.style.display = '';
  renderHistory();
});

// ---- Init ----
renderHistory();
if (window.innerWidth <= 768) sidebar.classList.add('hidden');
