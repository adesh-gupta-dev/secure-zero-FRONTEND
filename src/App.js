import React, { useState } from 'react';
import JoinScreen from './components/JoinScreen';
import ChatScreen from './components/ChatScreen';
import './App.css';

function App() {
  const [roomCode, setRoomCode] = useState(null);
  const [username, setUsername] = useState(null);

  const handleJoin = (code, name) => {
    setRoomCode(code);
    setUsername(name);
  };

  const handleLeave = () => {
    setRoomCode(null);
    setUsername(null);
    // Clear any potential state (though we don't use localStorage)
    window.location.reload(); // Force full reload to clear memory
  };

  if (roomCode && username) {
    return <ChatScreen roomCode={roomCode} username={username} onLeave={handleLeave} />;
  }

  return <JoinScreen onJoin={handleJoin} />;
}

export default App;

