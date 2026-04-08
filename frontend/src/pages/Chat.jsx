import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import io from "socket.io-client";
import axios from "axios";

// رابط Socket.io
const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

function Chat() {
  const { user, logout } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [socket, setSocket] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    console.log("Connecting to Socket.io at:", SOCKET_URL);
    const newSocket = io(SOCKET_URL);
    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Socket connected");
      newSocket.emit("join", user.username);
    });

    newSocket.on("message", (data) => {
      setMessages((prev) => [...prev, data]);
    });

    newSocket.on("messageDeleted", (messageId) => {
      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
    });

    newSocket.on("error", (err) => {
      console.error("Socket error:", err);
      alert(err.message || err);
    });

    return () => {
      newSocket.close();
    };
  }, [user.username]);

  // إرسال رسالة
  const sendMessage = async () => {
    if (!inputText.trim() && !selectedImage) return;

    let imageUrl = null;

    if (selectedImage) {
      const formData = new FormData();
      formData.append("image", selectedImage);

      try {
        const res = await axios.post(`${SOCKET_URL}/api/upload`, formData);
        imageUrl = res.data.imageUrl;
        setSelectedImage(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      } catch (err) {
        console.error("Upload error:", err);
        alert("Failed to upload image");
        return;
      }
    }

    socket.emit("chatMessage", { text: inputText, imageUrl });
    setInputText("");
  };

  // ... باقي الكود كما هو (useEffect للتمرير، حذف الرسائل، etc.)

  const deleteMessage = (messageId) => {
    if (window.confirm("Delete this message?")) {
      socket.emit("deleteMessage", messageId);
    }
  };

  const isAdmin = user?.isAdmin === true;

  return (
    <div className="h-screen bg-gray-100 flex flex-col">
      {/* Header */}
      <div className="bg-green-700 text-white px-6 py-4 flex justify-between items-center shadow-lg">
        <h1 className="text-xl font-bold">💬 Chat Room</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm bg-green-600 px-3 py-1 rounded-full">
            👤 {user?.username}
            {isAdmin && <span className="ml-2 text-yellow-300">(Admin)</span>}
          </span>
          <button
            onClick={logout}
            className="bg-red-500 px-4 py-2 rounded-lg text-sm hover:bg-red-600 transition">
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.user === "System"
                ? "justify-center"
                : msg.user === user?.username
                  ? "justify-end"
                  : "justify-start"
            }`}>
            {msg.user === "System" ? (
              <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full text-sm">
                {msg.text}
              </div>
            ) : (
              <div
                className={`max-w-[70%] ${
                  msg.user === user?.username ? "bg-green-100" : "bg-white"
                } rounded-2xl px-4 py-2 shadow`}>
                {msg.user !== user?.username && (
                  <p className="text-xs text-purple-600 font-semibold mb-1">
                    {msg.user}
                  </p>
                )}
                {msg.text && <p className="text-gray-800">{msg.text}</p>}
                {msg.imageUrl && (
                  <img
                    src={msg.imageUrl}
                    alt="sent"
                    className="mt-2 rounded-lg max-w-full max-h-48 cursor-pointer"
                    onClick={() => window.open(msg.imageUrl)}
                  />
                )}
                {isAdmin && msg.user !== "System" && (
                  <button
                    onClick={() => deleteMessage(msg.id)}
                    className="text-red-500 text-xs mt-1 hover:text-red-700 block">
                    🗑️ Delete
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-300 p-4 flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && sendMessage()}
          placeholder="Type a message..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500"
        />
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          onChange={(e) => setSelectedImage(e.target.files[0])}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current.click()}
          className="bg-gray-200 hover:bg-gray-300 px-4 rounded-full text-xl transition">
          📷
        </button>
        <button
          onClick={sendMessage}
          className="bg-green-600 text-white px-6 rounded-full hover:bg-green-700 transition">
          Send
        </button>
      </div>

      {/* Image preview */}
      {selectedImage && (
        <div className="fixed bottom-24 left-4 bg-white p-2 rounded-lg shadow-lg border">
          <img
            src={URL.createObjectURL(selectedImage)}
            alt="preview"
            className="w-16 h-16 object-cover rounded"
          />
          <button
            onClick={() => setSelectedImage(null)}
            className="text-red-500 text-xs mt-1 block w-full text-center">
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

export default Chat;
