import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { getError } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import MockCheckout from "../components/MockCheckout";
import Spinner from "../components/Spinner";
import useSlowHint from "../hooks/useSlowHint";

const seatStyle = {
  AVAILABLE: "bg-green-100 border-green-500 hover:bg-green-200 cursor-pointer",
  HELD: "bg-yellow-100 border-yellow-500 cursor-not-allowed",
  BOOKED: "bg-red-100 border-red-500 cursor-not-allowed",
};

export default function SeatMap() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [seats, setSeats] = useState([]);
  const [selected, setSelected] = useState([]);
  const [booking, setBooking] = useState(null);
  const [order, setOrder] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loadingSeats, setLoadingSeats] = useState(true);
  const [busy, setBusy] = useState("");
  const slow = useSlowHint(loadingSeats);

  const loadSeats = useCallback(async () => {
    try {
      const res = await api.get(`/shows/${id}/seats`);
      setSeats(res.data);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoadingSeats(false);
    }
  }, [id]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  useEffect(() => {
    if (!booking) return;
    const timer = setInterval(() => {
      const left = Math.floor(
        (new Date(booking.holdExpiresAt) - Date.now()) / 1000
      );
      if (left <= 0) {
        clearInterval(timer);
        setBooking(null);
        setOrder(null);
        setSelected([]);
        setSecondsLeft(0);
        setMessage("Your hold has expired. Please select your seats again.");
        loadSeats();
      } else {
        setSecondsLeft(left);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [booking, loadSeats]);

  const toggleSeat = (seat) => {
    if (booking || busy || seat.status !== "AVAILABLE") return;
    setSelected((prev) =>
      prev.includes(seat.id)
        ? prev.filter((s) => s !== seat.id)
        : [...prev, seat.id]
    );
  };

  const holdSeats = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setError("");
    setMessage("");
    setBusy("hold");
    try {
      const res = await api.post("/bookings/hold", {
        showId: Number(id),
        seatIds: selected,
      });
      setBooking(res.data);
      await loadSeats();
    } catch (err) {
      setError(getError(err));
      setSelected([]);
      await loadSeats();
    } finally {
      setBusy("");
    }
  };

  const startPayment = async () => {
    setError("");
    setBusy("order");
    try {
      const res = await api.post("/payments/orders", { bookingId: booking.id });
      setOrder(res.data);
    } catch (err) {
      setError(getError(err));
      setBooking(null);
      setSelected([]);
      await loadSeats();
    } finally {
      setBusy("");
    }
  };

  const handlePaid = (confirmed) => {
    setOrder(null);
    setMessage(`Booking confirmed: ${confirmed.seats.join(", ")}`);
    setBooking(null);
    setSelected([]);
    loadSeats();
  };

  const closeCheckout = () => {
    setOrder(null);
    loadSeats();
  };

  const cancelHold = async () => {
    setBusy("cancel");
    try {
      await api.post(`/bookings/${booking.id}/cancel`);
      setMessage("Your hold has been cancelled.");
    } catch (err) {
      setError(getError(err));
    }
    setBooking(null);
    setSelected([]);
    await loadSeats();
    setBusy("");
  };

  const rows = seats.reduce((acc, seat) => {
    const row = seat.label[0];
    (acc[row] = acc[row] || []).push(seat);
    return acc;
  }, {});

  const total = seats
    .filter((s) => selected.includes(s.id))
    .reduce((sum, s) => sum + Number(s.price), 0);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Select Seats</h1>

      {error && <p className="bg-red-100 text-red-700 p-2 rounded mb-3">{error}</p>}
      {message && (
        <p className="bg-blue-100 text-blue-700 p-2 rounded mb-3">{message}</p>
      )}

      {loadingSeats ? (
        <div className="space-y-2">
          <Spinner text="Loading seats..." />
          {slow && (
            <p className="text-xs text-gray-500">
              The server is waking up (free hosting). This can take up to a minute.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="bg-gray-300 text-center py-1 mb-6 rounded text-sm">
            SCREEN
          </div>

          <div className="space-y-2 overflow-x-auto">
            {Object.entries(rows).map(([row, rowSeats]) => (
              <div key={row} className="flex items-center gap-2">
                <span className="w-5 font-semibold">{row}</span>
                {rowSeats.map((seat) => (
                  <button
                    key={seat.id}
                    onClick={() => toggleSeat(seat)}
                    className={`w-10 h-10 text-xs border rounded ${
                      selected.includes(seat.id)
                        ? "bg-indigo-500 text-white border-indigo-700"
                        : seatStyle[seat.status]
                    }`}
                  >
                    {seat.label.slice(1)}
                  </button>
                ))}
              </div>
            ))}
          </div>

          <div className="flex gap-4 text-sm mt-6">
            <span>🟩 Available</span>
            <span>🟨 Held</span>
            <span>🟥 Booked</span>
            <span>🟪 Selected</span>
          </div>

          <div className="mt-6 bg-white p-4 rounded shadow">
            {!booking ? (
              <>
                <p>
                  Selected: {selected.length} seats | Total: ₹{total}
                </p>
                <button
                  onClick={holdSeats}
                  disabled={selected.length === 0 || busy === "hold"}
                  className="mt-3 bg-indigo-600 text-white px-4 py-2 rounded disabled:opacity-40"
                >
                  {busy === "hold" ? <Spinner light text="Holding..." /> : "Hold Seats"}
                </button>
              </>
            ) : (
              <>
                <p className="font-semibold">
                  Seats {booking.seats.join(", ")} are on hold | ₹{booking.totalAmount}
                </p>
                <p className="text-red-600 text-lg my-2">
                  Time left: {mins}:{secs}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={startPayment}
                    disabled={busy !== ""}
                    className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-60"
                  >
                    {busy === "order" ? (
                      <Spinner light text="Starting..." />
                    ) : (
                      "Pay Now"
                    )}
                  </button>
                  <button
                    onClick={cancelHold}
                    disabled={busy !== ""}
                    className="bg-gray-500 text-white px-4 py-2 rounded disabled:opacity-60"
                  >
                    {busy === "cancel" ? (
                      <Spinner light text="Cancelling..." />
                    ) : (
                      "Cancel"
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {order && (
        <MockCheckout order={order} onSuccess={handlePaid} onClose={closeCheckout} />
      )}
    </div>
  );
}