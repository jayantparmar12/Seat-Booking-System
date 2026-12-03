import { useEffect, useState } from "react";
import api, { getError } from "../api/axios";
import MockCheckout from "../components/MockCheckout";

const badge = {
  PENDING: "bg-yellow-100 text-yellow-700",
  CONFIRMED: "bg-green-100 text-green-700",
  CANCELLED: "bg-gray-200 text-gray-600",
  EXPIRED: "bg-red-100 text-red-700",
};

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    const res = await api.get("/bookings/my");
    setBookings(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const startPayment = async (id) => {
    setError("");
    try {
      const res = await api.post("/payments/orders", { bookingId: id });
      setOrder(res.data);
    } catch (err) {
      setError(getError(err));
      load();
    }
  };

  const finishCheckout = () => {
    setOrder(null);
    load();
  };

  const cancel = async (id) => {
    setError("");
    try {
      await api.post(`/bookings/${id}/cancel`);
    } catch (err) {
      setError(getError(err));
    }
    load();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">My Bookings</h1>
      {error && <p className="bg-red-100 text-red-700 p-2 rounded mb-3">{error}</p>}
      {bookings.length === 0 && <p className="text-gray-500">You have no bookings yet.</p>}
      <div className="space-y-3">
        {bookings.map((b) => (
          <div key={b.id} className="bg-white p-4 rounded shadow">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold">{b.showName}</h2>
              <span className={`text-xs px-2 py-1 rounded ${badge[b.status]}`}>
                {b.status}
              </span>
            </div>
            <p className="text-sm text-gray-600">
              Seats: {b.seats.length ? b.seats.join(", ") : "-"}
            </p>
            <p className="text-sm text-gray-600">Amount: ₹{b.totalAmount}</p>
            <p className="text-sm text-gray-600">
              Booked on: {new Date(b.createdAt).toLocaleString()}
            </p>
            <div className="mt-2 flex gap-2">
              {b.status === "PENDING" && (
                <button
                  onClick={() => startPayment(b.id)}
                  className="bg-green-600 text-white px-3 py-1 rounded text-sm"
                >
                  Pay Now
                </button>
              )}
              {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                <button
                  onClick={() => cancel(b.id)}
                  className="bg-red-500 text-white px-3 py-1 rounded text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {order && (
        <MockCheckout order={order} onSuccess={finishCheckout} onClose={finishCheckout} />
      )}
    </div>
  );
}