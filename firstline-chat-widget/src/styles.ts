export const chatWidgetStyles = `
  @keyframes flw-slide-in {
    from { transform: translateY(20px); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }

  @keyframes flw-bounce {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-4px); }
  }

  @keyframes flw-fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .flw-root {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    color: #1f2937;
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 99999;
  }

  .flw-root * {
    box-sizing: border-box;
  }

  .flw-bubble {
    width: 60px;
    height: 60px;
    border-radius: 50%;
    background: #4f46e5;
    color: white;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 14px rgba(79, 70, 229, 0.4);
    transition: transform 0.2s, box-shadow 0.2s;
    position: relative;
    animation: flw-fade-in 0.3s ease-out;
  }

  .flw-bubble:hover {
    transform: scale(1.05);
    box-shadow: 0 6px 20px rgba(79, 70, 229, 0.5);
  }

  .flw-bubble svg {
    width: 28px;
    height: 28px;
  }

  .flw-bubble-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ef4444;
    color: white;
    font-size: 11px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .flw-window {
    position: absolute;
    bottom: 76px;
    right: 0;
    width: 380px;
    height: 520px;
    background: white;
    border-radius: 16px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: flw-slide-in 0.3s ease-out;
  }

  .flw-header {
    background: #4f46e5;
    color: white;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .flw-header-title {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .flw-header-title h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
  }

  .flw-header-subtitle {
    font-size: 12px;
    opacity: 0.85;
  }

  .flw-header-close {
    background: rgba(255, 255, 255, 0.2);
    border: none;
    color: white;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    transition: background 0.2s;
  }

  .flw-header-close:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  .flw-messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: #f9fafb;
  }

  .flw-messages::-webkit-scrollbar {
    width: 6px;
  }

  .flw-messages::-webkit-scrollbar-track {
    background: transparent;
  }

  .flw-messages::-webkit-scrollbar-thumb {
    background: #d1d5db;
    border-radius: 3px;
  }

  .flw-message {
    display: flex;
    flex-direction: column;
    max-width: 82%;
    animation: flw-fade-in 0.2s ease-out;
  }

  .flw-message-customer {
    align-self: flex-end;
  }

  .flw-message-ai,
  .flw-message-owner,
  .flw-message-system {
    align-self: flex-start;
  }

  .flw-message-sender {
    font-size: 11px;
    color: #6b7280;
    margin-bottom: 4px;
    font-weight: 500;
  }

  .flw-message-bubble {
    padding: 10px 14px;
    border-radius: 16px;
    font-size: 14px;
    line-height: 1.5;
    word-wrap: break-word;
    white-space: pre-wrap;
  }

  .flw-message-customer .flw-message-bubble {
    background: #4f46e5;
    color: white;
    border-bottom-right-radius: 4px;
  }

  .flw-message-ai .flw-message-bubble {
    background: white;
    color: #1f2937;
    border: 1px solid #e5e7eb;
    border-bottom-left-radius: 4px;
  }

  .flw-message-owner .flw-message-bubble {
    background: #059669;
    color: white;
    border-bottom-left-radius: 4px;
  }

  .flw-message-system .flw-message-bubble {
    background: #fef3c7;
    color: #92400e;
    border-bottom-left-radius: 4px;
    font-size: 13px;
  }

  .flw-message-time {
    font-size: 10px;
    color: #9ca3af;
    margin-top: 4px;
    align-self: flex-end;
  }

  .flw-message-ai .flw-message-time,
  .flw-message-owner .flw-message-time,
  .flw-message-system .flw-message-time {
    align-self: flex-start;
  }

  .flw-message-image {
    max-width: 200px;
    border-radius: 8px;
    margin-top: 6px;
  }

  .flw-typing {
    align-self: flex-start;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 10px 14px;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 16px;
    border-bottom-left-radius: 4px;
  }

  .flw-typing-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #9ca3af;
    animation: flw-bounce 1.4s infinite;
  }

  .flw-typing-dot:nth-child(2) {
    animation-delay: 0.2s;
  }

  .flw-typing-dot:nth-child(3) {
    animation-delay: 0.4s;
  }

  .flw-input-area {
    padding: 12px 16px;
    border-top: 1px solid #e5e7eb;
    background: white;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .flw-input {
    flex: 1;
    border: 1px solid #d1d5db;
    border-radius: 20px;
    padding: 10px 16px;
    font-size: 14px;
    outline: none;
    transition: border-color 0.2s;
    font-family: inherit;
    background: #f9fafb;
  }

  .flw-input:focus {
    border-color: #4f46e5;
    background: white;
  }

  .flw-input::placeholder {
    color: #9ca3af;
  }

  .flw-send-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #4f46e5;
    color: white;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s, transform 0.1s;
    flex-shrink: 0;
  }

  .flw-send-btn:hover {
    background: #4338ca;
  }

  .flw-send-btn:active {
    transform: scale(0.95);
  }

  .flw-send-btn:disabled {
    background: #d1d5db;
    cursor: not-allowed;
  }

  .flw-send-btn svg {
    width: 18px;
    height: 18px;
  }

  .flw-upload-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #f3f4f6;
    color: #6b7280;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s;
    flex-shrink: 0;
  }

  .flw-upload-btn:hover {
    background: #e5e7eb;
  }

  .flw-upload-btn svg {
    width: 18px;
    height: 18px;
  }

  .flw-error {
    background: #fef2f2;
    color: #991b1b;
    padding: 10px 14px;
    border-radius: 8px;
    font-size: 13px;
    text-align: center;
    margin: 8px 16px;
  }

  .flw-welcome {
    text-align: center;
    padding: 24px 16px;
    color: #6b7280;
  }

  .flw-welcome h4 {
    margin: 0 0 8px 0;
    color: #374151;
    font-size: 16px;
  }

  .flw-welcome p {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
  }

  @media (max-width: 480px) {
    .flw-root {
      bottom: 12px;
      right: 12px;
      left: 12px;
    }
    .flw-window {
      width: 100%;
      height: calc(100vh - 100px);
      bottom: 68px;
    }
  }
`;