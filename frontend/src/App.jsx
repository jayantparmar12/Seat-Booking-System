import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Shows from "./pages/Shows";
import SeatMap from "./pages/SeatMap";
import MyBookings from "./pages/MyBookings";
import AdminCreateShow from "./pages/AdminCreateShow";
import AdminCreateAdmin from "./pages/AdminCreateAdmin";

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto p-4">
        <Routes>
          <Route path="/" element={<Shows />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/shows/:id" element={<SeatMap />} />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/admins"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminCreateAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="ADMIN">
                <AdminCreateShow />
              </ProtectedRoute>
            }
          />
        </Routes>
      </div>
    </div>
  );
}