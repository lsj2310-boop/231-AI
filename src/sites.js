// 231 AI — 사이트별 설정
// 각 서비스의 화면 구조(선택자)가 바뀌면 이 파일만 고치면 됩니다.
// 여러 후보 선택자를 순서대로 시도합니다 (영문/한글 UI 모두 고려).

const SITES = {
  claude: {
    id: 'claude',
    name: 'Claude',
    animal: '냥이',
    animalFull: 'Claude 냥이',
    color: '#D97757',
    partition: 'persist:ai231-claude',
    hosts: ['claude.ai'],
    origins: ['https://claude.ai'],
    home: 'https://claude.ai/new',
    newChat: 'https://claude.ai/new',
    editor: [
      'div.ProseMirror[contenteditable="true"]',
      'fieldset [contenteditable="true"]',
      '[contenteditable="true"][role="textbox"]',
      'textarea'
    ],
    send: [
      'button[aria-label="Send message"]',
      'button[aria-label="메시지 보내기"]',
      'button[aria-label*="Send" i]',
      'button[aria-label*="보내기"]',
      'fieldset button[type="submit"]'
    ],
    stop: [
      'button[aria-label="Stop response"]',
      'button[aria-label="응답 중지"]',
      'button[aria-label*="Stop" i]',
      'button[aria-label*="중지"]'
    ],
    reply: ['[data-testid="assistant-message"]', '.font-claude-response', '.font-claude-message', 'div[data-is-streaming]', '.msg.ai'],
    fileInput: ['input[data-testid="file-upload"]', 'input[type="file"]'],
    attach: ['input', 'paste', 'drop']
  },
  chatgpt: {
    id: 'chatgpt',
    name: 'ChatGPT',
    animal: '펭귄',
    animalFull: 'ChatGPT 펭귄',
    color: '#10A37F',
    partition: 'persist:ai231-chatgpt',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    origins: ['https://chatgpt.com', 'https://chat.openai.com'],
    home: 'https://chatgpt.com/',
    newChat: 'https://chatgpt.com/',
    editor: [
      '#prompt-textarea[contenteditable="true"]',
      'div.ProseMirror[contenteditable="true"]',
      '#prompt-textarea',
      'form [contenteditable="true"]',
      'textarea'
    ],
    send: [
      'button[data-testid="send-button"]',
      '#composer-submit-button',
      'button[aria-label*="Send" i]',
      'button[aria-label*="보내기"]'
    ],
    stop: [
      'button[data-testid="stop-button"]',
      'button[aria-label*="Stop" i]',
      'button[aria-label*="중지"]'
    ],
    reply: ['[data-message-author-role="assistant"]', '.msg.ai'],
    fileInput: ['input[type="file"][multiple]', 'input[type="file"]'],
    attach: ['input', 'paste', 'drop']
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    animal: '토끼',
    animalFull: 'Gemini 토끼',
    color: '#5B8DEF',
    partition: 'persist:ai231-gemini',
    hosts: ['gemini.google.com'],
    origins: ['https://gemini.google.com'],
    home: 'https://gemini.google.com/app',
    newChat: 'https://gemini.google.com/app',
    editor: [
      'rich-textarea .ql-editor[contenteditable="true"]',
      'div.ql-editor[contenteditable="true"]',
      '[contenteditable="true"][role="textbox"]',
      'textarea'
    ],
    send: [
      'button.send-button:not(.stop)',
      'button[aria-label="Send message"]',
      'button[aria-label="메시지 보내기"]',
      'button[aria-label*="Send" i]',
      'button[aria-label*="보내기"]'
    ],
    stop: [
      'button.send-button.stop',
      'button[aria-label="Stop response"]',
      'button[aria-label="대답 생성 중지"]',
      'button[aria-label*="Stop" i]',
      'button[aria-label*="중지"]'
    ],
    reply: ['model-response message-content', 'message-content', '.model-response-text', '.msg.ai'],
    fileInput: ['input[type="file"]'],
    attach: ['input', 'drop', 'paste']
  }
};

const ORDER = ['claude', 'chatgpt', 'gemini'];

// 로그인 팝업은 프로그램 안에서 열고, 그 외 링크는 기본 브라우저로 엽니다.
const AUTH_HOSTS = [
  'accounts.google.com', 'accounts.youtube.com', 'myaccount.google.com',
  'auth.openai.com', 'auth0.openai.com', 'login.openai.com',
  'appleid.apple.com', 'login.microsoftonline.com', 'login.live.com',
  'claude.ai', 'anthropic.com', 'chatgpt.com', 'openai.com',
  'gemini.google.com', 'google.com'
];

module.exports = { SITES, ORDER, AUTH_HOSTS };
