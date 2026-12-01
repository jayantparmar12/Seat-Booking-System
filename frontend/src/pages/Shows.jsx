import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

export default function Shows() {
  const [shows, setShows] = useState([]);

  useEffect(() => {
    api.get("/shows").then((res) => setShows(res.data));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Upcoming Shows</h1>
      {shows.length === 0 && <p className="text-gray-500">There is no show.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {shows.map((show) => (
          <Link
            key={show.id}
            to={`/shows/${show.id}`}
            className="bg-white p-4 rounded shadow hover:shadow-md"
          >
            <h2 className="font-semibold text-lg">{show.name}</h2>
            <p className="text-sm text-gray-600">{show.venue}</p>
            <p className="text-sm text-gray-600">
              {new Date(show.showTime).toLocaleString()}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}