import { useState } from "react";
import api, { getError } from "../api/axios";
import Spinner from "./Spinner";

export default function MockCheckout({ order, onSuccess, onClose }) {
  const [card, setCard] = useState("4111111111111111");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const pay = async () => {
    setError("");
    setBusy(true);
    try {
      const charge = await api.post("/mock-gateway/charge", {
        orderId: order.orderId,
        amount: order.amount,
        cardNumber: card,
      });
      if (charge.data.status !== "CAPTURED") {
        setError("Your card was declined. Please try another card.");
        return;
      }
      const res = await api.post("/payments/verify", {
        orderId: charge.data.orderId,
        paymentId: charge.data.paymentId,
        signature: charge.data.signature,
      });
      onSuccess(res.data);
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded shadow p-6 w-full max-w-sm space-y-3">
        <h2 className="text-lg font-bold">Payment</h2>
        <p className="text-2xl font-semibold">
          ₹{order.amount} <span className="text-sm text-gray-500">{order.currency}</span>
        </p>
        {error && <p className="bg-red-100 text-red-700 p-2 rounded text-sm">{error}</p>}
        <input
          className="w-full border p-2 rounded"
          placeholder="Card number"
          value={card}
          onChange={(e) => setCard(e.target.value)}
        />
        <p className="text-xs text-gray-500">
          Test cards: 4111 1111 1111 1111 (success), 4000 0000 0000 0002 (declined)
        </p>
        <div className="flex gap-2">
          <button
            onClick={pay}
            disabled={busy}
            className="flex-1 bg-green-600 text-white py-2 rounded disabled:opacity-50 flex items-center justify-center"
          >
            {busy ? <Spinner light text="Processing..." /> : `Pay ₹${order.amount}`}
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-gray-200 rounded">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}