import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import Snowfall from 'react-snowfall';
import { encryptMessage, decryptMessage, generateMessageId } from '../utils/crypto';
import './ChatScreen.css';

const ChatScreen = ({ roomCode, username, onLeave }) => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    // Initialize socket connection
    const serverUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';
    const newSocket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setConnected(true);
      setError('');
      // Join room
      newSocket.emit('join-room', { roomCode, username });
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
      setError('Disconnected from server. Attempting to reconnect...');
    });

    newSocket.on('connect_error', (err) => {
      setError('Connection error: ' + err.message);
    });

    newSocket.on('error', (data) => {
      setError(data.message || 'An error occurred');
    });

    newSocket.on('room-joined', (data) => {
      console.log('Room joined:', data);
      setError('');
      setCurrentUserId(data.userId);
    });

    newSocket.on('user-joined', (data) => {
      addSystemMessage(`${data.username} joined the chat`);
    });

    newSocket.on('user-left', (data) => {
      addSystemMessage(`${data.username} left the chat`);
      setTypingUsers(prev => {
        const next = new Set(prev);
        next.delete(data.userId);
        return next;
      });
    });

    newSocket.on('new-message', async (data) => {
      try {
        // First, check if this message already exists (from optimistic update)
        setMessages(prev => {
          const messageIndex = prev.findIndex(msg => msg.id === data.messageId);
          if (messageIndex !== -1) {
            // Message exists - update it to remove pending status
            return prev.map((msg, idx) => 
              idx === messageIndex
                ? { ...msg, pending: false, userId: data.userId }
                : msg
            );
          }
          return prev; // Keep existing messages, we'll add after decryption
        });

        // Decrypt the message
        const decryptedText = await decryptMessage(data.encryptedMessage, roomCode);
        
        // Add the message (if it doesn't already exist)
        setMessages(prev => {
          // Check again in case it was added between the async operations
          const exists = prev.some(msg => msg.id === data.messageId);
          if (exists) {
            return prev; // Already added/updated above
          }
          
          // Add new message
          return [...prev, {
            id: data.messageId,
            text: decryptedText,
            username: data.username,
            userId: data.userId,
            timestamp: data.timestamp,
          }];
        });
      } catch (err) {
        console.error('Failed to decrypt message:', err);
        setError('Failed to decrypt a message');
      }
    });

    newSocket.on('user-typing', (data) => {
      setTypingUsers(prev => new Set(prev).add(data.userId));
    });

    newSocket.on('user-stopped-typing', (data) => {
      setTypingUsers(prev => {
        const next = new Set(prev);
        next.delete(data.userId);
        return next;
      });
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [roomCode, username]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUsers]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const addMessage = (message) => {
    setMessages(prev => [...prev, message]);
  };

  const addSystemMessage = (text) => {
    addMessage({
      id: generateMessageId(),
      text,
      username: 'System',
      userId: 'system_user_id',
      timestamp: Date.now(),
      isSystem: true,
    });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || !socket || !connected) return;

    const messageText = inputMessage.trim();
    setInputMessage('');

    try {
      const encryptedMessage = await encryptMessage(messageText, roomCode);
      const messageId = generateMessageId();

      socket.emit('send-message', {
        encryptedMessage,
        messageId,
      });

      // Optimistically add message (will be confirmed by server)
      // Use currentUserId if available, otherwise use a temporary marker
      addMessage({
        id: messageId,
        text: messageText,
        username,
        userId: currentUserId || 'temp_me',
        timestamp: Date.now(),
        pending: true,
      });
    } catch (err) {
      console.error('Failed to encrypt message:', err);
      setError('Failed to encrypt message');
    }
  };

  const handleTyping = () => {
    if (!socket || !connected) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing-start');
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        socket.emit('typing-stop');
      }
    }, 1000);
  };

  const handleLeave = () => {
    if (socket) {
      socket.close();
    }
    onLeave();
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getTypingText = () => {
    const count = typingUsers.size;
    if (count === 0) return null;
    if (count === 1) return 'Someone is typing...';
    return `${count} people are typing...`;
  };

  return (
    <div className="chat-screen">
      <Snowfall
        snowflakeCount={50}
        style={{
          position: 'fixed',
          width: '100%',
          height: '100%',
          zIndex: 0,
          pointerEvents: 'none',
        }}
      />
      <div className="chat-header">
        <div className="header-info">
          <h2 className="room-code">{roomCode}</h2>
          <div className="connection-status">
            <span className={`status-dot ${connected ? 'connected' : 'disconnected'}`}></span>
            <span>{connected ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
        <button onClick={handleLeave} className="leave-button">
          Leave Room
        </button>
      </div>

      {error && (
        <div className="error-banner">
          {error}
        </div>
      )}

      <div className="messages-container">
        {messages.length === 0 && (
          <div className="empty-state">
            <p>No messages yet. Start the conversation!</p>
          </div>
        )}
        {messages.map((msg) => {
          const isOwnMessage = msg.userId === currentUserId || msg.userId === 'temp_me';
          return (
          <div
            key={msg.id}
            className={`message ${isOwnMessage ? 'own-message' : ''} ${msg.isSystem ? 'system-message' : ''}`}
          >
            {!msg.isSystem && (
              <div className="message-header">
                <span className="message-username">{msg.username}</span>
                <span className="message-time">{formatTime(msg.timestamp)}</span>
              </div>
            )}
            <div className="message-text">{msg.text}</div>
            {msg.pending && <span className="pending-indicator">Sending...</span>}
          </div>
          );
        })}
        {getTypingText() && (
          <div className="typing-indicator">
            {getTypingText()}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSendMessage} className="message-input-form">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => {
            setInputMessage(e.target.value);
            handleTyping();
          }}
          placeholder="Type a message..."
          className="message-input"
          maxLength="1000"
          disabled={!connected}
          autoComplete="on"
        />
        <button
          type="submit"
          disabled={!inputMessage.trim() || !connected}
          className="send-button"
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default ChatScreen;

