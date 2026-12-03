import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { getError } from "../api/axios";
import Spinner from "../components/Spinner";

export default function AdminCreateShow() {
  const [form, setForm] = useState({
    name: "",
    venue: "",
    showTime: "",
    rows: 5,
    seatsPerRow: 10,
    price: 200,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.post("/admin/shows", {
        ...form,
        rows: Number(form.rows),
        seatsPerRow: Number(form.seatsPerRow),
        price: Number(form.price),
      });
      navigate("/");
    } catch (err) {
      setError(getError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-md mx-auto bg-white p-6 rounded shadow space-y-3"
    >
      <h1 className="text-xl font-bold">Create Show</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input
        className="w-full border p-2 rounded"
        name="name"
        placeholder="Show name"
        value={form.name}
        onChange={change}
        required
      />
      <input
        className="w-full border p-2 rounded"
        name="venue"
        placeholder="Venue"
        value={form.venue}
        onChange={change}
        required
      />
      <input
        className="w-full border p-2 rounded"
        name="showTime"
        type="datetime-local"
        value={form.showTime}
        onChange={change}
        required
      />
      <div className="flex gap-2">
        <input
          className="w-1/3 border p-2 rounded"
          name="rows"
          type="number"
          min="1"
          max="26"
          placeholder="Rows"
          value={form.rows}
          onChange={change}
        />
        <input
          className="w-1/3 border p-2 rounded"
          name="seatsPerRow"
          type="number"
          min="1"
          max="50"
          placeholder="Seats/row"
          value={form.seatsPerRow}
          onChange={change}
        />
        <input
          className="w-1/3 border p-2 rounded"
          name="price"
          type="number"
          min="0"
          placeholder="Price"
          value={form.price}
          onChange={change}
        />
      </div>
      <button
        disabled={submitting}
        className="w-full bg-indigo-600 text-white p-2 rounded flex items-center justify-center disabled:opacity-70"
      >
        {submitting ? <Spinner light text="Creating..." /> : "Create"}
      </button>
    </form>
  );
}