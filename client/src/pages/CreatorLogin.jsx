
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

function CreatorLogin() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [eventPassword, setEventPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim() || !eventPassword) {
      setError("Please enter the event name and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        "/api/events/creator-login",
        {
          name: name.trim(),
          eventPassword,
        }
      );

      navigate(`/event/${response.data.eventId}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your event name and password."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-xl">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-gray-400 hover:text-white text-sm mb-6"
        >
          ← Back to Home
        </button>

        <h1 className="text-3xl font-bold mb-2">
          Event Login
        </h1>

        <p className="text-gray-400 mb-8">
          Enter your existing event name and password to open the event.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="eventName"
              className="block text-sm font-medium mb-2"
            >
              Event Name
            </label>

            <input
              id="eventName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter event name"
              required
              className="w-full rounded-lg bg-gray-800 border border-gray-700 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="eventPassword"
              className="block text-sm font-medium mb-2"
            >
              Event Password
            </label>

            <input
              id="eventPassword"
              type="password"
              value={eventPassword}
              onChange={(e) => setEventPassword(e.target.value)}
              placeholder="Enter event password"
              required
              className="w-full rounded-lg bg-gray-800 border border-gray-700 px-4 py-3 outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p role="alert" className="text-red-400 text-sm">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg py-3 font-semibold transition"
          >
            {loading ? "Checking..." : "Open Event"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default CreatorLogin;
