import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api, { getError } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Spinner from "../components/Spinner";
import useSlowHint from "../hooks/useSlowHint";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const slow = useSlowHint(loading);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/signup", { name, email, password });
      login(res.data);
      navigate("/");
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-sm mx-auto bg-white p-6 rounded shadow space-y-4"
    >
      <h1 className="text-xl font-bold">Sign up</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input
        className="w-full border p-2 rounded"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        disabled={loading}
      />
      <input
        className="w-full border p-2 rounded"
        placeholder="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={loading}
      />
      <input
        className="w-full border p-2 rounded"
        placeholder="Password (min 6 characters)"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={6}
        disabled={loading}
      />
      <button
        disabled={loading}
        className="w-full bg-indigo-600 text-white p-2 rounded flex items-center justify-center disabled:opacity-70"
      >
        {loading ? <Spinner light text="Creating account..." /> : "Sign up"}
      </button>
      {loading && slow && (
        <p className="text-xs text-gray-500">
          The server is waking up (free hosting). This can take up to a minute.
        </p>
      )}
      <p className="text-sm">
        Already have an account?{" "}
        <Link to="/login" className="text-indigo-600">
          Login
        </Link>
      </p>
    </form>
  );
}