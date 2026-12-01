import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api, { getError } from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.post("/auth/signup", { name, email, password });
      login(res.data);
      navigate("/");
    } catch (err) {
      setError(getError(err));
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-sm mx-auto bg-white p-6 rounded shadow space-y-4"
    >
      <h1 className="text-xl font-bold">Signup</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input
        className="w-full border p-2 rounded"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        className="w-full border p-2 rounded"
        placeholder="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        className="w-full border p-2 rounded"
        placeholder="Password (min 6)"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={6}
      />
      <button className="w-full bg-indigo-600 text-white p-2 rounded">
        Signup
      </button>
      <p className="text-sm">
        Account hai?{" "}
        <Link to="/login" className="text-indigo-600">
          Login
        </Link>
      </p>
    </form>
  );
}