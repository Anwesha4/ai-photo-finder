
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Home from "./pages/Home";
import CreateEvent from "./pages/CreateEvent";
import Event from "./pages/Event";
import FindMe from "./pages/FindMe.jsx";
import CreatorLogin from "./pages/CreatorLogin";
import Register from "./pages/Register";
import Login from "./pages/Login";

// Protect routes that require organiser login
function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Protected routes */}
        <Route
          path="/create-event"
          element={
            <ProtectedRoute>
              <CreateEvent />
            </ProtectedRoute>
          }
        />

        <Route
          path="/creator-login"
          element={
            <ProtectedRoute>
              <CreatorLogin />
            </ProtectedRoute>
          }
        />

        {/* Event and photo-finding routes remain public */}
        <Route path="/event/:id" element={<Event />} />
        <Route path="/find-me/:id" element={<FindMe />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
