export { default as ChatWidget } from './ChatWidget';
export { default as ChatWindow } from './ChatWindow';
export { default as ChatBubble } from './ChatBubble';
export { default as MessageList } from './MessageList';
export { default as MessageInput } from './MessageInput';
export { useSocket } from './useSocket';
export { chatWidgetStyles } from './styles';
export type { ChatWidgetProps, WidgetMessage, WidgetSession } from './types';
export { ServerEvents, SocketEvents } from '@firstline/shared';

export const VERSION = '0.1.0';