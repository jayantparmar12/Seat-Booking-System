import { useState } from "react";
import api, { getError } from "../api/axios";
import Spinner from "../components/Spinner";

export default function AdminCreateAdmin() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.post("/admin/admins", form);
      setSuccess(`Admin account created for ${res.data.email}`);
      setForm({ name: "", email: "", password: "" });
    } catch (err) {
      setError(getError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-sm mx-auto bg-white p-6 rounded shadow space-y-3"
    >
      <h1 className="text-xl font-bold">Add Admin</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      {success && <p className="text-green-700 text-sm">{success}</p>}
      <input
        className="w-full border p-2 rounded"
        name="name"
        placeholder="Name"
        value={form.name}
        onChange={change}
        required
        disabled={submitting}
      />
      <input
        className="w-full border p-2 rounded"
        name="email"
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={change}
        required
        disabled={submitting}
      />
      <input
        className="w-full border p-2 rounded"
        name="password"
        type="password"
        placeholder="Password (min 6 characters)"
        value={form.password}
        onChange={change}
        required
        minLength={6}
        disabled={submitting}
      />
      <button
        disabled={submitting}
        className="w-full bg-indigo-600 text-white p-2 rounded flex items-center justify-center disabled:opacity-70"
      >
        {submitting ? <Spinner light text="Creating..." /> : "Create admin"}
      </button>
    </form>
  );
}