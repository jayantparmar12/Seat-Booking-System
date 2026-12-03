import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { getError } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Spinner from "../components/Spinner";
import useSlowHint from "../hooks/useSlowHint";

export default function Shows() {
  const { user } = useAuth();
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const slow = useSlowHint(loading);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/shows");
        setShows(res.data);
      } catch (err) {
        setError(getError(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const deleteShow = async (show) => {
    if (
      !window.confirm(
        `Delete "${show.name}"? All of its seats will be removed. This cannot be undone.`
      )
    ) {
      return;
    }
    setError("");
    setDeletingId(show.id);
    try {
      await api.delete(`/admin/shows/${show.id}`);
      setShows((prev) => prev.filter((s) => s.id !== show.id));
    } catch (err) {
      setError(getError(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Upcoming Shows</h1>

      {error && <p className="bg-red-100 text-red-700 p-2 rounded mb-3">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          <Spinner text="Loading shows..." />
          {slow && (
            <p className="text-xs text-gray-500">
              The server is waking up (free hosting). This can take up to a minute.
            </p>
          )}
        </div>
      ) : (
        <>
          {shows.length === 0 && !error && (
            <p className="text-gray-500">No upcoming shows.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {shows.map((show) => (
              <div key={show.id} className="bg-white p-4 rounded shadow hover:shadow-md">
                <Link to={`/shows/${show.id}`} className="block">
                  <h2 className="font-semibold text-lg">{show.name}</h2>
                  <p className="text-sm text-gray-600">{show.venue}</p>
                  <p className="text-sm text-gray-600">
                    {new Date(show.showTime).toLocaleString()}
                  </p>
                </Link>
                {user?.role === "ADMIN" && (
                  <button
                    onClick={() => deleteShow(show)}
                    disabled={deletingId === show.id}
                    className="mt-3 bg-red-500 text-white px-3 py-1 rounded text-sm disabled:opacity-60"
                  >
                    {deletingId === show.id ? (
                      <Spinner light text="Deleting..." />
                    ) : (
                      "Delete show"
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}