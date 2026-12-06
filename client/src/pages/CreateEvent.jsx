import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const CreateEvent = () => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [deletePin, setDeletePin] = useState("");
  const [eventPassword, setEventPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      alert("Please enter an event name");
      return;
    }

    if (!/^\d{4}$/.test(deletePin)) {
      alert("Delete PIN must be exactly 4 digits");
      return;
    }

    if (eventPassword.length < 8) {
      alert("Event password must be at least 8 characters long");
      return;
    }

    if (eventPassword !== confirmPassword) {
      alert("Event passwords do not match");
      return;
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      if (!token) {
        alert("Please log in before creating an event.");
        navigate("/login");
        return;
      }

      const response = await axios.post(
        "/api/events",
        {
          name: name.trim(),
          description,
          deletePin,
          eventPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      navigate(`/event/${response.data._id}`);
    } catch (error) {
      console.error("Create event error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to create event"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-xl bg-gray-900 rounded-2xl p-8">
        <h1 className="text-3xl font-bold">
          Create Event
        </h1>

        <p className="text-gray-400 mt-2">
          Create an event and share it with everyone.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div>
            <label className="block mb-2 font-semibold">
              Event Name
            </label>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. College Fest 2026"
              required
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Description
            </label>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your event..."
              rows="4"
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Creator Delete PIN
            </label>

            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={deletePin}
              onChange={(e) =>
                setDeletePin(e.target.value.replace(/\D/g, ""))
              }
              placeholder="4-digit PIN"
              required
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg outline-none focus:border-purple-500"
            />

            <p className="text-sm text-gray-500 mt-2">
              Keep this PIN safe for your existing PIN-based deletion checks.
            </p>
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Event Password
            </label>

            <input
              type="password"
              value={eventPassword}
              onChange={(e) => setEventPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              required
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg outline-none focus:border-purple-500"
            />

            <p className="text-sm text-gray-500 mt-2">
              Participants will use this password to access event photos.
            </p>
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Confirm Event Password
            </label>

            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Enter the password again"
              minLength={8}
              required
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg outline-none focus:border-purple-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full px-6 py-3 bg-purple-600 hover:bg-purple-700 rounded-lg font-semibold disabled:opacity-50"
          >
            {loading ? "Creating Event..." : "Create Event"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateEvent;