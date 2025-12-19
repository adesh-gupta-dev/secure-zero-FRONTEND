import React, { useState } from 'react';
import './JoinScreen.css';

const JoinScreen = ({ onJoin }) => {
  const [roomCode, setRoomCode] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Validate room code (8 alphanumeric characters)
    if (!/^[A-Za-z0-9]{8}$/.test(roomCode)) {
      setError('Room code must be exactly 8 alphanumeric characters');
      return;
    }

    // Validate username
    if (!username.trim() || username.trim().length > 30) {
      setError('Username must be between 1 and 30 characters');
      return;
    }

    onJoin(roomCode.toUpperCase(), username.trim());
  };

  const generateRandomCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setRoomCode(code);
  };

  return (
    <div className="join-screen">
      <div className="join-container">
        <div className="join-header">
          <h1 className="join-title">
            <span className="gradient-text">Secure Zero Chat</span>
          </h1>
          <p className="join-subtitle">Ephemeral • Encrypted • Anonymous</p>
        </div>

        <form onSubmit={handleSubmit} className="join-form">
          <div className="form-group">
            <label htmlFor="roomCode">Room Code</label>
            <div className="input-group">
              <input
                id="roomCode"
                type="text"
                value={roomCode}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
                  setRoomCode(value);
                  setError('');
                }}
                placeholder="Enter 8-character code"
                maxLength="8"
                className="join-input"
                autoComplete="off"
                required
              />
              <button
                type="button"
                onClick={generateRandomCode}
                className="generate-btn"
                title="Generate random room code"
              >
                🎲
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="username">Display Name</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              placeholder="Enter your name"
              maxLength="30"
              className="join-input"
              autoComplete="off"
              required
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" className="join-button">
            <span>Join Secure Chat</span>
            <span className="button-glow"></span>
          </button>
        </form>

        <div className="privacy-notice">
          <p>🔒 All messages are end-to-end encrypted</p>
          <p>💨 No data is stored or logged</p>
          <p>🚫 Messages disappear when you leave</p>
        </div>
      </div>
    </div>
  );
};

export default JoinScreen;

