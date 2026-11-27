import type { Config } from "dompurify";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";

// Icon registry — null-prototype object to prevent prototype chain pollution
// Capacity limit prevents memory exhaustion from unbounded registerIcon calls
const MAX_ICONS = 500;
const iconRegistry: Record<string, string> = Object.assign(Object.create(null), {
  check:
    '<path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  close:
    '<path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none"/>',
  arrowLeft:
    '<path d="M19 12H5m0 0l7 7m-7-7l7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowRight:
    '<path d="M5 12h14m0 0l-7-7m7 7l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // 与 arrowLeft/arrowRight 同族但笔画加粗（2.4）：用于实心主色圆钮（如 PromptInput 发送键），
  // 16px 下 stroke=2 会显得单薄，加粗后与 ChatGPT/Claude 系 AI 输入器的箭头重量一致。
  arrowUp:
    '<path d="M12 19V5M5 12l7-7 7 7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronDown:
    '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  chevronUp:
    '<path d="M18 15l-6-6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  search:
    '<path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  user: '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  settings:
    '<path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 0 0 -.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" stroke="currentColor" stroke-width="2"/>',
  // Message state icons
  "info-circle":
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/><line x1="12" y1="16" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="8" x2="12.01" y2="8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "success-circle":
    '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" stroke="currentColor" stroke-width="2"/><polyline points="22 4 12 14.01 9 11.01" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  "warning-circle":
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" stroke="currentColor" stroke-width="2"/><line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="17" x2="12.01" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "error-circle":
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/><line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Login / Auth icons
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="currentColor" stroke-width="2" fill="none"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/>',
  "eye-off":
    '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  phone:
    '<rect x="5" y="2" width="14" height="20" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="18" x2="12.01" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  shield:
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "alert-circle":
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="16" x2="12.01" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Chat / Conversation icons
  "message-circle":
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  trash:
    '<polyline points="3 6 5 6 21 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  refresh:
    '<polyline points="23 4 23 10 17 10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polygon points="22 2 15 22 11 13 2 9 22 2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  paperclip:
    '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  logout:
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="16 17 21 12 16 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="21" y1="12" x2="9" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // File type icons
  "image-file":
    '<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="8.5" cy="8.5" r="1.5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M21 15l-5-5L5 21" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "pdf-file":
    '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none"/><line x1="9" y1="15" x2="15" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "doc-file":
    '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none"/><line x1="9" y1="13" x2="15" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="17" x2="13" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "spreadsheet-file":
    '<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" stroke-width="2"/><line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" stroke-width="2"/><line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" stroke-width="2"/><line x1="15" y1="3" x2="15" y2="21" stroke="currentColor" stroke-width="2"/>',
  "presentation-file":
    '<rect x="3" y="3" width="18" height="12" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="15" x2="12" y2="21" stroke="currentColor" stroke-width="2"/><line x1="8" y1="21" x2="16" y2="21" stroke="currentColor" stroke-width="2"/>',
  "archive-file":
    '<path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="3.27 6.96 12 12.01 20.73 6.96" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" stroke-width="2"/>',
  "video-file":
    '<rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><polygon points="10 8 16 12 10 16 10 8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "audio-file":
    '<path d="M9 18V5l12-2v13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="18" cy="16" r="3" stroke="currentColor" stroke-width="2" fill="none"/>',
  upload:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="17 8 12 3 7 8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Table export icons
  "file-text":
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none"/><line x1="16" y1="13" x2="8" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16" y1="17" x2="8" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "bar-chart":
    '<line x1="12" y1="20" x2="12" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="18" y1="20" x2="18" y2="4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="6" y1="20" x2="6" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  clipboard:
    '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" stroke="currentColor" stroke-width="2" fill="none"/><rect x="8" y="2" width="8" height="4" rx="1" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="11" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="13" x2="15" y2="13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Pagination / Navigation chevrons
  "chevron-left":
    '<polyline points="15 18 9 12 15 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  "chevron-right":
    '<polyline points="9 18 15 12 9 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // Input number / controls
  minus:
    '<line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // Rate / star
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor" stroke="none" stroke-linejoin="round"/>',
  // Spinner / loading
  spinner:
    '<line x1="12" y1="2" x2="12" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="18" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="2" y1="12" x2="6" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="18" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // External link
  "external-link":
    '<path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z" fill="currentColor"/>',
  // File attachment
  file: '<path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z" fill="currentColor"/>',
  // Lightbulb / idea
  lightbulb:
    '<path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6A4.997 4.997 0 017 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z" fill="currentColor"/>',
  // Sparkles / AI brand icon (OpenAI/ChatGPT/DeepSeek style)
  sparkles:
    '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M19 17v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M17 19h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Tabs icon (empty state)
  tabs: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" stroke-width="2"/>',
  // Globe / language icon
  globe:
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  // Bell / notification icon
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.73 21a2 2 0 0 1-3.46 0" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  // Sort icons for table (refined design inspired by vxe-table)
  sort: '<path d="M8 6l4-3.5 4 3.5M8 18l4 3.5 4-3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.35"/>',
  "sort-up":
    '<path d="M12 4l-5 5h3v11h4V9h3l-5-5z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>',
  "sort-down":
    '<path d="M12 20l5-5h-3V4H10v11H7l5 5z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>',
  // Filter icons for table (refined funnel with rounded edges)
  filter:
    '<path d="M3 4h18l-6.5 8v5.5l-5 3V12L3.5 4z" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "filter-filled":
    '<path d="M3 4h18l-6.5 8v5.5l-5 3V12L3.5 4z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  // Expand/collapse icons for table row expansion (smoother chevrons)
  "expand-right":
    '<path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "expand-down":
    '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  // Wifi-off / network disconnected icon
  "wifi-off":
    '<line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.71 5.05A16 16 0 0 1 22.56 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="20" x2="12.01" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // Tree component icons
  "tree-expand":
    '<path d="M9 18l6-6-6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "tree-collapse":
    '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "tree-leaf": '<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/>',
  "tree-folder":
    '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" fill="none"/>',
  "tree-folder-open":
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" stroke="currentColor" stroke-width="2" fill="none"/>',
  "tree-file":
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="14 2 14 8 20 8" stroke="currentColor" stroke-width="2" fill="none"/>',
  // ============================================================
  // Workflow step status icons (AI semantic color via CSS vars)
  // 供 YdAgentWorkflow 状态徽标复用，颜色随 --yd-ai-status-* token 主题变化
  // ============================================================
  "step-pending":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-pending)" stroke-width="2" fill="none"/>',
  "step-running":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-running)" stroke-width="2" fill="none" stroke-opacity="0.25"/><path d="M12 3a9 9 0 0 1 9 9" stroke="var(--yd-ai-status-running)" stroke-width="2" stroke-linecap="round" fill="none"/>',
  "step-success":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-success)" stroke-width="2" fill="none"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="var(--yd-ai-status-success)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  "step-error":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-error)" stroke-width="2" fill="none"/><path d="M15 9l-6 6M9 9l6 6" stroke="var(--yd-ai-status-error)" stroke-width="2" stroke-linecap="round" fill="none"/>',
  "step-warning":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-warning)" stroke-width="2" fill="none"/><path d="M12 8v5M12 16.5h.01" stroke="var(--yd-ai-status-warning)" stroke-width="2" stroke-linecap="round" fill="none"/>',
  "step-approval":
    '<circle cx="12" cy="12" r="9" stroke="var(--yd-ai-status-approval)" stroke-width="2" fill="none"/><path d="M12 8.5v.01M12 11.5v4" stroke="var(--yd-ai-status-approval)" stroke-width="2" stroke-linecap="round" fill="none"/>',
  // AI markdown editor / AI chat tool icons
  undo: '<path d="M3 10h10a5 5 0 0 1 0 10H9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 14L3 10l4-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  redo: '<path d="M21 10H11a5 5 0 0 0 0 10h4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 14l4-4-4-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "heading-1":
    '<path d="M4 12h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M17 12l3-2v10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  "heading-2":
    '<path d="M4 12h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  "heading-3":
    '<path d="M4 12h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  "heading-4":
    '<path d="M4 12h8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M12 18V6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M16 12l4 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M20 12v6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  bold: '<path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  italic:
    '<line x1="19" y1="4" x2="10" y2="4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="14" y1="20" x2="5" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="15" y1="4" x2="9" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  strikethrough:
    '<path d="M16 4H9a3 3 0 0 0-3 3v0a3 3 0 0 0 3 3h6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15 12a3 3 0 0 1-3 3H8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  code: '<polyline points="16 18 22 12 16 6" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="8 6 2 12 8 18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  quote: '<path d="M6 17h3l2-4V7H5v6h3zm8 0h3l2-4V7h-6v6h3z" fill="currentColor"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="18" x2="21" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
  "list-ordered":
    '<line x1="10" y1="6" x2="21" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="10" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="10" y1="18" x2="21" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><text x="2" y="8" font-size="8" fill="currentColor" stroke="none">1</text><text x="2" y="14" font-size="8" fill="currentColor" stroke="none">2</text><text x="2" y="20" font-size="8" fill="currentColor" stroke="none">3</text>',
  "check-square":
    '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  table:
    '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" stroke-width="2"/><line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" stroke-width="2"/><line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" stroke-width="2"/><line x1="15" y1="3" x2="15" y2="21" stroke="currentColor" stroke-width="2"/>',
  codeblock:
    '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" stroke-width="2" fill="none"/><polyline points="9 8 5 12 9 16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="15 8 19 12 15 16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  emoji:
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 14s1.5 2 4 2 4-2 4-2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><line x1="9" y1="9" x2="9.01" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="15" y1="9" x2="15.01" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  print:
    '<polyline points="6 9 6 2 18 2 18 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="14" width="12" height="8" stroke="currentColor" stroke-width="2" fill="none"/>',
  sun: '<circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="1" x2="12" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="21" x2="12" y2="23" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="1" y1="12" x2="3" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="21" y1="12" x2="23" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  columns:
    '<rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" stroke-width="2" fill="none"/><line x1="12" y1="3" x2="12" y2="21" stroke="currentColor" stroke-width="2"/>',
  "git-compare":
    '<circle cx="18" cy="18" r="3" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="6" cy="6" r="3" stroke="currentColor" stroke-width="2" fill="none"/><path d="M6 21V9a9 9 0 0 0 9 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "list-checks":
    '<path d="M11 6h10M11 12h10M11 18h10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M3 6l1.5 1.5L7 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 16l1.5 1.5L7 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  maximize:
    '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  minimize:
    '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  replace:
    '<polyline points="17 1 21 5 17 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 11V9a4 4 0 0 1 4-4h14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="7 23 3 19 7 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 13v2a4 4 0 0 1-4 4H3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "replace-all":
    '<polyline points="17 1 21 5 17 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 11V9a4 4 0 0 1 4-4h14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="7 23 3 19 7 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 13v2a4 4 0 0 1-4 4H3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="8" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="12" x2="16" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  model:
    '<path d="M21 11.5v-1c0-.8-.7-1.5-1.5-1.5H16V6c0-.8-.7-1.5-1.5-1.5h-3c-.8 0-1.5.7-1.5 1.5v3H8c-.8 0-1.5.7-1.5 1.5v1c-.6.4-1 1-1 1.5s.4 1.2 1 1.5v1c0 .8.7 1.5 1.5 1.5h3v3.5c0 .8.7 1.5 1.5 1.5h3c.8 0 1.5-.7 1.5-1.5V16h3c.8 0 1.5-.7 1.5-1.5zm-6.5 2.5h-3v-3h3v3zM12 4c.8 0 1.5.7 1.5 1.5v2c-.8-.5-1.5-1-1.5-2s.7-1.5 1.5-1.5z" fill="currentColor"/>',
  "loader-ring":
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" stroke-dasharray="31.4 31.4" stroke-linecap="round" fill="none"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M5 10a7 7 0 0 0 14 0" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><line x1="12" y1="17" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Flow chart overlay icons
  "zoom-in":
    '<circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2" fill="none"/><line x1="21" y1="21" x2="16.65" y2="16.65" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="11" y1="8" x2="11" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="11" x2="14" y2="11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  grid: '<rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" fill="none"/><rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="2" fill="none"/><rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" fill="none"/><rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="2" fill="none"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/>',
  "mouse-pointer":
    '<path d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  // Flow chart toolbar icons (16/14/10-grid originals, scale-transformed to the 24-grid for exact visual parity)
  "fc-undo":
    '<g transform="scale(1.5)"><path d="M3.5 8.5H9.5C11.16 8.5 12.5 9.84 12.5 11.5C12.5 13.16 11.16 14.5 9.5 14.5H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /> <path d="M6 6L3.5 8.5L6 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-redo":
    '<g transform="scale(1.5)"><path d="M12.5 8.5H6.5C4.84 8.5 3.5 9.84 3.5 11.5C3.5 13.16 4.84 14.5 6.5 14.5H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /> <path d="M10 6L12.5 8.5L10 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-copy":
    '<g transform="scale(1.5)"><rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.3" /> <path d="M5 11H3.5C2.67 11 2 10.33 2 9.5V3.5C2 2.67 2.67 2 3.5 2H9.5C10.33 2 11 2.67 11 3.5V5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" /></g>',
  "fc-paste":
    '<g transform="scale(1.5)"><path d="M10.5 2H4.5C3.67 2 3 2.67 3 3.5V4H2.5C1.67 2 1 2.67 2 3.5V13.5C2 14.33 1.67 15 2.5 15H10.5C11.33 15 12 14.33 12 13.5V12.5H12.5C13.33 12.5 14 11.83 14 11V5.5C14 4.67 13.33 4 12.5 4H12V3.5C12 2.67 11.33 2 10.5 2Z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" /> <rect x="4.5" y="7" width="7" height="5.5" rx="0.5" stroke="currentColor" stroke-width="1.3" /></g>',
  "fc-fit-view":
    '<g transform="scale(1.5)"><path d="M2 5.5V2.5H5M11 2.5H14V5.5M14 10.5V13.5H11M5 13.5H2V10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /> <rect x="5.5" y="5.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.2" /></g>',
  "fc-zoom-in":
    '<g transform="scale(1.5)"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.5" /> <path d="M10.5 10.5L13.5 13.5M5.5 7H8.5M7 5.5V8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></g>',
  "fc-zoom-out":
    '<g transform="scale(1.5)"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.5" /> <path d="M10.5 10.5L13.5 13.5M5.5 7H8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></g>',
  "fc-search":
    '<g transform="scale(1.5)"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.5" /> <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></g>',
  "fc-chevron-up":
    '<g transform="scale(2.4)"><path d="M8 6.5L5 3.5L2 6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-chevron-down":
    '<g transform="scale(2.4)"><path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-align-left":
    '<g transform="scale(1.5)"><line x1="3" y1="2" x2="3" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /> <rect x="3" y="3" width="8" height="3" rx="1" fill="currentColor" opacity="0.6" /> <rect x="3" y="9" width="5" height="3" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-align-center-h":
    '<g transform="scale(1.5)"><line x1="8" y1="2" x2="8" y2="14" stroke="currentColor" stroke-width="1" stroke-dasharray="2 1" stroke-linecap="round" /> <rect x="4" y="3" width="8" height="3" rx="1" fill="currentColor" opacity="0.6" /> <rect x="5.5" y="9" width="5" height="3" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-align-right":
    '<g transform="scale(1.5)"><line x1="13" y1="2" x2="13" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /> <rect x="5" y="3" width="8" height="3" rx="1" fill="currentColor" opacity="0.6" /> <rect x="8" y="9" width="5" height="3" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-align-top":
    '<g transform="scale(1.5)"><line x1="2" y1="3" x2="14" y2="3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /> <rect x="3" y="3" width="3" height="8" rx="1" fill="currentColor" opacity="0.6" /> <rect x="9" y="3" width="3" height="5" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-align-center-v":
    '<g transform="scale(1.5)"><line x1="2" y1="8" x2="14" y2="8" stroke="currentColor" stroke-width="1" stroke-dasharray="2 1" stroke-linecap="round" /> <rect x="3" y="4" width="3" height="8" rx="1" fill="currentColor" opacity="0.6" /> <rect x="9" y="5.5" width="3" height="5" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-align-bottom":
    '<g transform="scale(1.5)"><line x1="2" y1="13" x2="14" y2="13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /> <rect x="3" y="5" width="3" height="8" rx="1" fill="currentColor" opacity="0.6" /> <rect x="9" y="8" width="3" height="5" rx="1" fill="currentColor" opacity="0.6" /></g>',
  "fc-grid-snap":
    '<g transform="scale(1.5)"><path d="M2 2H6V6H2V2ZM10 2H14V6H10V2ZM2 10H6V14H2V10ZM10 10H14V14H10V10Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" /> <line x1="8" y1="2" x2="8" y2="6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /> <line x1="8" y1="10" x2="8" y2="14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /> <line x1="2" y1="8" x2="6" y2="8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /> <line x1="10" y1="8" x2="14" y2="8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></g>',
  "fc-snapline":
    '<g transform="scale(1.5)"><line x1="8" y1="1" x2="8" y2="15" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1.5" stroke-linecap="round" /> <rect x="2" y="4" width="5" height="3" rx="1" stroke="currentColor" stroke-width="1.2" /> <rect x="9" y="9" width="5" height="3" rx="1" stroke="currentColor" stroke-width="1.2" /></g>',
  "fc-arrow-line":
    '<g transform="scale(1.5)"><path d="M2 8H12M9 5L12 8L9 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-minimap":
    '<g transform="scale(1.5)"><rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.2" /> <rect x="5" y="5" width="4" height="3" rx="0.5" fill="currentColor" opacity="0.5" /></g>',
  "fc-fit-selected":
    '<g transform="scale(1.5)"><path d="M2 5.5V2.5H5M11 2.5H14V5.5M14 10.5V13.5H11M5 13.5H2V10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /> <rect x="5.5" y="5.5" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.2" /> <circle cx="8" cy="8" r="1.5" fill="currentColor" /></g>',
  "fc-route-bezier":
    '<g transform="scale(1.5)"><path d="M2 12C2 6 6 6 8 8C10 10 14 4 14 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none" /></g>',
  "fc-route-orthogonal":
    '<g transform="scale(1.5)"><path d="M2 4H8V12H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" /></g>',
  "fc-route-straight":
    '<g transform="scale(1.5)"><line x1="2" y1="12" x2="14" y2="4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></g>',
  "fc-route-manhattan":
    '<g transform="scale(1.5)"><path d="M2 4H6V8H10V12H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" /></g>',
  "fc-delete":
    '<g transform="scale(1.5)"><path d="M5 3V2.5C5 1.95 5.45 1.5 6 1.5H10C10.55 1.5 11 1.95 11 2.5V3M12.5 3H3.5M6.5 6V11.5M9.5 6V11.5M4 3L4.7 12.7C4.76 13.36 5.32 13.85 6 13.85H10C10.68 13.85 11.24 13.36 11.3 12.7L12 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-group":
    '<g transform="scale(1.5)"><rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2" /> <rect x="3.5" y="3.5" width="4" height="4" rx="1" fill="currentColor" opacity="0.5" /> <rect x="8.5" y="8.5" width="4" height="4" rx="1" fill="currentColor" opacity="0.5" /></g>',
  "fc-ungroup":
    '<g transform="scale(1.5)"><rect x="1.5" y="1.5" width="13" height="13" rx="2" stroke="currentColor" stroke-width="1.3" /> <rect x="3.5" y="3.5" width="4" height="4" rx="1" stroke="currentColor" stroke-width="1.2" /> <rect x="8.5" y="8.5" width="4" height="4" rx="1" stroke="currentColor" stroke-width="1.2" /> <line x1="2" y1="2" x2="14" y2="14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" /></g>',
  "fc-fullscreen":
    '<g transform="scale(1.5)"><path d="M2 5.5V2.5H5M11 2.5H14V5.5M14 10.5V13.5H11M5 13.5H2V10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-fullscreen-exit":
    '<g transform="scale(1.5)"><path d="M5.5 2V5H2M14 5H10.5V2M10.5 14V11H14M2 11H5.5V14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-keyboard":
    '<g transform="scale(1.5)"><rect x="1.5" y="4.5" width="13" height="8" rx="2" stroke="currentColor" stroke-width="1.3" /> <rect x="4" y="7" width="2" height="1.5" rx="0.3" fill="currentColor" /> <rect x="7" y="7" width="2" height="1.5" rx="0.3" fill="currentColor" /> <rect x="10" y="7" width="2" height="1.5" rx="0.3" fill="currentColor" /> <rect x="5.5" y="9.5" width="5" height="1.5" rx="0.3" fill="currentColor" /></g>',
  "fc-export":
    '<g transform="scale(1.7142857142857142)"><path d="M7 2V9M4 6L7 9L10 6M2 12H12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-caret-down":
    '<g transform="scale(2.4)"><path d="M2.5 4L5 6.5L7.5 4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-image":
    '<g transform="scale(1.7142857142857142)"><rect x="2" y="2" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.2" /> <circle cx="5" cy="5" r="1" fill="currentColor" /> <path d="M2 10L4.5 7L6.5 9L9 6L12 10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-vector":
    '<g transform="scale(1.7142857142857142)"><rect x="2" y="2" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.2" /> <path d="M5 7L7 4L9 7M6 9H8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" /></g>',
  "fc-json":
    '<g transform="scale(1.7142857142857142)"><path d="M4 3C3 3 2 4 2 5S3 7 4 7M10 3C11 3 12 4 12 5S11 7 10 7M4 9C3 9 2 10 2 11S3 13 4 13M10 9C11 9 12 10 12 11S11 13 10 13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></g>',
  "fc-import":
    '<g transform="scale(1.7142857142857142)"><path d="M7 2V10M4 7L7 10L10 7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" /> <path d="M2 12H12" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" /></g>',
  pause:
    '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  thumbsUp:
    '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  thumbsDown:
    '<path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  share2:
    '<circle cx="18" cy="5" r="3" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="6" cy="12" r="3" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="18" cy="19" r="3" stroke="currentColor" stroke-width="2" fill="none"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  bookmark:
    '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  refreshCw:
    '<polyline points="23 4 23 10 17 10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="1 20 1 14 7 14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  "refresh-cw":
    '<polyline points="23 4 23 10 17 10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="1 20 1 14 7 14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  loader:
    '<line x1="12" y1="2" x2="12" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="18" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="2" y1="12" x2="6" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="18" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "minimize-2":
    '<polyline points="4 14 10 14 10 20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="20 10 14 10 14 4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="14" y1="10" x2="21" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="21" x2="10" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  "maximize-2":
    '<polyline points="15 3 21 3 21 9" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="9 21 3 21 3 15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="21" y1="3" x2="14" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="21" x2="10" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // K1 补齐：此前 date-picker / file-manager / artifacts-panel / token-counter / tool-ui / tool-call
  // 引用这些名字但注册表里没有 → 图标静默渲染为空（按钮只剩可点区域、零报错）
  calendar:
    '<rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="16" y1="2" x2="16" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="2" x2="8" y2="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="10" x2="21" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  download:
    '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="7 10 12 15 17 10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  hash: '<line x1="4" y1="9" x2="20" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="4" y1="15" x2="20" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="10" y1="3" x2="8" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="16" y1="3" x2="14" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  tool: '<path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  clock:
    '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="12 6 12 12 16 14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
});

/**
 * SVG path 安全验证: 阻止 <script>, <foreignObject>, <use href="javascript:"> 等 XSS 向量
 *
 * ⚠️ 这三条只是**廉价前置拒绝**，不足以作为最终判据：`JS_PROTOCOL_RE` 匹配的是
 * `href=javascript:` 的字面形态，而 `&#x6a;avascript:`（实体编码）与
 * `java\nscript:`（中缀换行）都能绕过，浏览器解析属性值时却会还原成可执行 URL。
 * 真正的收口在下方 `sanitizeHtml`。
 */
const DANGEROUS_SVG_RE =
  /<(script|foreignObject|iframe|object|embed|use|a\s|form|input|textarea|button|select|img|image|video|audio|animate|set|animateTransform)(\s|\/|>|\/>)/i;
const JS_PROTOCOL_RE = /href\s*=\s*["']?\s*javascript:/i;
const EVENT_ATTR_RE = /\bon\w+\s*=/i;

/**
 * 图标 SVG 的净化配置 —— `registerIcon`、`icon.vue` 的内联 SVG 分支与
 * `modal-factory` 的图标渲染共用同一份，避免三处副本各自漂移。
 */
export const ICON_SANITIZE_CONFIG: Config = {
  USE_PROFILES: { svg: true },
  FORBID_TAGS: ["foreignObject", "script", "iframe", "object", "embed", "form", "a"],
  FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onfocus", "onblur"],
};

const SCOPE_ATTR = "data-yd-icon-scope";

/**
 * 净化裸 SVG 片段（`<path/>` 这类没有外层 `<svg>` 的写法）。
 *
 * 必须先套一层 `<svg>` 再交给 DOMPurify：DOMPurify 依赖元素上下文解析，某些宿主
 * （happy-dom 实测）会把**第一个顶层元素**的标签剥掉，裸片段因此整段消失。
 * 套壳后片段落在 SVG 命名空间里，净化完成再把外壳剥掉，返回值形状与输入一致。
 */
function sanitizeSvgFragment(fragment: string): string {
  const sanitized = sanitizeHtml(`<svg ${SCOPE_ATTR}="1">${fragment}</svg>`, ICON_SANITIZE_CONFIG);
  const open = sanitized.match(/^<svg[^>]*\bdata-yd-icon-scope="1"[^>]*>/i);
  if (!open) return sanitized;
  const closeIndex = sanitized.lastIndexOf("</svg>");
  if (closeIndex < open[0].length) return sanitized;
  return sanitized.slice(open[0].length, closeIndex);
}

/**
 * 注册自定义图标。
 *
 * 注册的是**不可信输入**（典型来源：后端下发、用户上传的图标集），因此内容在入库
 * 前就走与 `icon.vue` 内联分支相同的 DOMPurify 净化 —— 否则 `getIcon` 的返回值会被
 * `v-html` 原样注入，实体编码的 `javascript:` 即可执行。
 *
 * ⚠️ 无 DOM 环境（SSR / 纯 Node 脚本）下 `sanitizeHtml` 会剥除全部标签，此处注册的
 * 图标在该环境渲染为空。这是安全侧取舍：客户端模块会独立求值并重新注册，正常渲染。
 */
export function registerIcon(name: string, svg: string) {
  if (!name || typeof name !== "string") return;
  if (typeof svg !== "string") return;
  if (Object.hasOwn(iconRegistry, name)) {
    if (import.meta.env?.DEV) {
      console.warn(`[yd-admin] registerIcon("${name}") rejected: name already exists in registry`);
    }
    return;
  }
  if (Object.keys(iconRegistry).length >= MAX_ICONS) {
    if (import.meta.env?.DEV) {
      console.warn(
        `[yd-admin] registerIcon("${name}") rejected: registry capacity limit (${MAX_ICONS}) reached`,
      );
    }
    return;
  }
  if (DANGEROUS_SVG_RE.test(svg) || JS_PROTOCOL_RE.test(svg) || EVENT_ATTR_RE.test(svg)) {
    if (import.meta.env?.DEV) {
      console.warn(`[yd-admin] registerIcon("${name}") rejected: potentially unsafe SVG content`);
    }
    return;
  }
  iconRegistry[name] = sanitizeSvgFragment(svg);
}

/**
 * 命名风格归一：注册表历史上 kebab / camel 混存（`chevron-left` 与 `chevronDown` 并存），
 * 调用方按直觉写哪种都可能踩空。查不到时依次尝试另一种风格，
 * 而不是静默返回空串——后者表现为「图标消失、按钮只剩可点区域、控制台零报错」（K1 根因）。
 */
function alternateNameStyles(name: string): string[] {
  if (!name) return [];
  const kebab = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const camel = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  return kebab === camel ? [] : [kebab, camel].filter((v) => v !== name);
}

export function getIcon(name: string): string {
  const direct = iconRegistry[name];
  if (direct) return direct;
  for (const variant of alternateNameStyles(name)) {
    const svg = iconRegistry[variant];
    if (svg) return svg;
  }
  return "";
}

export function getIconRegistry(): Readonly<Record<string, string>> {
  return Object.freeze({ ...iconRegistry });
}
