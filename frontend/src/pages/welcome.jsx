import React from "react";
import { Link } from "react-router-dom";

function Welcome() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-8 text-center">
        <div className="text-6xl mb-4">💬</div>
        <h1 className="text-4xl font-bold text-gray-800 mb-4">
          Welcome to Chat App
        </h1>
        <p className="text-gray-600 mb-6">
          Real-time chat application with images, admin controls, and more!
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            to="/login"
            className="bg-purple-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-purple-700 transition">
            Login
          </Link>
          <Link
            to="/login?register=true"
            className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 transition">
            Register
          </Link>
        </div>
      

        <div className="mt-8 pt-6 border-t border-gray-200">
          <p className="text-sm text-gray-500">
            🔐 Demo Admin: admin@chat.com / admin123
          </p>
        </div>
      </div>
    </div>
  );
}

export default Welcome;
