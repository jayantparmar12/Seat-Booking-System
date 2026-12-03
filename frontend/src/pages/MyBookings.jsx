import { useEffect, useState } from "react";
import api, { getError } from "../api/axios";
import MockCheckout from "../components/MockCheckout";
import Spinner from "../components/Spinner";
import useSlowHint from "../hooks/useSlowHint";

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
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const slow = useSlowHint(loading);

  const load = async () => {
    try {
      const res = await api.get("/bookings/my");
      setBookings(res.data);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const startPayment = async (id) => {
    setError("");
    setBusyId(id);
    try {
      const res = await api.post("/payments/orders", { bookingId: id });
      setOrder(res.data);
    } catch (err) {
      setError(getError(err));
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const finishCheckout = () => {
    setOrder(null);
    load();
  };

  const cancel = async (id) => {
    if (!window.confirm("Cancel this booking?")) return;
    setError("");
    setBusyId(id);
    try {
      await api.post(`/bookings/${id}/cancel`);
    } catch (err) {
      setError(getError(err));
    }
    await load();
    setBusyId(null);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">My Bookings</h1>
      {error && <p className="bg-red-100 text-red-700 p-2 rounded mb-3">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          <Spinner text="Loading your bookings..." />
          {slow && (
            <p className="text-xs text-gray-500">
              The server is waking up (free hosting). This can take up to a minute.
            </p>
          )}
        </div>
      ) : (
        <>
          {bookings.length === 0 && (
            <p className="text-gray-500">You have no bookings yet.</p>
          )}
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
                      disabled={busyId === b.id}
                      className="bg-green-600 text-white px-3 py-1 rounded text-sm disabled:opacity-60"
                    >
                      {busyId === b.id ? <Spinner light text="Please wait..." /> : "Pay Now"}
                    </button>
                  )}
                  {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                    <button
                      onClick={() => cancel(b.id)}
                      disabled={busyId === b.id}
                      className="bg-red-500 text-white px-3 py-1 rounded text-sm disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {order && (
        <MockCheckout order={order} onSuccess={finishCheckout} onClose={finishCheckout} />
      )}
    </div>
  );
}